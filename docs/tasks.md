# Danh sách Task (Tasks) — CAT (Calendar, Agenda, Timeline) Web MVP

> **Nguồn sự thật:** [spec.md](./spec.md) | **Kế hoạch kỹ thuật:** [plan.md](./plan.md)
> **Nguyên tắc thực hiện:**
> 1. Làm tuần tự theo thứ tự phụ thuộc bên dưới, mỗi task giữ diff gọn để dễ review.
> 2. **Test-first:** Với mỗi cặp **Given / When / Then** trong `spec.md`, viết test tự động trước → chạy fail → implement → chạy test xanh.
> 3. Chỉ đánh dấu `[x]` sau khi test xanh và đã review.

---

## Phase 1 — Khởi tạo Backend & Database Schema

- [x] **T1.1 — Khởi tạo project `backend/` (Modular Monolith)**
  - Tạo `backend/package.json`, `tsconfig.json`, cấu trúc `src/modules/{auth,appointments,notifications,scheduler}`, 2 entry point `src/server.ts` (API) và `src/worker.ts` (Scheduler/Worker), cấu hình Vitest + Supertest + Prisma + Fastify + Zod.
  - **Nghiệm thu:** `npm test` và `npm run build` trong `backend/` chạy được (smoke healthcheck test xanh).

- [x] **T1.2 — Thiết kế Prisma Schema, Migrations & Indexes**
  - Định nghĩa các bảng `users`, `refresh_tokens`, `password_reset_tokens`, `appointments`, `reminders`, `notification_settings`, `registered_devices`, `digest_dispatch_logs` trong `prisma/schema.prisma`.
  - Bổ sung composite index: `appointments(user_id, status, start_time)` và `reminders(status, remind_at)` + unique `(user_id, local_date)` trên `digest_dispatch_logs`.
  - **Nghiệm thu:** Migration chạy sạch trên PostgreSQL, `prisma generate` thành công.

---

## Phase 2 — Auth, Quên mật khẩu & Hồ sơ (`FR-01`, `FR-06`)

- [x] **T2.1 — Viết test tự động cho Auth & Profile (Test-first)**
  - Test `POST /auth/register`: tạo user + `notification_settings` mặc định (`enabled: true`, `07:00`), báo lỗi khi trùng email.
  - Test `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout` (thu hồi refresh token, xóa cookie).
  - Test `POST /auth/forgot-password` & `POST /auth/reset-password` (đổi mật khẩu, thu hồi token cũ, đăng nhập lại bằng mật khẩu mới).
  - Test `GET /users/me` & `PUT /users/me` (cập nhật `full_name`, validate IANA `timezone`).

- [x] **T2.2 — Implement module `auth` & `users`**
  - Implement routes, JWT access token (15p) + HttpOnly refresh cookie (hash DB), `bcrypt`, reset password token hash + expiry.
  - **Nghiệm thu:** Toàn bộ test T2.1 chạy xanh.

---

## Phase 3 — Appointments, Recurrence, Overlap & Soft-delete (`FR-02`, `FR-03`, `FR-05`)

- [x] **T3.1 — Viết test tự động cho Appointments & Reminder Sync (Test-first)**
  - Test `POST /appointments`: validate `title`, `start_time`, `end_time > start_time`; cho phép lịch quá khứ; trả metadata `overlaps` khi trùng giờ mà vẫn lưu thành công.
  - Test tạo lịch lặp lại (`daily` / `weekly` / `monthly`) với `after_count`, `on_date` và `never` (rolling window 90 ngày, gắn chung `series_id`).
  - Test `GET /appointments?start=&end=`: cô lập theo `user_id`, ẩn `cancelled` mặc định, giới hạn range tối đa 90 ngày.
  - Test `PUT /appointments/:id`: sửa giờ → hủy `reminders` cũ `pending` và tạo lại `reminders` mới (bỏ qua mốc đã qua); chặn 403/404 nếu sửa lịch user khác.
  - Test `DELETE /appointments/:id`: soft-delete chuyển `status = 'cancelled'` và chuyển toàn bộ `reminders` `pending` → `cancelled`.

- [x] **T3.2 — Implement module `appointments` & `recurrenceGenerator`**
  - Implement CRUD, overlap detector, recurrence generator (rolling window 90 ngày), và reminder sync trong cùng DB transaction.
  - **Nghiệm thu:** Toàn bộ test T3.1 chạy xanh.

---

## Phase 4 — Notification Settings, Devices & Workers (`FR-04`, `FR-05`, `FR-06`)

- [x] **T4.1 — Viết test tự động cho Settings, Reminder Worker & Morning Digest (Test-first)**
  - Test `GET/PUT /notifications/settings` và `GET/POST /devices/register`.
  - Test **Reminder Worker**: lấy đúng job `pending` đến hạn (`FOR UPDATE SKIP LOCKED`), bỏ qua lịch `cancelled`, đánh dấu `sent` sau khi gửi qua mock Push/Email transport, không gửi trùng khi chạy 2 lần.
  - Test **Morning Digest Scheduler**: quy đổi theo `user.timezone`; gửi 1 lần khi khớp `morning_summary_time` và có lịch `scheduled` trong ngày; ghi `skipped_empty` (không gửi) nếu ngày không có lịch; không gửi nếu `morning_summary_enabled = false`; chặn gửi lặp bằng `digest_dispatch_logs`.

- [x] **T4.2 — Implement module `notifications` & `scheduler` (`src/worker.ts`)**
  - Implement `NotificationTransport` (Web Push VAPID + Nodemailer adapter), Reminder Worker (`SKIP LOCKED`), Morning Digest Scheduler, và cron sinh tiếp rolling window cho lịch lặp `never`.
  - **Nghiệm thu:** Toàn bộ test T4.1 chạy xanh.

---

## Phase 5 — Nối Frontend & Hoàn thiện Compliance theo `spec.md`

- [x] **T5.1 — Nối Frontend với Live API & Luồng Quên mật khẩu (`FR-01`)**
  - Cấu hình `VITE_API_BASE_URL`, bổ sung `forgotPassword` / `resetPassword` / `logout` vào `authService.ts`, thêm UI Quên mật khẩu / Đặt lại mật khẩu ở `Login.tsx` (hoặc route `/forgot-password`).

- [x] **T5.2 — Cảnh báo trùng giờ & Xác nhận xóa lịch ở Frontend (`FR-02`, `FR-03`)**
  - Hiển thị cảnh báo nhẹ khi lịch trùng giờ (từ API `overlaps` hoặc check client), và thêm hộp thoại xác nhận trước khi xóa mềm lịch (`AppointmentDetail.tsx` / `CalendarView.tsx`).

- [x] **T5.3 — Sửa Dark Mode đúng chuẩn (`FR-06`)**
  - Tra cứu skill `.agents/skills/modern-web-guidance` (`dark-mode.md`), bổ sung Tailwind `dark:` / CSS variables đồng bộ cho `AppShell`, các trang (`Dashboard`, `CalendarView`, `Settings`, `Profile`, `AppointmentDetail`) và modal để Sáng / Tối / Theo thiết bị hoạt động hoàn chỉnh.
  - Kiểm tra lại `AppShell.tsx` & `Settings.tsx`: đảm bảo không trùng nút điều hướng và chỉ giữ 1 điểm chuyển ngôn ngữ (`FR-06`, `FR-07`).

- [x] **T5.4 — Kiểm thử tích hợp End-to-End & Build**
  - Chạy `npm run build` ở cả `backend/` và frontend root, kiểm tra toàn bộ checklist `FR-01` → `FR-07`.

---

## Phase 6 — Hardening Backend, Hiệu năng Worker & Mail/Web Push thật (`spec-backend-hardening.md`)

- [x] **T6.1 — Cập nhật Prisma Schema & Migration cho Giai đoạn 2 (`HB-03`, `HB-05`)**
  - Thêm `retry_count Int @default(0)` vào `reminders` và tạo bảng `in_app_notifications` (`user_id`, `type`, `title`, `body`, `appointment_id?`, `read`, `created_at`) kèm index `(user_id, read, created_at)`.
  - Chạy `npx prisma migrate dev` & `npx prisma generate`.

- [x] **T6.2 — Security Hardening: Helmet, Rate Limit & Refresh Token Rotation (`HB-01`, `HB-02`)**
  - **Test-first:** Test security headers, test `429` khi vượt `5 req/phút` ở `/auth/login` | `/auth/forgot-password`, và test Refresh Token Rotation (đổi cookie mới, dùng lại token cũ → `401` + thu hồi toàn bộ phiên user).
  - **Implement:** Cài `@fastify/helmet`, `@fastify/rate-limit`, cập nhật `app.ts` & `modules/auth/index.ts`.

- [x] **T6.3 — Tối ưu Worker Batch, Concurrency, Retry 3 lần & Gia hạn Rolling Window (`HB-03`)**
  - **Test-first:** Test rút cạn >50 reminders trong 1 tick, test retry tối đa 3 lần trước khi `failed`, test gom nhóm Morning Digest theo `(timezone, morning_summary_time)`, và test gia hạn lịch lặp `never` đủ 90 ngày tới.
  - **Implement:** Tách `rollingWindow.ts`, nâng cấp `scheduler/index.ts`.

- [x] **T6.4 — Real Mail & Web Push Transport + API Lịch sử thông báo (`HB-04`, `HB-05`)**
  - **Test-first:** Test `410 Gone` tự xóa `registered_devices`, test lưu `in_app_notifications` khi Worker gửi xong, test `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `POST /api/notifications/read-all`.
  - **Implement:** Cài `web-push`, tách `scheduler/transport.ts` (Nodemailer + Web Push VAPID; *lưu ý `H-03`: tạm dùng nội dung text/HTML gọn sạch, nâng cấp template chi tiết sau*), thêm routes `/api/notifications/*` vào `modules/notifications/index.ts`.

---

## Phase 6.5 — Hoàn thiện 100% Backend Chuẩn Production (`spec-backend-completion.md`)

- [ ] **T6.5.1 — Template Email HTML chuẩn CAT (`BC-01`, `H-03`)**
  - Tách `backend/src/modules/scheduler/emailTemplates.ts` (Reminder, Morning Digest, Password Reset), escape HTML chống XSS, kèm nút mở nhanh lịch hẹn.
  - Viết test kiểm tra output HTML & text cho cả 3 loại email.

- [ ] **T6.5.2 — API VAPID Public Key & Xóa thiết bị Push (`BC-02`)**
  - Thêm `GET /api/notifications/vapid-public-key` và `DELETE /api/devices/:id` (kiểm tra quyền sở hữu).
  - Viết test tự động cho cả 2 endpoint.

- [ ] **T6.5.3 — Sửa / Xóa cả chuỗi lịch lặp `scope=series` (`BC-03`)**
  - Hỗ trợ `?scope=single|series` trên `PUT` & `DELETE /api/appointments/:id` + đồng bộ/hủy `pending` reminders.
  - Viết test tự động cho sửa/xóa 1 buổi vs cả chuỗi tương lai.

- [ ] **T6.5.4 — Production Readiness: DB Healthcheck, Secret Fail-Fast, Graceful Shutdown & Guide Deploy 0đ (`BC-04`)**
  - Nâng cấp `GET /api/health` ping DB (`SELECT 1`), fail-fast nếu dùng JWT secret mặc định ở `production`, graceful shutdown trong `server.ts` & `worker.ts`, và tạo `docs/deploy-free-tier.md`.
