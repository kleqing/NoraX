# #16 — UAT cho các tab được chọn

Phạm vi gồm Home, Search, Genres, Folder, Artists, Albums, Playlists và Songs.
**Done — UAT đã được người dùng chấp nhận, cập nhật 2026-12-31.** Lỗi Albums chỉ
hiện một card và các lần phục hồi/fade-up sau Back đã được xử lý. Artist/Genre
detail đã được đo với 100 bài; có helper không sửa DB trong
[hướng dẫn detail UAT](norax-detail-scroll-uat.md).

## Mở phiên UAT

Đóng NoraX đang chạy. Từ PowerShell tại repo chạy
`./scripts/start-scroll-uat.ps1`. Script cần Python, Node, npm và môi trường
build audio engine. Phiên thử dùng `.uat-scroll/user-data` và không dùng thư viện
legacy. Nếu đã thử bộ cũ, đổi đường dẫn user-data trong script sang thư mục mới
để tránh trùng dữ liệu.

Trong Add music folder, mở `.uat-scroll/expanded/music`, chọn **80 thư mục con**
bằng Ctrl+A. Chọn chính thư mục music chỉ tạo một root trong tab Folder.
Chờ import hoàn tất. Bộ dữ liệu có 320 bài, 80 album, 80 artist và 80 genre.

Trong Playlists, dùng Import a playlist với các file
`.uat-scroll/expanded/playlists/*.m3u8` sau khi import nhạc. Có 40 playlist mẫu.
Trong hộp thoại chọn tất cả file bằng Ctrl+A để import cùng một lượt.

## Kiểm tra

| Tab       | Luồng                                                    |
| --------- | -------------------------------------------------------- |
| Home      | Cuộn xuống section, mở chi tiết rồi Back                 |
| Search    | Tìm `UAT`, cuộn kết quả, mở một kết quả rồi Back         |
| Genres    | Cuộn sâu, mở genre rồi Back                              |
| Folder    | Cuộn danh sách root, mở folder rồi Back                  |
| Artists   | Kiểm tra lại nếu cần, đã pass UAT                        |
| Albums    | Kiểm tra đủ album với filter mặc định, cuộn sâu rồi Back |
| Playlists | Sau import playlist, cuộn sâu, mở playlist rồi Back      |
| Songs     | Kiểm tra lại nếu cần, đã pass UAT                        |

Ở mỗi trang, giữ phần đầu card/hàng bị che một phần, mở chi tiết rồi Back.
Kiểm tra vị trí pixel, số item, nháy/đen và reset khi chọn trang qua sidebar.
Lặp vài lần với cửa sổ vừa và maximize.

WAV mẫu im lặng, không có ảnh bìa. Có thể import thêm nhạc riêng vào phiên UAT
nếu muốn kiểm tra tải artwork. Chưa xác minh toàn bộ import và UAT trong Electron.
