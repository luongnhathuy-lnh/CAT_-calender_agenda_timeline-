# Đặc tả Sản phẩm (Product Spec) — CAT (Calendar, Agenda, Timeline) Web MVP

> **Vai trò tài liệu:** Nguồn sự thật duy nhất (**Single Source of Truth**) cho **Cái gì (What)** và **Vì sao (Why)** của Web MVP.
> **Trạng thái:** **Đã chốt (Clarified — Sẵn sàng lập `plan.md`)**
> **Quy trình thay đổi:** Khi đổi yêu cầu, cập nhật `spec.md` trước → sau đó mới cập nhật `plan.md` → `tasks.md` → `tests` → `code`.
> **Tham chiếu gốc:** [thiet-ke-he-thong-lich-hen.md](./thiet-ke-he-thong-lich-hen.md), [review.md](./review.md).

---

## 1. Mục tiêu & Phạm vi (What & Why)

### 1.1. Bài toán & Mục tiêu
Người dùng thường quên lịch hẹn trong ngày vì phải chủ động mở ứng dụng lên kiểm tra. Ứng dụng giúp người dùng quản lý lịch hẹn và **nhận nhắc nhở tự động** (tổng hợp buổi sáng + nhắc trước giờ hẹn).

### 1.2. Phạm vi Web MVP (Giai đoạn 1 — Đã chốt)
- **Trong phạm vi Web MVP:**
  - Tài khoản người dùng: Đăng ký, Đăng nhập bằng **Email + Mật khẩu**, **Quên mật khẩu** (reset password), Đăng xuất có xác nhận, quản lý hồ sơ & múi giờ.
  - Quản lý lịch hẹn đơn và **lịch lặp lại (`daily` / `weekly` / `monthly` + điều kiện kết thúc)**.
  - Cài đặt thông báo & giao diện (giờ gửi tổng hợp sáng, kênh Web Push & Email, giao diện Sáng/Tối/Thiết bị, ngôn ngữ EN/VI).
  - Thông báo tổng hợp hằng ngày (Morning Digest) & nhắc riêng lẻ trước lịch hẹn chạy tự động ở backend.
- **Ngoài phạm vi Web MVP (để Giai đoạn 2+):**
  - Google OAuth, ứng dụng Mobile, đồng bộ offline, chia sẻ lịch cho người khác, tích hợp lịch bên ngoài (Google/Outlook Calendar), trợ lý AI.
  - Nội dung/mẫu chi tiết của luồng Email (giai đoạn MVP chỉ đưa kênh Email vào kiến trúc backend & worker; chi tiết template/luồng mail sẽ review sau).

---

## 2. Yêu cầu chức năng & Tiêu chí nghiệm thu (Given / When / Then)

### FR-01 — Tài khoản, Quên mật khẩu & Phiên đăng nhập
Người dùng có thể đăng ký, đăng nhập (Email + Mật khẩu), khôi phục mật khẩu và đăng xuất an toàn.

- **Given** người dùng chưa có tài khoản, **When** họ gửi email, mật khẩu và tên hợp lệ, **Then** hệ thống tạo tài khoản mới (gắn múi giờ mặc định từ trình duyệt) và cho phép đăng nhập.
- **Given** người dùng đăng ký với email đã tồn tại, **When** gửi biểu mẫu, **Then** hệ thống từ chối và báo lỗi email đã được sử dụng.
- **Given** người dùng có tài khoản hợp lệ, **When** họ nhập đúng Email + Mật khẩu, **Then** hệ thống cấp phiên truy cập (access/refresh token) vào các màn hình được bảo vệ.
- **Given** người dùng quên mật khẩu, **When** họ nhập email đã đăng ký và thực hiện quy trình đặt lại mật khẩu, **Then** hệ thống cho phép thiết lập mật khẩu mới và đăng nhập lại bằng mật khẩu mới.
- **Given** người dùng đang đăng nhập và bấm nút Đăng xuất, **When** hộp thoại xác nhận hiện ra và người dùng chọn xác nhận, **Then** phiên đăng nhập bị xóa và điều hướng về màn hình đăng nhập.
- **Given** người dùng bấm Đăng xuất nhưng chọn Hủy ở hộp thoại xác nhận, **When** hộp thoại đóng lại, **Then** phiên đăng nhập vẫn được giữ nguyên.

---

### FR-02 — Tạo, xem lịch hẹn & Lịch lặp lại
Người dùng có thể tạo lịch hẹn đơn hoặc lịch lặp lại, và xem lịch theo ngày / tuần / tháng.

- **Quy tắc dữ liệu:**
  - **Bắt buộc:** `title`, `start_time`, `end_time` (với `end_time > start_time`).
  - **Tùy chọn:** `location`, `description`, `category`, cấu hình lặp lại (`recurrence`), danh sách nhắc nhở (`reminders`).
  - **Trùng giờ (Overlap):** Cho phép đặt trùng giờ nhưng hiển thị cảnh báo nhẹ cho người dùng biết.
  - **Thời gian quá khứ:** Cho phép tạo lịch có thời gian trong quá khứ (phục vụ ghi nhận lịch đã diễn ra).
  - **Lịch lặp lại:** Hỗ trợ tần suất `daily` / `weekly` / `monthly`, bước nhảy (`interval >= 1`), và điều kiện kết thúc (`after_count`, `on_date`, hoặc `never` với giới hạn sinh trước hợp lý).
- **Given** người dùng đã đăng nhập và nhập đủ `title`, `start_time`, `end_time` (`end_time > start_time`), **When** họ lưu lịch hẹn, **Then** lịch (hoặc chuỗi lịch lặp lại) được lưu gắn với tài khoản của họ và hiển thị trên Dashboard / Calendar.
- **Given** lịch mới tạo trùng khung giờ với một lịch đang hoạt động khác, **When** người dùng tạo/chỉnh sửa lịch, **Then** hệ thống hiển thị cảnh báo trùng giờ nhưng vẫn cho phép lưu.
- **Given** người dùng mở màn hình lịch trong một khoảng thời gian, **When** hệ thống tải dữ liệu, **Then** chỉ các lịch thuộc tài khoản đó (chưa bị hủy/xóa mềm hoặc được lọc phù hợp) trong khoảng thời gian yêu cầu được hiển thị.

---

### FR-03 — Sửa và xóa mềm lịch hẹn
Người dùng có thể cập nhật thông tin hoặc hủy/xóa mềm lịch hẹn thuộc về mình.

- **Given** lịch hẹn thuộc quyền sở hữu của người dùng, **When** họ cập nhật hợp lệ và lưu, **Then** dữ liệu mới được lưu lại và các nhắc nhở liên quan được đồng bộ theo thời gian mới.
- **Given** người dùng bấm xóa một lịch hẹn, **When** hộp thoại xác nhận hiện ra và người dùng xác nhận xóa, **Then** hệ thống cập nhật trạng thái lịch sang `cancelled` (soft-delete), ẩn khỏi lịch hoạt động và hủy các nhắc nhở chưa gửi của lịch đó.
- **Given** người dùng bấm xóa nhưng chọn Hủy ở hộp thoại xác nhận, **When** hộp thoại đóng lại, **Then** lịch hẹn vẫn giữ nguyên trạng thái hoạt động.
- **Given** người dùng cố truy cập/sửa/xóa lịch hẹn của tài khoản khác, **When** gửi yêu cầu lên hệ thống, **Then** hệ thống từ chối truy cập (403/404).

---

### FR-04 — Thông báo tổng hợp hằng ngày (Morning Digest)
Hệ thống tự động tổng hợp các lịch hẹn trong ngày theo cấu hình của người dùng; **không** có nút "tự gửi thông báo cho bản thân" trên màn hình Tổng quan.

- **Mặc định khi tạo tài khoản:** Morning Digest **bật**, giờ gửi mặc định **`07:00`** theo `user.timezone`.
- **Ngày không có lịch:** Bỏ qua, không gửi thông báo trống.
- **Given** người dùng bật Morning Digest và trong ngày địa phương có ít nhất 1 lịch hẹn đang hoạt động (`scheduled`), **When** đến giờ gửi theo `user.timezone`, **Then** backend tự động tạo và gửi bản tổng hợp qua các kênh đã bật (Web Push / Email).
- **Given** người dùng bật Morning Digest nhưng ngày đó không có lịch hẹn nào, **When** đến giờ gửi, **Then** hệ thống bỏ qua không gửi.
- **Given** người dùng tắt Morning Digest, **When** đến giờ gửi, **Then** hệ thống không gửi bản tổng hợp.

---

### FR-05 — Nhắc nhở riêng lẻ trước lịch hẹn
Người dùng có thể chọn nhiều mốc nhắc cố định trước giờ hẹn; hệ thống tự động gửi nhắc đúng thời điểm.

- **Mốc nhắc cố định:** `15 phút`, `1 giờ`, `1 ngày` trước `start_time` (cho phép chọn nhiều mốc cùng lúc).
- **Múi giờ:** Tính theo `user.timezone` trong hồ sơ người dùng.
- **Mốc đã qua:** Nếu thời điểm nhắc tính ra đã nhỏ hơn hoặc bằng thời điểm hiện tại khi tạo/sửa lịch, hệ thống bỏ qua mốc đó (không gửi bù/không báo lỗi).
- **Given** lịch hẹn `scheduled` có cấu hình các mốc nhắc hợp lệ trong tương lai, **When** đến thời điểm nhắc, **Then** backend gửi nhắc qua kênh đã cấu hình và đánh dấu đã gửi.
- **Given** lịch hẹn bị sửa giờ hoặc bị hủy (`cancelled`) trước thời điểm nhắc, **When** worker xử lý hàng đợi nhắc nhở, **Then** các nhắc nhở theo lịch cũ / lịch đã hủy bị hủy bỏ hoặc lên lịch lại, không được gửi nhầm thông tin cũ.

---

### FR-06 — Cài đặt thông báo, múi giờ, giao diện & ngôn ngữ
Người dùng quản lý cấu hình cá nhân tại trang **Cài đặt** (`/settings`) và **Hồ sơ** (`/profile`).

- **Given** người dùng thay đổi cấu hình Morning Digest (bật/tắt, giờ gửi, kênh Web Push / Email) hoặc múi giờ và lưu, **When** dữ liệu được cập nhật thành công, **Then** các lần tính lịch và gửi thông báo tiếp theo áp dụng cấu hình mới.
- **Given** người dùng chọn chế độ giao diện (**Sáng / Tối / Theo thiết bị**) trong trang Cài đặt, **When** lựa chọn thay đổi, **Then** toàn bộ giao diện ứng dụng (nền, thẻ, chữ, viền, thanh điều hướng) phải chuyển đúng theo chế độ đã chọn và được lưu lại qua các lần tải lại trang.
- **Given** người dùng đổi ngôn ngữ (`VI` / `EN`) tại nút chuyển ngôn ngữ duy nhất trong menu tài khoản, **When** chuyển đổi ngôn ngữ, **Then** toàn bộ nhãn giao diện cập nhật tức thì (không lặp lại nút đổi ngôn ngữ ở header hay trang Settings).

---

### FR-07 — Bố cục điều hướng & Trải nghiệm mở app (Today-First)
Bố cục giao diện ưu tiên việc người dùng mở app lên thấy ngay lịch cần chú ý, đồng thời giữ thanh điều hướng gọn và hợp lý.

- **Given** người dùng mở ứng dụng sau khi đăng nhập, **When** màn hình mặc định (`/`) hiển thị, **Then** người dùng thấy ngay **Cuộc hẹn tiếp theo** và **Lịch trình hôm nay** mà không bị che khuất bởi các nút thao tác thừa.
- **Given** người dùng nhìn vào thanh điều hướng bên trái (Sidebar), **When** quan sát khu vực đầu, giữa và cuối thanh điều hướng, **Then**:
  - Góc trên hiển thị rõ tên app, giờ hiện tại và sắc thái/icon 3D theo buổi trong ngày (Sáng / Chiều / Tối / Đêm).
  - Phần giữa chỉ giữ các màn điều hướng cốt lõi (`Lịch hôm nay`, `Lịch biểu`) — không lặp lại `Cài đặt` hay `Hồ sơ`.
  - Phần dưới cùng là nút tài khoản / Cài đặt dạng menu phụ (kiểu Claude UI): bấm vào mới mở bảng chứa `Cài đặt`, `Hồ sơ & Múi giờ`, `Ngôn ngữ`, và nút `Đăng xuất` đặt kín đáo ở cuối.

---

## 3. Yêu cầu phi chức năng (Non-Functional)

- **Phân quyền dữ liệu:** Mọi truy vấn/thao tác lịch hẹn và cài đặt phải cô lập theo `user_id` của phiên đang đăng nhập.
- **Nhất quán thời gian:** Backend lưu thời gian chuẩn UTC (ISO-8601) và quy đổi theo `user.timezone` (IANA) khi tính Morning Digest và nhắc nhở.
- **Chống gửi trùng:** Worker gửi nhắc nhở phải có cơ chế idempotency / trạng thái đã gửi (`pending` / `sent` / `cancelled`) để không gửi lặp khi retry.
- **Bảo mật:** Mật khẩu hash an toàn, token xác thực có cơ chế hết hạn/refresh, validate đầu vào ở cả client và server.
