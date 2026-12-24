# Quy ước giao diện (frontend)

- Icon: chỉ dùng `<app-icon name="..." />` (`frontend/src/app/shared/icon.component.ts`). Không dùng ký tự (`‹ › → ▾ ▶ ✕ ★ +`) và không viết SVG trực tiếp trong trang. Thiếu icon thì thêm vào `PATHS`.
- Nút quay về: chỉ dùng `<app-back-link />` (đổi đích bằng `to`, `label`), đặt ở đầu mỗi trang con. Không tự viết class `.back`.
- Nút quay về luôn nằm ở mép trái vùng nội dung. Trang hẹp thì chỉ căn giữa phần nội dung bên dưới, không căn giữa `:host`.
- Nút chỉ có icon phải có `aria-label`.

## Đa ngôn ngữ

- Chữ nằm trong `frontend/src/app/i18n/<ngôn ngữ>/<phần>.json`. Khoá = tên file + tên mục: `home.json` + `schedule` là `t('home.schedule')`.
- Không viết chữ hiển thị trực tiếp trong component. Thêm mục vào file ở `vi/` và cùng file đó ở mọi ngôn ngữ khác.
- File JSON mới: khai báo trong `index.ts` của từng ngôn ngữ.
- Chữ nằm trong dữ liệu mẫu (tên gói, mô tả chương trình) lưu bằng khoá và hiển thị qua `tr(...)`.
- Số, ngày tháng: dùng `i18n.number`, `i18n.date`, `i18n.months`.
- Thêm ngôn ngữ (ví dụ tiếng Nhật): sao chép thư mục `en/` thành `ja/`, dịch phần giá trị trong các file JSON (giữ nguyên tên mục và `{...}`), rồi thêm một dòng vào `i18n/languages.ts`. Thiếu mục thì `ng build` sẽ báo lỗi.

## Đường dẫn theo ngôn ngữ

- Đường dẫn nằm trong `route.json` của từng ngôn ngữ. Không viết cứng `routerLink="/..."`, dùng `[routerLink]="i18n.link('tên trang')"`.
- Trang mới: thêm mục vào mọi `route.json` và một dòng trong `PAGES` ở `app.routes.ts`.
- Hai trang khác nhau không được trùng đường dẫn, kể cả ở hai ngôn ngữ khác nhau.
