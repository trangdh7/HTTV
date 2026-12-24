# TV Channel API

## Chạy trên máy cá nhân

1. Cài Node.js và SQL Server. Với Windows Authentication, dùng Microsoft ODBC Driver 18 for SQL Server và giữ các gói tùy chọn khi cài npm.
2. Mở `db/schema.sql` trong SSMS, kết nối đúng instance rồi chạy một lần trên máy chưa có các bảng này. Script tạo `tv_channel` và dữ liệu mẫu. Tài khoản chạy script cần quyền tạo database nếu database chưa tồn tại.
3. Từ thư mục gốc dự án, chạy trong PowerShell

```powershell
cd backend
npm ci
npm run setup:env
```

Lệnh cuối tạo `.env` và sinh `JWT_SECRET` ngẫu nhiên, giữ nguyên file nếu đã có. Kiểm tra `DB_SERVER` trong `.env` theo tên máy chủ trong SSMS. Cấu hình mặc định dùng `.\SQLEXPRESS` và tài khoản Windows đang chạy Node. Tài khoản cần quyền đọc và ghi các bảng ứng dụng. Chỉ dùng `DB_TRUST_CERT=true` trong môi trường phát triển cục bộ.

Nếu dùng SQL Authentication, đặt `DB_WINDOWS_AUTH=false`, `DB_SERVER=localhost`, `DB_PORT` theo cổng TCP của instance và điền `DB_USER`, `DB_PASSWORD`. Bật TCP/IP cho instance này. Không đưa `.env` vào Git.

```powershell
npm run dev
```

Mở [Swagger UI](http://localhost:3000/api/docs/) hoặc [OpenAPI JSON](http://localhost:3000/api/openapi.json). Thử `GET /api/categories` để kiểm tra kết nối. Khi thiếu cấu hình DB, tài liệu và API demo `/api/shows`, `/api/genres` vẫn hoạt động. Hai API demo lưu trong RAM và chưa yêu cầu đăng nhập.

## Thử quyền quản trị

1. Trong Swagger, gọi `POST /api/auth/register` với email, tên và mật khẩu của bạn. Mật khẩu dài từ 8 ký tự và tối đa 72 byte UTF-8. Tài khoản mới có quyền `customer`.
2. Để cấp quyền admin đầu tiên, thay email bên dưới bằng địa chỉ vừa đăng ký và chạy trong SSMS sau khi xác nhận đúng tài khoản.

```sql
USE tv_channel;
UPDATE dbo.users SET role = N'admin' WHERE email = N'ban@example.com';
```

3. Dán `accessToken` vào **Authorize**. Quyền được đọc từ DB mỗi lần gọi. Gọi `GET /api/channels?all=true` để xem cả kênh ẩn.
4. Dùng `POST /api/uploads` tải ảnh hoặc MP4 tối đa 200 MiB. Gán `url` trả về vào `logoUrl`, `imageUrl` hoặc `mediaUrl`. File lưu ở `backend/uploads` và có thể truy cập công khai qua URL. Xóa bản ghi không xóa file.
5. Dùng ID số của danh mục làm `categoryId`. Trường `code` là mã danh mục của frontend. `PUT` thay thế dữ liệu, các trường tùy chọn bị bỏ qua sẽ về mặc định. Video `scheduled` cần `scheduledAt` theo ISO 8601 có múi giờ. Chỉ video `published` và `live` thuộc danh mục hiển thị mới xuất hiện công khai. Chưa có tiến trình tự xuất bản theo giờ.

JWT có hạn 15 phút. Gọi `POST /api/auth/refresh` với `refreshToken` để lấy cặp mới và thay cả hai token. Phiên hết hạn sau 30 ngày kể từ khi đăng nhập. Đăng xuất thu hồi phiên hiện tại. Đổi mật khẩu hoặc thay đổi quyền tài khoản thu hồi tất cả phiên của tài khoản đó.

## Kiểm thử

- `npm run build` biên dịch TypeScript.
- `npm test` chạy kiểm thử không cần DB.
- `npm run test:sql` dùng cấu hình kết nối trong `.env` và tạo schema ngẫu nhiên trong `tempdb`. Chỉ chạy với tài khoản phát triển có quyền tạo schema, bảng và trigger trong `tempdb`. Test chạy HTTP và rollback sau khi hoàn tất.
