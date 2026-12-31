# #16 — Phân tích Navigation Scroll Restoration

> **Trạng thái hiện tại (2026-12-31): Done — UAT đã pass.** Nội dung bên dưới là
> phân tích và các phương án thử ở thời điểm trước triển khai; không dùng làm
> checklist tồn đọng hay mô tả source hiện tại. Phạm vi cuối cùng và trạng thái
> xem [norax-task-status.md](norax-task-status.md); hướng dẫn thử danh sách dài
> xem [norax-detail-scroll-uat.md](norax-detail-scroll-uat.md).

## 1. Phạm vi và kết luận

Tài liệu phân tích hành vi cuộn khi điều hướng trong NoraX. Chưa triển khai giải pháp và chưa thay đổi source ứng dụng trong lượt phân tích này.

**Triệu chứng từ UAT trước:** cuộn danh sách xuống, mở chi tiết rồi Back thì danh sách về gần đầu hoặc tự chạy dần lên. Có lúc Albums chỉ còn một card và bố cục bị hỏng sau một lần thử sửa virtualization. Người dùng báo hiện tượng cuộn ở nhiều tab.

**Kết luận từ source hiện tại:** router không quản lý restoration, còn các trang dùng index trong search params một cách không đồng nhất. Index được ghi sau debounce 2,5 giây và chỉ được truyền cho Virtuoso lúc khởi tạo ở một số trang. Cơ chế này không bảo đảm lưu đúng vị trí ngay trước khi rời trang hay phân biệt một lần Back với mở trang mới.

Chưa đo runtime trong Electron ở lượt này. Vì vậy nguyên nhân chính xác của chuyển động cuộn dần vẫn cần xác minh bằng log và quan sát thực tế. CSS smooth scrolling, focus và quá trình đo layout là các yếu tố cần kiểm tra riêng.

## 2. Vì sao Back về đầu trang?

### 2.1. Bằng chứng trong source

- `src/renderer/src/index.tsx`: tạo hash history, đặt `scrollRestoration: false`. Comment giải thích việc tắt để tránh router chép vị trí scroller cũ khi click lại sidebar đang mở.
- `src/renderer/src/components/VirtualizedList.tsx`: `Virtuoso` nhận `initialTopMostItemIndex={scrollTopOffset}`. Callback `rangeChanged` gọi `onChange` nếu có và gọi hàm debounce 2.500 ms.
- `src/renderer/src/components/VirtualizedGrid.tsx`: `VirtuosoGrid` nhận `initialTopMostItemIndex={{ index: scrollTopOffset ?? 0 }}`. Cũng debounce `rangeChanged` 2.500 ms.
- `src/renderer/src/utils/zod/baseInfoPageSearchParamsSchema.ts`: `scrollTopOffset` là số optional, mặc định 0. Dù tên có chữ Top, các nơi ghi đang dùng `range.startIndex`, tức chỉ số item, không phải pixel.
- `SongsPage` và `ArtistsPage` đọc offset và truyền vào virtualizer. `AlbumsPage`, `GenresPage`, `PlaylistsPage` ghi offset bằng `navigate({ replace: true, search: ... })` nhưng không truyền offset đó vào grid/list tương ứng.
- `AlbumInfoPage`, `PlaylistInfoPage`, `FavoritesPlaylistPage`, `HistoryPlaylistPage`, `GenreInfoPage`, `FolderInfoPage`, `QueuePage` đọc offset và truyền xuống list. Trong các file này không thấy callback ghi offset tương ứng như ở trang thư viện.
- Search dùng `currentlyActivePage.data?.scrollTopOffset` ở các All*Results. Đây là một đường state khác với search params của route; cần kiểm tra phạm vi state trước khi thay thế.

### 2.2. Chuỗi sự kiện có thể xảy ra

1. Người dùng cuộn trong virtualized list/grid. Virtuoso chỉ dựng vùng gần viewport và một vùng đệm.
2. `rangeChanged` phát khoảng item đã render. Với `increaseViewportBy`, `startIndex` có thể nằm trước item đầu tiên thực sự nhìn thấy.
3. Callback ghi route chỉ chạy sau debounce. Nếu người dùng mở chi tiết và Back trước khi callback chạy, entry có thể còn offset cũ hoặc 0. Cần kiểm tra cụ thể vòng đời và hủy callback của thư viện debounce.
4. Back đưa router về history entry cũ. Router không restore scroll; component được mount lại sẽ dùng giá trị đầu vào hiện có, hoặc 0 nếu trang không truyền giá trị.
5. Kể cả có index đúng, index không chứa phần pixel đã cuộn trong item. Grid còn thay đổi số cột theo chiều rộng, nên cùng index chưa chắc cho cùng vị trí thị giác.

`initialTopMostItemIndex` là giá trị khởi tạo. Thay đổi prop sau khi mount không phải cơ chế restore tổng quát. Không nên giả định mọi trang đều remount khi Back, vì điều này còn phụ thuộc cây route và lifecycle React.

## 3. Vì sao có cảm giác tự cuộn dần lên?

### 3.1. Những yếu tố đã thấy trong code

- `styles.css` đặt `html { scroll-behavior: smooth; }`. Selector này áp dụng cho scrolling box của document, không tự động áp dụng cho mọi scroller con. Cần đo đúng phần tử đang cuộn trước khi quy trách nhiệm cho CSS này.
- `.appear-from-bottom` dùng animation transform/opacity. Đây là chuyển động hiển thị, có thể làm cảm giác dịch chuyển rõ hơn khi vừa vào trang. Nó không tự chứng minh `scrollTop` thay đổi.
- Virtuoso đo kích thước và cập nhật vùng hiển thị. Khi header, ảnh hoặc chiều rộng thay đổi, vị trí hiển thị có thể đổi trong quá trình layout ổn định.
- `MainContainer` có `focusable`, `tabIndex` và tùy chọn `autoFocus`; focus vào phần tử ngoài viewport có thể làm trình duyệt cuộn. Cần kiểm tra event focus thực tế và scroller nào bị tác động.
- `NavigationControlsContainer` gọi `history.back()` cho nút Back. Đường Home dùng `navigate({ to: '/main-player/home', replace: true })` nên có semantics khác.

### 3.2. Các giả thuyết cần kiểm chứng

| Giả thuyết                                              | Cách phân biệt                                                                                                                   |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Khôi phục từ index thiếu hoặc cũ                        | Ghi route, history state, index đã lưu và offset lúc mount. So sánh thời điểm mở detail với debounce.                            |
| Scroll bị thay đổi bởi focus hoặc lệnh cuộn             | Ghi `scrollTop` của scroller thật, focus target và thời điểm gọi API cuộn trong một phiên debug có kiểm soát.                    |
| Layout/virtualizer điều chỉnh sau mount                 | Ghi kích thước viewport, scrollHeight, số cột, range và thời điểm dữ liệu sẵn sàng. So sánh trước/sau khi ảnh và header ổn định. |
| Smooth scrolling hoặc animation làm chuyển động kéo dài | So sánh `scrollTop` của document và scroller con theo frame, thử tắt riêng từng hiệu ứng trong bản thử nghiệm.                   |
| Scroll anchoring của Chromium                           | Kiểm tra thay đổi vị trí khi nội dung phía trên viewport đổi kích thước, thử cô lập anchoring trên đúng scroller.                |

Các giả thuyết có thể cùng xuất hiện. Không nên đặt `overflow-anchor: none` hay đổi smooth scrolling toàn ứng dụng trước khi biết nguyên nhân, vì các trang khác có thể dựa vào hành vi hiện tại.

## 4. Lịch sử file đã sửa và trạng thái hiện tại

### 4.1. Thay đổi còn trong Git

- `f89f7798` thay đổi `src/renderer/src/index.tsx` để tắt router restoration nhằm xử lý click sidebar lặp lại. Commit còn có sửa metadata Song Info và album year, độc lập với #16.
- `39ee85c6` triển khai #15 Similar Tracks và #17 scrolling titles. Các thay đổi trong commit này cần được giữ nguyên khi làm #16.
- `83f8a21f` chỉnh header của Songs, Albums, Artists, Genres, Playlists và Music Folders. Đây là thay đổi bố cục gần nhất, cần giữ khi thử phục hồi scroll.

Tại thời điểm kiểm tra, `git status -sb` báo nhánh `feat/similar-tracks-scrolling-titles` theo dõi nhánh cùng tên trên origin và không có file thay đổi trong working tree. Thông tin đồng bộ remote dựa trên trạng thái tracking local, chưa fetch lại.

### 4.2. Các file đã được thử trong chat trước

Theo lịch sử chat được liên kết và `docs/norax-task-status.md`, thử nghiệm #16 từng đụng các nhóm sau:

- `VirtualizedList.tsx`, `VirtualizedGrid.tsx`: cách khởi tạo, snapshot và remount của Virtuoso.
- `useVirtualScrollRestoration.ts`: hook thử nghiệm lưu/khôi phục scroll. File này hiện không tồn tại trong source đã kiểm tra.
- `index.tsx`: thử tùy chọn scroll của router.
- `styles.css`: thử thay đổi scroll behavior và các hiệu ứng liên quan.
- Các trang Home, Albums, Songs và logic điều hướng được nhắc trong báo cáo rollback trước.
- `queries/albums.ts`: có sửa lỗi query trả `undefined` thành `null` theo chat. Đây là vấn đề query riêng, không đủ bằng chứng để quy nó thành nguyên nhân scroll.

Chat ghi nhận việc gỡ các thử nghiệm #16 sau khi grid Albums bị lỗi. Không thể suy ra toàn bộ diff thử nghiệm từ Git log vì có thay đổi chưa commit đã được khôi phục. Danh sách trên phản ánh lịch sử được báo cáo, chưa phải danh sách diff đã xác minh đầy đủ.

## 5. Module và function liên quan

| Module                                      | Function / API                                                                    | Vai trò                                                             |
| ------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `index.tsx`                                 | `createHashHistory`, `createRouter`, `scrollRestoration`                          | Cấu hình history và router.                                         |
| `VirtualizedList.tsx`                       | `List`, `handleDebouncedScroll`, `rangeChanged`, `VirtuosoHandle`                 | Dựng list, phát range và nhận index ban đầu.                        |
| `VirtualizedGrid.tsx`                       | `Grid`, `gridComponents`, `handleDebouncedScroll`, `rangeChanged`, `VirtuosoGrid` | Dựng grid responsive, đo bố cục và phát range.                      |
| `baseInfoPageSearchParamsSchema.ts`         | `baseInfoPageSearchParamsSchema`                                                  | Validate search offset, mặc định 0.                                 |
| `SongsPage`, `ArtistsPage`                  | `useSearch`, `onDebouncedScroll`, `navigate`                                      | Đọc và ghi index vào search.                                        |
| `AlbumsPage`, `GenresPage`, `PlaylistsPage` | `onDebouncedScroll`, `navigate`                                                   | Ghi index nhưng thiếu truyền index lại vào virtualizer.             |
| Các trang detail và Queue                   | `useSearch`, `scrollTopOffset`                                                    | Đọc index truyền xuống list, thiếu đường ghi tương ứng trong trang. |
| `MainContainer.tsx`                         | `MainContainer`, `onScroll`, `ref`, `autoFocus`                                   | Container dùng chung, có thể là scroller ở một số trang tùy CSS.    |
| `TitleBar/NavigationControlsContainer.tsx`  | `history.back`, `navigate`                                                        | Nút Back và Home.                                                   |
| `styles.css`                                | `scroll-behavior`, `.appear-from-bottom`, `appearFromBottom`                      | Hành vi cuộn document và animation hiển thị.                        |
| Search All*Results                          | `currentlyActivePage.data?.scrollTopOffset`                                       | Đường offset legacy cho kết quả tìm kiếm.                           |

### Các module dự kiến nếu triển khai

- Store renderer giới hạn dung lượng, lưu snapshot theo history entry và container.
- Hook gắn với scroller thật, đọc vị trí, ghi snapshot và quản lý lifecycle restore.
- Adapter cho list/grid để phân biệt snapshot theo item và pixel, kết nối với API Virtuoso đã kiểm tra theo phiên bản đang cài.
- Trang thí điểm Songs và đường Song Info. Albums được thử sau khi Songs đạt tiêu chí.

Tên module mới là đề xuất thiết kế, chưa có file thực tế.

## 6. Solution đề xuất

Thiết kế tổng quát dưới đây là phương án mở rộng nếu thử nghiệm API Virtuoso chưa đạt. Với thí điểm, ưu tiên quy trình nhỏ ở §8.3, bắt đầu từ Songs và capture tại `onBeforeNavigate`.

### 6.1. Nguyên tắc

Giữ `scrollRestoration: false` trong giai đoạn đầu. Mỗi history entry và mỗi scroller có vị trí riêng. Không cập nhật URL khi người dùng chỉ cuộn. Không thay đổi dữ liệu thư viện, schema DB, playback hay cấu trúc grid chỉ để phục hồi scroll.

### 6.2. Định danh và điều hướng

1. Kiểm tra API history và state thực tế của phiên bản TanStack đang cài. Ghi nhận key/index khi PUSH, REPLACE, Back và Forward, đặc biệt khi replace search.
2. Dùng định danh ổn định cho entry kết hợp container ID. Path và search giúp kiểm tra tính tương thích của snapshot, song hai lần mở cùng URL vẫn có thể là hai entry khác nhau.
3. Back/Forward phục hồi snapshot của entry đích. PUSH mới bắt đầu ở đầu. REPLACE do thay đổi sort/filter cần quy định rõ reset hay giữ, ưu tiên reset khi tập dữ liệu thay đổi.
4. Click lại sidebar đang active không được lấy offset của trang khác. Có thể giữ vị trí hoặc đưa về đầu theo hành vi đã chốt với người dùng.
5. LRU khoảng 50–100 entry, giới hạn container và dọn listener khi unmount. Kích thước này là đề xuất ban đầu cần kiểm tra.

### 6.3. Snapshot và restore

- Với list thường, lưu `scrollTop` theo pixel. Với list ảo, cân nhắc item ID/index và độ lệch pixel trong item. Với grid, lưu item neo và vị trí tương đối trong hàng, đồng thời xét số cột khi restore.
- Ưu tiên item ID nếu dữ liệu có thể đổi thứ tự; khi item biến mất, clamp hoặc dùng vị trí gần nhất hợp lệ. Không dùng `range.startIndex` như bằng chứng chắc chắn về item đầu tiên đang nhìn thấy.
- Ghi vị trí rẻ trong lúc cuộn, có thể gom bằng `requestAnimationFrame`; chụp lần cuối trước khi rời trang. Không gây React rerender hoặc navigation trên mỗi scroll.
- Restore sau khi data đúng sort/filter và scroller có kích thước hợp lệ. Dùng API imperative của Virtuoso nếu cần, sau đó hiệu chỉnh pixel có giới hạn. Chỉ restore một lần cho mỗi lần vào entry.
- Chặn ghi đè snapshot bởi sự kiện 0 lúc mount trong khi đang restore. Nếu người dùng bắt đầu cuộn hoặc chuyển trang, hủy restore đang chờ.
- Tránh remount grid bằng key thay đổi liên tục và tránh thay đổi snapshot đang dùng trong khi Virtuoso đang khởi tạo. Kiểm tra khả năng API cụ thể trước khi dùng `restoreStateFrom`.

### 6.4. Triển khai theo giai đoạn

1. **Đo trước:** tái hiện Songs → Song Info → Back, ghi history action/key, scroller, range, scrollTop và layout. Kiểm tra Back nhanh và chậm hơn 2,5 giây.
2. **Thí điểm:** Songs với snapshot Virtuoso và bộ lưu tối thiểu theo entry. Tắt cơ chế ghi offset cũ của Songs. Kiểm tra Back/Forward và 5 vòng trực tiếp trong Electron.
3. **Mở rộng:** Albums sau khi Songs đạt, rồi Artists, Genres, Playlists và detail lists, Queue, Folder. Bỏ từng callback navigate khi trang tương ứng đã chuyển sang cơ chế mới.
4. **Phần còn lại:** Search và các trang scroll thường như Home, Settings, Song Info. Rà scroller thực tế từng trang, tránh gắn đồng thời vào cha và con.
5. **Dọn dẹp:** quyết định tương thích với URL cũ có `scrollTopOffset`; giữ đọc fallback tạm thời nếu cần. Chỉ xóa schema khi không còn nơi dùng.

### 6.5. Kiểm thử và tiêu chí đạt

- Unit test phân biệt entry/container, PUSH/REPLACE/POP, LRU, snapshot 0 và hủy restore.
- Test adapter khi dữ liệu đến muộn, item bị xóa, số cột thay đổi, và người dùng cuộn trước khi restore xong.
- UAT trong Electron với danh sách dài, gần cuối danh sách, Back/Forward nhanh, thay sort/filter, click sidebar hai lần và resize/maximize.
- Xác nhận tất cả card còn hiển thị, không màn hình đen, không tự trượt lên, không kéo vị trí giữa các tab. Kiểm tra cả #15 và #17 còn hoạt động.
- Chạy typecheck, lint, format-check và test liên quan. Các kiểm tra tự động không thay thế UAT scroll/virtualization.

## 7. Những điểm còn cần xác nhận

- Chưa có trace Electron để kết luận tác nhân trực tiếp gây chuyển động cuộn dần.
- Chưa xác nhận key history nào ổn định qua REPLACE trong phiên bản thư viện hiện tại.
- Chưa đo độ chính xác của item neo và pixel offset khi grid đổi số cột.
- Chưa chọn hành vi cuối cùng khi click lại sidebar đang active và khi thay sort/filter.
- Không thực hiện code, build hay sửa migration trong lượt phân tích này.

## 8. Bổ sung sau review

### 8.1. Sai lệch tích lũy qua nhiều vòng Back

`rangeChanged.startIndex` phản ánh vùng item được render, bao gồm vùng đệm. Cả hai wrapper đặt `increaseViewportBy` bằng 5 lần chiều cao item ở mỗi phía. Nếu lưu startIndex làm item đầu viewport, rồi dùng nó để khởi tạo lại, lần render tiếp theo có thể phát một startIndex còn sớm hơn. Qua nhiều vòng detail → Back, vị trí có thể lùi dần về đầu.

Đây là giả thuyết về sai lệch tích lũy, chưa có số đo runtime. Nó chưa giải thích được chuyển động cuộn liên tục trên màn hình. Cần tách hai hiện tượng bằng cách ghi scrollTop thật và rangeChanged theo thời gian.

Thử trên Songs với danh sách đủ dài. Cuộn tới một bài ở giữa danh sách, ghi ID bài đầu tiên nhìn thấy, vị trí mép trên của bài và scrollTop. Mở Song Info rồi Back năm vòng liên tiếp, không cuộn bằng tay giữa các vòng. Ghi cả offset đã lưu và giá trị startIndex mỗi vòng. So sánh với vòng đầu và vòng liền trước để phát hiện độ lệch cộng dồn.

### 8.2. Callback debounce sau khi rời trang

Đã kiểm tra `@tanstack/react-pacer` 0.24.1 trong node_modules. `useDebouncedCallback` dùng `useDebouncer`; implementation mặc định gọi `debouncer.cancel()` khi unmount. Hai wrapper của NoraX không truyền `onUnmount` tùy chỉnh. Vì vậy callback còn chờ sau khi wrapper đã unmount ít có khả năng chạy theo đường mặc định.

Tuy nhiên, điều hướng có thể bắt đầu trước khi component unmount, hoặc component có thể được giữ lại khi route đổi. Cần đo thứ tự navigation, unmount và timer. `useNavigate({ from: '/main-player/songs/' })` truyền `from` mặc định vào `router.navigate`, nên không thể khẳng định callback sẽ ghi offset vào route detail hiện tại. Cần kiểm tra cách router giải quyết search/đích khi callback chạy muộn.

Thử cuộn rồi mở detail trong vòng 2,5 giây. Ghi thời điểm rangeChanged, callback, unmount, route trước/sau navigate và search của từng entry. Kiểm tra cả Songs và một trang dùng `useNavigate()` nếu có. Kết quả cần phân biệt callback bị hủy, callback chạy trước unmount và callback ghi sai entry.

### 8.3. Thử giải pháp nhỏ với API Virtuoso

Đã kiểm tra khai báo kiểu của `react-virtuoso` 4.18.24 đang cài.

| Thành phần   | Capture                             | Restore            | Dữ liệu snapshot                                               |
| ------------ | ----------------------------------- | ------------------ | -------------------------------------------------------------- |
| Virtuoso     | `VirtuosoHandle.getState(callback)` | `restoreStateFrom` | `StateSnapshot` gồm ranges kích thước đã đo và scrollTop pixel |
| VirtuosoGrid | `stateChanged`                      | `restoreStateFrom` | `GridStateSnapshot` gồm gap, item, viewport và scrollTop       |

API có mặt ở cả hai loại. Tài liệu kiểu của list yêu cầu data và totalCount tương ứng với lúc capture. API tồn tại chưa chứng minh grid responsive sẽ restore đúng sau resize. Cần thử trên bản đang cài trước khi chọn kiến trúc cuối cùng.

Đề xuất thu nhỏ thử nghiệm đầu tiên

1. Chỉ làm Songs → Song Info → Back. Giữ router restoration tắt và giữ nguyên cấu trúc Virtuoso.
2. Tắt `onDebouncedScroll` có gọi `navigate` trên Songs trong suốt thí điểm, kể cả lúc chưa có snapshot. Không dùng `scrollTopOffset` để khởi tạo Songs trong thí điểm. Giữ cơ chế cũ ở các trang chưa chuyển đổi.
3. Thử capture tại `router.subscribe('onBeforeNavigate', ...)`, lấy entry nguồn từ thông tin sự kiện và gọi `getState` qua ref còn sống. Kiểm tra trong Electron xem ref, scrollTop và callback có còn đúng tại thời điểm này. Hủy subscription khi cleanup. Không dựa vào ref lúc unmount.
4. Truyền snapshot cố định cho lần mount lại qua `restoreStateFrom`. Khi có snapshot, không truyền `initialTopMostItemIndex` vào Virtuoso. Điều chỉnh wrapper để không tự cấp giá trị mặc định trong trường hợp này. Không thay snapshot mỗi khi render và không đổi key để ép remount. Khi mở Songs mới, không truyền snapshot của entry cũ.
5. Kiểm tra data, sort/filter và số lượng trước khi dùng snapshot. Nếu không tương thích, bỏ snapshot và về đầu. Kiểm tra hành vi khi Back nhanh hoặc đi tiếp trong lúc capture. Gắn kết quả capture với entry nguồn để callback muộn không ghi đè entry khác.
6. Chỉ thêm một bộ lưu nhỏ theo entry nếu thí điểm cần. Giới hạn dung lượng khi mở rộng. Chưa cần tự tính item neo và pixel nếu API đáp ứng tiêu chí.
7. Sau khi Songs đạt, thử Albums với stateChanged và restoreStateFrom. Kiểm tra số cột, resize và số card. Nếu thất bại, thu trace trước khi chọn phương án fallback.

`onBeforeNavigate` có trong router-core đang cài và được phát trong luồng load phía client. Đây là điểm capture dự kiến, chưa xác minh thứ tự với React commit, scroll hoặc mọi loại navigation của NoraX. Kiểm tra `fromLocation` và `toLocation` thực tế, kể cả khi replace và Back. Nếu sự kiện đến khi scroller đã mất hoặc capture chưa xong trước Back, cần chọn điểm capture khác dựa trên trace.

Đây là phương án thử nghiệm, chưa xác nhận tính đúng đắn bằng Electron. Nếu API không giải quyết được dữ liệu đổi hoặc layout đổi, mới cân nhắc adapter và vị trí neo như §6.

### 8.4. Tiêu chí đo được

- Dùng cùng dữ liệu, sort/filter, kích thước cửa sổ và mức zoom cho phép đo chuẩn. Chọn bài giữa và gần cuối Songs.
- Sau mỗi Back, ID của item đầu tiên nhìn thấy phải giống trước khi mở detail. Chênh lệch tọa độ mép trên item so với viewport không quá 4 CSS pixel sau khi layout ổn định.
- Sau 5 vòng liên tiếp, vẫn cùng ID và sai lệch so với lần đầu không quá 4 CSS pixel. Không cho phép sai lệch tăng dần qua từng vòng.
- Ghi scrollTop theo frame trong lúc Back. Sau khi ổn định không được có chuỗi tự dịch chuyển về đầu khi không có thao tác người dùng. Báo riêng thời gian ổn định và các frame có dịch chuyển để đánh giá animation/layout.
- Thử mở detail ngay sau cuộn và sau hơn 2,5 giây. Kiểm tra route detail không nhận search offset của danh sách.
- PUSH mới bắt đầu ở đầu, Back/Forward dùng đúng entry. Click sidebar hai lần không kéo vị trí từ entry khác. Kiểm tra Albums sau đó với nhiều số cột và gần cuối danh sách.
- Ngưỡng 4 CSS pixel là đề xuất ban đầu cho UAT. Nếu layout hoặc dữ liệu thay đổi giữa hai lần đo, ghi riêng trường hợp đó và đánh giá theo item còn tồn tại.
