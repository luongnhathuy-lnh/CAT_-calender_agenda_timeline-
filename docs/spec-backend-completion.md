# Đặc tả Hoàn thiện Backend (Phase 6.5) — Chuẩn Production & Ổn định

> **Vai trò tài liệu:** Chốt 4 mảnh Backend còn thiếu trước khi đưa API + Worker vào sử dụng ổn định.
> **Trạng thái:** **Đã chốt — Sẵn sàng triển khai theo [tasks.md](./tasks.md)**
> **Tham chiếu:** [spec.md](./spec.md), [spec-backend-hardening.md](./spec-backend-hardening.md).

---

## 1. Mục tiêu & Phạm vi

Khép kín 100% Backend CAT: template Email hoàn chỉnh (`H-03`), vòng đời thiết bị Web Push đầy đủ, thao tác trên cả chuỗi lịch lặp, kiểm tra sức khỏe DB thật, chặn secret mặc định khi chạy production và graceful shutdown.

---

## 2. Yêu cầu chức năng & Tiêu chí nghiệm thu (Given / When / Then)

### BC-01 — Template Email HTML chuẩn CAT (giải quyết `H-03`)
- **Given** Worker gửi nhắc nhở (`reminder`) hoặc bản tổng hợp sáng (`morning_digest`), **When** render email, **Then** email có cả bản `text` lẫn `html` gọn đẹp (header **CAT**, thẻ thông tin thời gian/tiêu đề, nút mở nhanh lịch hẹn theo `APP_URL`/`CORS_ORIGIN`, escape HTML chống XSS).
- **Given** người dùng yêu cầu đặt lại mật khẩu, **When** backend gửi email reset, **Then** sử dụng cùng hệ thống template CAT.

---

### BC-02 — Web Push Public Key & Xóa thiết bị Push
- **Given** backend đã cấu hình `VAPID_PUBLIC_KEY`, **When** client gọi `GET /api/notifications/vapid-public-key`, **Then** server trả `200 { public_key }`.
- **Given** backend chưa cấu hình `VAPID_PUBLIC_KEY`, **When** client gọi `GET /api/notifications/vapid-public-key`, **Then** server trả `503`.
- **Given** thiết bị thuộc user đang đăng nhập, **When** user gọi `DELETE /api/devices/:id`, **Then** xóa bản ghi thiết bị và trả `204`.
- **Given** thiết bị không tồn tại hoặc thuộc user khác, **When** gọi `DELETE /api/devices/:id`, **Then** trả `404`.

---

### BC-03 — Sửa / Xóa cả chuỗi lịch lặp (`scope=series`)
- **Given** một lịch hẹn thuộc chuỗi `series_id` có nhiều buổi `scheduled`, **When** chủ sở hữu gọi `PUT /api/appointments/:id?scope=series` (đổi tiêu đề/địa điểm/ghi chú/danh mục hoặc dịch giờ `start_time`/`end_time`), **Then** cập nhật toàn bộ các buổi `scheduled` từ buổi đó trở đi (giữ nguyên các buổi đã `completed`/`cancelled` và đồng bộ lại `pending` reminders).
- **Given** chủ sở hữu gọi `DELETE /api/appointments/:id?scope=series`, **When** thực thi, **Then** soft-delete (`status = 'cancelled'`) toàn bộ buổi `scheduled` từ buổi đó trở đi trong cùng `series_id` và hủy các `pending` reminders tương ứng.
- **Given** không truyền `scope` (hoặc `scope=single`), **When** gọi `PUT`/`DELETE /api/appointments/:id`, **Then** giữ nguyên hành vi chỉ tác động 1 buổi lẻ.

---

### BC-04 — Production Readiness & An toàn khi Deploy
- **Given** PostgreSQL đang kết nối bình thường, **When** gọi `GET /api/health`, **Then** trả `200 { status: 'ok', service: 'cat-api', db: 'connected' }`.
- **Given** PostgreSQL mất kết nối, **When** gọi `GET /api/health`, **Then** trả `503 { status: 'error', service: 'cat-api', db: 'disconnected' }`.
- **Given** `NODE_ENV=production` và `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` vẫn là giá trị mặc định dev, **When** validate config, **Then** hệ thống throw lỗi ngay lúc khởi động (fail-fast).
- **Given** server/worker nhận tín hiệu `SIGINT` hoặc `SIGTERM`, **When** tắt tiến trình, **Then** đóng Fastify và gọi `prisma.$disconnect()` gọn gàng.
- Có hướng dẫn deploy 0đ tại `docs/deploy-free-tier.md` (Neon + Render/Koyeb + Vercel).
