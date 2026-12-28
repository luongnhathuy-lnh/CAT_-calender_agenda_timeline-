# Kế hoạch Kỹ thuật (Technical Plan) — CAT (Calendar, Agenda, Timeline) Web MVP

> **Nguồn sự thật:** [spec.md](./spec.md)
> **Trạng thái:** **Đã duyệt — Sẵn sàng triển khai theo [tasks.md](./tasks.md)**
> **Nguyên tắc:** Tận dụng tối đa cấu trúc, types và API client đang có ở Frontend; không tạo bảng/tính năng trùng lặp; mọi thay đổi đều bám sát `spec.md`.

---

## 1. Kiến trúc & Tech Stack

### 1.1. Backend (Mới — đặt tại `backend/` trong repo hoặc tách thư mục rõ ràng)
| Thành phần | Lựa chọn | Lý do |
|---|---|---|
| Runtime & Framework | **Node.js + TypeScript + Fastify (Modular Monolith)** | Chia 4 module (`auth`, `appointments`, `notifications`, `scheduler`) + 2 entry point (`server.ts` & `worker.ts`) |
| Database & ORM | **PostgreSQL + Prisma ORM** | Quan hệ rõ ràng (`users`, `appointments`, `reminders`, `notification_settings`), migration chuẩn |
| Auth & Security | **JWT (`access_token` + `refresh_token` HttpOnly cookie) + `bcrypt`** | Khớp sẵn cơ chế interceptor & `/auth/refresh` trong [apiClient.ts](../src/services/apiClient.ts) |
| Validation | **Zod** | Dùng chung triết lý schema validation với Frontend |
| Scheduler / Queue | **PostgreSQL `FOR UPDATE SKIP LOCKED` + Cron 1 phút** | Không cần Redis ở MVP nhưng vẫn chống gửi trùng tuyệt đối khi chạy nhiều worker |
| Push & Email | **Web Push (`web-push` VAPID) + Nodemailer (SMTP/abstract adapter)** | Có interface `NotificationTransport` để MVP cắm SMTP/test-mailer dễ dàng, mở rộng SendGrid/FCM sau |
| Testing | **Vitest + Supertest** | Chạy nhanh, test-first trực tiếp theo từng cặp Given/When/Then trong `spec.md` |

### 1.2. Frontend (Tái sử dụng codebase hiện tại tại `src/`)
- **Giữ nguyên:** React + Vite + TypeScript + TailwindCSS + Zustand (`authStore`, `uiStore`, `notificationStore`) + TanStack Query + React Hook Form + Zod.
- **Tái sử dụng hợp đồng dữ liệu:** [src/types/index.ts](../src/types/index.ts) và các service trong `src/services/` (`apiClient.ts`, `authService.ts`, `appointmentService.ts`, `notificationService.ts`).
- **Phần Frontend cần bổ sung/sửa theo `spec.md` (chỉ làm khi tới task tương ứng):**
  - Hoàn thiện **Dark Mode (`FR-06`)**: dùng `modern-web-guidance` (`dark-mode.md`) để CSS/Tailwind hỗ trợ Sáng / Tối / Theo thiết bị thật sự trên toàn bộ layout, card, input, modal.
  - Thêm cảnh báo **trùng giờ** (`FR-02`) khi tạo/sửa lịch.
  - Thêm **hộp thoại xác nhận xóa lịch** (`FR-03`) trước khi gọi `DELETE /appointments/:id`.
  - Thêm luồng **Quên mật khẩu / Đặt lại mật khẩu** (`FR-01`) nối với API mới.
  - Dọn nút điều hướng / chuyển ngôn ngữ trùng lặp theo `FR-06`, `FR-07`.

---

## 2. Data Model (PostgreSQL / Prisma)

Khớp trực tiếp với các interface trong [src/types/index.ts](../src/types/index.ts):

### 2.1. `users`
- `id` (UUID, PK)
- `email` (String, Unique)
- `password_hash` (String)
- `full_name` (String)
- `timezone` (String, IANA, mặc định theo trình duyệt lúc đăng ký hoặc `'Asia/Ho_Chi_Minh'`)
- `created_at`, `updated_at` (Timestamptz UTC)

### 2.2. `password_reset_tokens` (mới — phục vụ `FR-01` Quên mật khẩu)
- `id` (UUID, PK)
- `user_id` (UUID, FK -> `users.id`)
- `token_hash` (String, Unique)
- `expires_at` (Timestamptz UTC)
- `used_at` (Timestamptz UTC, nullable)

### 2.3. `refresh_tokens` (quản lý thu hồi phiên khi đăng xuất `FR-01`)
- `id` (UUID, PK)
- `user_id` (UUID, FK -> `users.id`)
- `token_hash` (String, Unique)
- `expires_at` (Timestamptz UTC)
- `revoked_at` (Timestamptz UTC, nullable)

### 2.4. `appointments`
- Index chính: **`(user_id, status, start_time)`** (tối ưu load lịch & check overlap).
- `id` (UUID, PK)
- `user_id` (UUID, FK -> `users.id`, indexed)
- `series_id` (UUID, nullable — nhóm các lịch sinh ra từ cùng 1 chuỗi lặp)
- `title` (String, required)
- `description` (String, default `""`)
- `location` (String, default `""`)
- `start_time` (Timestamptz UTC, indexed)
- `end_time` (Timestamptz UTC)
- `category` (`meeting | work | personal | health | other`)
- `status` (`scheduled | completed | cancelled` — soft-delete dùng `cancelled`)
- `recurrence_frequency` (`none | daily | weekly | monthly`)
- `recurrence_interval` (Int, default `1`)
- `recurrence_end_type` (`never | after_count | on_date`)
- `recurrence_count` (Int, nullable)
- `recurrence_end_date` (String `YYYY-MM-DD`, nullable)
- `created_at`, `updated_at`

### 2.5. `reminders`
- Index chính: **`(status, remind_at)`** (worker quét `pending` đến hạn cực nhanh).
- `id` (UUID, PK)
- `appointment_id` (UUID, FK -> `appointments.id`, indexed)
- `offset_minutes` (`15 | 60 | 1440`)
- `remind_at` (Timestamptz UTC)
- `channel` (`push | email | both`)
- `status` (`pending | processing | sent | failed | cancelled`)
- `sent_at` (Timestamptz UTC, nullable)

### 2.6. `notification_settings`
- `id` (UUID, PK)
- `user_id` (UUID, Unique FK -> `users.id`)
- `morning_summary_enabled` (Boolean, default `true`)
- `morning_summary_time` (String `HH:mm`, default `'07:00'`)
- `push_enabled` (Boolean, default `true`)
- `email_enabled` (Boolean, default `true`)

### 2.7. `registered_devices` & `digest_dispatch_logs`
- `registered_devices`: `id`, `user_id`, `name`, `platform` (`web | mobile`), `endpoint`, `p256dh`, `auth`, `token_preview`, `registered_at`.
- `digest_dispatch_logs`: `id`, `user_id`, `local_date` (`YYYY-MM-DD`), `channel`, `status` (`sent | skipped_empty | failed`), `created_at` — Unique `(user_id, local_date)` để đảm bảo mỗi ngày địa phương chỉ gửi Morning Digest **đúng 1 lần** (idempotency).

---

## 3. API Contract (REST JSON — Khớp `apiClient.ts`)

Base path: `/api` (hoặc `VITE_API_BASE_URL`).

### 3.1. Auth & User (`FR-01`, `FR-06`)
- `POST /auth/register` — `{ email, password, full_name, timezone }` → `201 { access_token, user }` + set HttpOnly `refresh_token` cookie; tự tạo `notification_settings` mặc định (`enabled: true`, `07:00`).
- `POST /auth/login` — `{ email, password }` → `200 { access_token, user }` + set cookie.
- `POST /auth/refresh` — đọc cookie `refresh_token` → `200 { access_token }`.
- `POST /auth/logout` — thu hồi `refresh_token`, xóa cookie → `204`.
- `POST /auth/forgot-password` — `{ email }` → luôn trả `200` (tránh dò email), tạo reset token.
- `POST /auth/reset-password` — `{ token, new_password }` → đổi mật khẩu, thu hồi các refresh token cũ.
- `GET /users/me` & `PUT /users/me` — xem/cập nhật `full_name`, `timezone` (validate IANA timezone).

### 3.2. Appointments (`FR-02`, `FR-03`, `FR-05`)
- `GET /appointments?start=&end=&include_cancelled=false` — trả danh sách lịch thuộc `req.user.id` trong khoảng thời gian (mặc định ẩn `cancelled`, giới hạn range tối đa 90 ngày/request).
- `GET /appointments/:id` — trả chi tiết lịch của `req.user.id` (`404` nếu không tồn tại hoặc thuộc user khác).
- `POST /appointments` — tạo lịch đơn hoặc chuỗi lặp lại (`series_id`; với `never` dùng rolling window 90 ngày), tự sinh các bản ghi `reminders` cho các mốc tương lai (`remind_at > now`); trả thêm metadata `overlaps: Appointment[]` nếu trùng giờ để client cảnh báo nhẹ mà vẫn lưu thành công.
- `PUT /appointments/:id` — cập nhật lịch; nếu `start_time` hoặc `reminders` hoặc `status` đổi, hủy `reminders` cũ đang `pending` và tạo lại `reminders` mới cho các mốc tương lai.
- `DELETE /appointments/:id` — soft-delete: đặt `status = 'cancelled'` và chuyển toàn bộ `reminders` đang `pending` sang `cancelled`.

### 3.3. Notification Settings & Devices (`FR-04`, `FR-06`)
- `GET /notifications/settings` — lấy cấu hình của `req.user.id`.
- `PUT /notifications/settings` — cập nhật `morning_summary_enabled`, `morning_summary_time`, `push_enabled`, `email_enabled`.
- `GET /devices` & `POST /devices/register` — liệt kê / đăng ký Web Push subscription của user.

---

## 4. Worker & Scheduler Logic (`FR-04`, `FR-05`)

1. **Reminder Worker (chạy mỗi phút):**
   - Dùng `SELECT ... FROM reminders WHERE status = 'pending' AND remind_at <= NOW() FOR UPDATE SKIP LOCKED` trong transaction để chuyển sang `processing` (an toàn khi chạy song song nhiều worker).
   - Bỏ qua lịch không còn `status = 'scheduled'`, gửi bất đồng bộ qua `NotificationTransport` (`push` / `email`), cập nhật `status = 'sent'`, `sent_at = now` (hoặc `failed` nếu lỗi).
2. **Morning Digest Scheduler (chạy mỗi phút):**
   - Quy đổi `now` sang `user.timezone` của từng user đang bật `morning_summary_enabled = true`.
   - Nếu giờ địa phương khớp `morning_summary_time` và chưa có bản ghi trong `digest_dispatch_logs` cho `(user_id, local_date)`:
     - Truy vấn lịch `scheduled` trong ngày địa phương đó (`[00:00..23:59]` theo `user.timezone`).
     - Nếu `count === 0` → ghi `digest_dispatch_logs` với `status = 'skipped_empty'` (không gửi).
     - Nếu `count > 0` → gửi qua các kênh đang bật (`push_enabled` / `email_enabled`) và ghi `status = 'sent'`.

---

## 5. Ranh giới & Quy tắc thực hiện tiếp theo
- Sau khi bạn duyệt `plan.md` này, tôi sẽ lập **`tasks.md`** chia nhỏ theo phụ thuộc:
  1. Khởi tạo backend + DB schema (Prisma)
  2. Auth & Reset password + tests
  3. Appointments + Recurrence + Overlap + Soft-delete + Reminder sync + tests
  4. Notification settings, Devices, Reminder Worker & Morning Digest Scheduler + tests
  5. Nối Frontend với Live API + fix Dark Mode (theo skill `modern-web-guidance`) + Delete confirm + Overlap warning + Forgot Password UI
- Mỗi task đi theo quy trình: **Viết test từ Given/When/Then trước → Implement → Chạy test xanh → Review diff**.
