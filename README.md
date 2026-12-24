# TV-Show

- `frontend/`: Angular 19
- `backend/`: Node.js + Express 5 + TypeScript

Yêu cầu Node.js 18.19 trở lên.

## Chạy dự án (2 terminal)

    cd backend
    npm install
    npm run dev        # http://localhost:3000/api

    cd frontend
    npm install
    npm start          # http://localhost:4200 (proxy /api sang cổng 3000)

## API

| Method | Đường dẫn | Mô tả |
|---|---|---|
| GET | /api/shows?q=&genre= | Danh sách, tìm kiếm, lọc |
| GET | /api/shows/:id | Chi tiết |
| POST | /api/shows | Thêm |
| PUT | /api/shows/:id | Sửa |
| DELETE | /api/shows/:id | Xoá |
| GET | /api/genres | Danh sách thể loại |

Dữ liệu đang lưu trong bộ nhớ, mất khi khởi động lại backend. API chưa có đăng nhập.
