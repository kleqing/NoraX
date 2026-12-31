# UAT scroll và fade-up của Artist/Genre detail

Không cần mỗi artist hoặc genre có sẵn 100 bài. Helper dùng tối đa 100 bài thật từ
toàn thư viện và tạm gán danh sách đó cho một Artist và một Genre **trong bộ nhớ
renderer**. Không sửa DB, tag nhạc hoặc file âm thanh.

## Mở dữ liệu thử

Trong DevTools → Console của app đang chạy bằng dev server:

```js
var detailUat = await import('/@fs/D:/MusicApp/NoraX/scripts/uat-detail-song-lists.js');
await detailUat.start(100);
```

Helper mở Artist detail và ghi tên Artist/Genre cùng số bài thực tế vào Console.
Nếu thư viện ít hơn 100 bài thì dùng toàn bộ số bài hiện có. Trong phần Songs của
Artist, bấm **Show all** để mở danh sách dài.

Chuyển sang Genre thử:

```js
await detailUat.open('genre');
```

Mở lại Artist thử:

```js
await detailUat.open('artist');
```

## Các bước kiểm tra

1. Cuộn vào giữa danh sách, để hàng đầu tiên bị che khoảng nửa hàng.
2. Mở Song Info bằng tên một bài ở phía dưới, rồi Back bằng nút chuột.
3. Kiểm tra hàng đầu và phần bị che giữ nguyên, không lộ đầu trang rồi mới nhảy xuống.
4. Kiểm tra body và scrollbar cùng fade-up; không có bước đổi chiều cao scrollbar giữa animation.
5. Lặp 5 lần, thử thêm vị trí cuối danh sách và nút Back trên thanh tiêu đề.
6. Với Artist, kiểm tra **Show all** vẫn mở sau Back. Thử thêm khi chưa bấm Show all.
7. Thử cửa sổ vừa và maximize; bảo đảm vẫn cuộn đến đủ bài.

## Kết thúc

```js
await detailUat.stop();
```

Helper về Home, gỡ metadata thử và trả cấu hình query về trước khi chạy. Reload app
cũng xóa fixture. Trong phiên thử chỉ metadata Artist/Genre được giữ để các lần Back
còn cùng dữ liệu mô phỏng; query bài hát vẫn theo cấu hình cache hiện tại của app.
Đây là phép thử render/scroll với danh sách dài, chưa thay thế phép thử import hoặc
đo truy vấn DB với dữ liệu quan hệ thực lớn.
