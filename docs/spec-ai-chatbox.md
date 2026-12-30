# Đặc tả Tính năng — Chatbox AI & Xử lý Bất đồng bộ / Đa nhiệm (CAT)

> **Vai trò tài liệu:** Spec riêng cho module **Chatbox AI** và luồng **Async / Đa nhiệm** trên nền Backend CAT hiện có.
> **Trạng thái:** **Bản nháp — chờ Clarify (`NEEDS CLARIFICATION`)** trước khi lập plan & tasks.
> **Tham chiếu:** [spec.md](./spec.md), [spec-backend-hardening.md](./spec-backend-hardening.md).

---

## 1. Mục tiêu & Phạm vi

Cho phép người dùng **ra lệnh bằng ngôn ngữ tự nhiên** (tiếng Việt / tiếng Anh) ngay trong ứng dụng để tra cứu, tạo, sửa, hủy lịch hẹn và hỏi tổng hợp lịch trình — hoạt động **bất đồng bộ (streaming / background)** mà không khóa giao diện đang xem lịch.

- **Trong phạm vi Spec này:**
  - Trợ lý AI dạng drawer / chatbox nổi (tái sử dụng API & logic `appointments`, `notifications` sẵn có ở backend).
  - Tool-calling có kiểm soát: tạo lịch, sửa giờ, hủy lịch (soft-delete), tìm lịch trống, tóm tắt hôm nay/tuần này.
  - Phản hồi bất đồng bộ (streaming hoặc job trạng thái `queued` / `running` / `done` / `failed`), người dùng vẫn thao tác chuyển màn hình hoặc chỉnh lịch khác trong lúc AI đang xử lý.
  - Xác nhận người dùng trước khi thực hiện hành động thay đổi dữ liệu nhạy cảm (sửa/xóa/đặt trùng giờ).
- **Ngoài phạm vi ban đầu:**
  - Điều khiển lịch bên ngoài (Google/Outlook Calendar), chia sẻ lịch nhóm, gọi điện/SMS.

---

## 2. Yêu cầu chức năng & Tiêu chí nghiệm thu (Given / When / Then)

### AI-01 — Hỏi đáp & Tra cứu lịch bằng ngôn ngữ tự nhiên
- **Given** người dùng đã đăng nhập và mở Chatbox AI, **When** gửi câu hỏi *"Hôm nay tôi có những cuộc hẹn nào?"* hoặc *"Tuần này còn trống buổi chiều nào?"*, **Then** AI gọi tool truy vấn lịch của đúng `user_id` hiện tại (quy đổi theo `user.timezone`) và trả lời ngắn gọn, chính xác.
- **Given** người dùng hỏi lịch của người khác, **When** backend thực thi tool, **Then** tuyệt đối chỉ trả dữ liệu thuộc `req.authUser.id` (không bao giờ vượt quyền).

---

### AI-02 — Tạo / Sửa / Hủy lịch qua Chatbox (có bước xác nhận an toàn)
- **Given** người dùng nhắn *"Đặt họp team ngày mai 9h sáng 1 tiếng"*, **When** AI phân tích đủ `title`, `start_time`, `end_time`, **Then** AI trả về **thẻ xem trước (Action Preview)** kèm nút **Xác nhận / Chỉnh sửa / Hủy** trước khi gọi `POST /api/appointments` (đồng thời kiểm tra cảnh báo trùng giờ `overlaps` nếu có).
- **Given** câu lệnh mơ hồ thiếu thông tin (vd *"Hẹn nha sĩ tuần sau"* không rõ ngày/giờ), **When** AI xử lý, **Then** AI hỏi lại đúng thông tin còn thiếu chứ không tự bịa giờ.
- **Given** người dùng yêu cầu hủy lịch, **When** AI tìm thấy lịch tương ứng, **Then** luôn yêu cầu xác nhận trước khi gọi soft-delete (`status = 'cancelled'`).

---

### AI-03 — Xử lý bất đồng bộ & Đa nhiệm (Non-blocking UX)
- **Given** người dùng gửi yêu cầu phức tạp (vd *"Sắp xếp lại cả tuần sau để chừa buổi sáng học tiếng Anh"*), **When** AI đang xử lý, **Then** giao diện vẫn phản hồi mượt: người dùng có thể thu nhỏ Chatbox, chuyển giữa `/`, `/calendar`, `/settings` hoặc tự tạo lịch thủ công mà không bị chặn.
- **Given** AI hoàn tất hoặc gặp lỗi khi đang chạy nền, **When** trạng thái job đổi sang `done` / `failed`, **Then** hệ thống hiển thị thông báo ngắn (toast / badge trên nút Chatbox) và lưu kết quả vào lịch sử hội thoại.
- **Given** người dùng bấm nút **Dừng (Cancel)** khi AI đang trả lời hoặc xử lý, **When** tín hiệu hủy được gửi đi, **Then** request streaming/job dừng lại ngay và không ghi thay đổi dở dang vào DB.

---

### AI-04 — Lịch sử hội thoại & Bảo vệ chi phí API
- **Given** người dùng đóng Chatbox rồi mở lại (hoặc tải lại trang), **When** vào lại Chatbox, **Then** vẫn xem được các lượt hội thoại gần nhất của chính mình.
- **Given** endpoint AI nhận quá nhiều request liên tiếp từ 1 user/IP, **When** vượt ngưỡng Rate Limit, **Then** backend trả `429 Too Many Requests` để bảo vệ chi phí token LLM.

---

## 3. Các điểm cần làm rõ (`NEEDS CLARIFICATION`)

| Mã | Nhóm | Câu hỏi cần chốt trước khi lập `plan` |
|---|---|---|
| **A-01** | Provider & Chi phí | Dùng LLM nào cho giai đoạn đầu (**Gemini API Free Tier**, **OpenAI**, hay **Ollama local**)? |
| **A-02** | Xác nhận hành động | Mọi thao tác **tạo / sửa / xóa** đều phải bấm **Xác nhận** trên thẻ preview, hay cho phép tự tạo thẳng khi đủ thông tin và không trùng giờ (chỉ hỏi xác nhận khi sửa/xóa/trùng giờ)? |
| **A-03** | Kiểu bất đồng bộ | Ưu tiên **SSE Streaming** (phản hồi từng chữ, nhẹ, không cần Redis) hay hàng đợi job nền lưu DB (phù hợp tác vụ dài)? |
| **A-04** | Lưu lịch sử chat | Lưu lịch sử hội thoại vào **PostgreSQL** (đồng bộ nhiều thiết bị) hay chỉ giữ ở **`localStorage`** cho MVP để nhẹ DB? |
| **A-05** | Đa phương thức | Có cần nhập bằng **giọng nói (Speech-to-Text)** trong MVP của Chatbox AI không, hay chỉ chat văn bản trước? |
