# Đặc tả Backend Giai đoạn 2 — Hardening, Hiệu năng Worker, Mail & Web Push thật

> **Vai trò tài liệu:** Spec mở rộng cho Backend (giữ nguyên Frontend hiện tại, làm sau).
> **Trạng thái:** **Đã chốt (Clarified — Sẵn sàng triển khai)**
> **Tham chiếu:** [spec.md](./spec.md), [plan.md](./plan.md).

---

## 1. Mục tiêu & Phạm vi

Nâng cấp Backend CAT từ mức **Web MVP chạy được** lên mức **an toàn khi mở public, chịu tải cao ở khung giờ cao điểm (07:00 sáng) và gửi được Email / Web Push thật + lưu lịch sử chuông thông báo**.

- **Trong phạm vi Spec này:**
  1. Bảo mật API (`Helmet`, `Rate Limit`, `Refresh Token Rotation`).
  2. Tối ưu Worker chịu tải (rút cạn batch `processDueReminders`, gom nhóm & gửi song song `processMorningDigests`, gia hạn rolling window 90 ngày cho lịch `never`).
  3. Gửi **Email** & **Web Push** thật từ Worker (có retry + dọn device hết hạn).
  4. Lưu & cung cấp API **lịch sử thông báo** cho chuông (`GET /api/notifications`, đánh dấu đã đọc).
- **Ngoài phạm vi:** Sửa giao diện Frontend, Chatbox AI (tách thành spec riêng sau).

---

## 2. Yêu cầu chức năng & Tiêu chí nghiệm thu (Given / When / Then)

### HB-01 — Security Headers & Rate Limiting
Bảo vệ API khỏi brute-force đăng nhập, spam gửi mail quên mật khẩu và thiếu HTTP security header.

- **Given** client gửi request tới bất kỳ endpoint `/api/*`, **When** server trả response, **Then** response phải có đầy đủ security headers chuẩn từ `@fastify/helmet`.
- **Given** một IP/client gửi quá ngưỡng cho phép vào `/api/auth/login`, `/api/auth/register`, `/api/auth/forgot-password`, **When** vượt ngưỡng trong cửa sổ thời gian, **Then** server chặn bằng mã `429 Too Many Requests` kèm header `Retry-After`.
- **Quy tắc Rate Limit (đã chốt `H-01`):**
  - Global: `100 req / phút / IP`.
  - Nhóm Auth nhạy cảm (`/api/auth/login`, `/api/auth/register`, `/api/auth/forgot-password`): `5 req / phút / IP`.

---

### HB-02 — Refresh Token Rotation & Chống dùng lại Token bị lộ
Mỗi lần làm mới `access_token` sẽ cấp `refresh_token` mới và thu hồi `refresh_token` cũ ngay lập tức.

- **Given** user có `refresh_token` A còn hiệu lực, **When** gọi `POST /api/auth/refresh`, **Then** hệ thống đánh dấu token A đã thu hồi (`revoked_at = now`), tạo token B mới (lưu hash trong DB), set cookie `refresh_token = B` và trả về `access_token` mới.
- **Given** kẻ gian hoặc client dùng lại `refresh_token` A đã bị thu hồi trước đó, **When** gọi `POST /api/auth/refresh`, **Then** hệ thống trả `401` và **thu hồi toàn bộ `refresh_tokens` đang hoạt động của user đó** để ép đăng nhập lại an toàn.

---

### HB-03 — Tối ưu Worker chịu tải cao (Batch & Concurrency)
Đảm bảo Worker không bị nghẽn khi hàng nghìn user có cùng `morning_summary_time` (ví dụ `07:00`) hoặc nhiều nhắc nhở đến hạn cùng lúc.

- **Given** có hơn 50 reminders đến hạn trong cùng 1 phút, **When** `processDueReminders` chạy, **Then** worker lặp theo batch (`FOR UPDATE SKIP LOCKED`, mỗi batch 50–100 dòng) cho tới khi hết job đến hạn trong tick đó, gửi song song có giới hạn concurrency (vd 10 job/lần).
- **Given** có nhiều user cùng múi giờ & cùng `morning_summary_time`, **When** `processMorningDigests` chạy, **Then** worker nhóm user theo `(timezone, morning_summary_time)` khớp giờ hiện tại, truy vấn batch lịch hẹn trong ngày (thay vì query từng user N+1), rồi gửi song song có kiểm soát concurrency và ghi `digest_dispatch_logs`.
- **Given** lịch lặp lại `end_type = 'never'` đã qua một phần thời gian, **When** job bảo trì rolling window chạy định kỳ (hằng ngày), **Then** hệ thống sinh nối tiếp các instance mới để luôn phủ đủ **90 ngày tới** (không tạo trùng lặp).
- **Quy tắc Retry (đã chốt `H-02`):** Nếu gửi Push/Email lỗi tạm thời, thử lại tối đa **`3 lần`** (`retry_count` trên `reminders`); quá 3 lần mới đánh dấu `failed`.

---

### HB-04 — Gửi Email & Web Push thật trong Worker
Worker dùng transport thật thay cho `console.log` khi có cấu hình SMTP / VAPID.

- **Given** hệ thống có cấu hình `SMTP_*`, **When** Worker gửi nhắc nhở hoặc Morning Digest có kênh `email`, **Then** hệ thống gửi email qua `nodemailer` tới `user.email`.
- **Given** user đã đăng ký thiết bị Web Push (`registered_devices` có `endpoint`, `p256dh`, `auth`) và hệ thống có `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY`, **When** Worker gửi thông báo có kênh `push`, **Then** hệ thống gửi push qua `web-push`.
- **Given** Push Service trả mã `410 Gone` hoặc `404 Not Found` (subscription trình duyệt đã hết hạn/hủy), **When** Worker nhận phản hồi lỗi này, **Then** tự động xóa bản ghi `registered_devices` tương ứng để không gửi rác ở các lần sau.
- **Nội dung Email giai đoạn này (đã chốt `H-03`):**
  - Hiện tại dùng **bản text + HTML tối giản, gọn sạch** (tiêu đề, giờ bắt đầu, địa điểm, danh sách lịch trong ngày) để chạy thông suốt luồng gửi mail của Worker.
  - **LƯU Ý NHẮC LẠI SAU (`TODO`):** Khi bước sang giai đoạn hoàn thiện luồng Email/UI, cần gợi ý lại cho người dùng thiết kế template Email HTML chi tiết hơn (branding **CAT**, nút mở nhanh lịch hẹn, song ngữ EN/VI, hiển thị đẹp trên Gmail/Outlook).

---

### HB-05 — API Lịch sử thông báo cho Chuông (`NotificationBell`)
Lưu lại các thông báo (nhắc nhở & Morning Digest) vào DB để đồng bộ giữa Web và sau này là Mobile/AI.

- **Given** Worker gửi thành công 1 nhắc nhở hoặc 1 Morning Digest cho user, **When** hoàn tất gửi, **Then** hệ thống lưu thêm 1 bản ghi vào bảng `in_app_notifications` (`user_id`, `type`, `title`, `body`, `appointment_id?`, `read: false`, `created_at`).
- **Given** user đã đăng nhập, **When** gọi `GET /api/notifications?limit=20`, **Then** trả danh sách thông báo mới nhất của user đó kèm `unread_count`.
- **Given** user bấm đọc 1 thông báo hoặc đọc tất cả, **When** gọi `PATCH /api/notifications/:id/read` hoặc `POST /api/notifications/read-all`, **Then** cập nhật `read = true` trong DB.
