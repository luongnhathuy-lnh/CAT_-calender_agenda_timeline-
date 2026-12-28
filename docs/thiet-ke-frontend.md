# Tài liệu Thiết kế Frontend — CAT (Calendar, Agenda, Timeline)

> **Tham chiếu / Reference:** [thiet-ke-he-thong-lich-hen.md](./thiet-ke-he-thong-lich-hen.md)  
> **Phạm vi / Scope:** Web App (Giai đoạn 1 — React + TypeScript + TailwindCSS) với hỗ trợ song ngữ **English / Tiếng Việt**.

---

## 1. Tầm nhìn Giao diện & Hệ thống Thiết kế (Design System & UX Vision)

### 1.1. Định hướng thẩm mỹ (Aesthetic Direction)
Ứng dụng tập trung giải quyết bài toán **quên lịch hẹn** bằng trải nghiệm *"Today-First & Morning-Brief"* — ngay khi mở app, người dùng thấy **Cuộc hẹn tiếp theo (Next Appointment)** và **Lịch trình hôm nay (Today's Agenda)** trước tiên, không bị che khuất bởi các thẻ thống kê phụ.

- **Bảng màu & Sắc thái thời gian (Color Palette & Time-of-Day Header):**
  - **Góc trên thanh điều hướng (`TimeOfDay3DIcon`):** Hiển thị icon 3D nhiều lớp phân biệt rõ **Buổi sáng / Buổi chiều / Buổi tối / Ban đêm**, kèm giờ thực (`HH:mm`) và tên ứng dụng.
  - **Primary Accent:** Indigo (`#4F46E5`) — hành động chính, sự kiện đang chọn, liên kết điều hướng.
  - **Morning Digest Accent:** Amber/Sunrise (`#D97706` / `#FFFBEB`) — thẻ trạng thái tự động của **Tóm tắt buổi sáng**.
  - **Category Colors:** `meeting` (Indigo), `work` (Sky), `personal` (Emerald), `health` (Rose), `other` (Violet).
- **Typography:**
  - `Inter` & `Be Vietnam Pro` (tối ưu dấu tiếng Việt) cho văn bản giao diện.
  - `JetBrains Mono` (`tabular-nums`) cho khung giờ (`07:00`, `09:30 – 11:00`) giúp cột thời gian thẳng hàng tuyệt đối.

### 1.2. Bố cục Thanh điều hướng (Claude-style Sidebar & Account Popover)
- **Điều hướng chính (Primary Nav):** Chỉ giữ các tác vụ lịch hẹn cốt lõi để tránh rối mắt:
  - `+ Tạo lịch hẹn` (CTA chính)
  - `Lịch hôm nay` (`/`)
  - `Lịch biểu` (`/calendar`)
- **Menu Tài khoản & Cài đặt ở cuối Sidebar (Claude-style Popover):**
  - Không đặt nút Đăng xuất lộ liễu trực tiếp trên thanh điều hướng.
  - Nhấp vào thẻ tài khoản / Cài đặt ở cuối sidebar sẽ mở **bảng phụ nổi lên trên** chứa: `Cài đặt` (`/settings`), `Hồ sơ & Múi giờ` (`/profile`), chuyển nhanh `Ngôn ngữ (EN/VI)` và nút `Đăng xuất` được đặt kín đáo ở dưới cùng.
  - Khi bấm **Đăng xuất**, hệ thống luôn mở **hộp thoại xác nhận** trước khi xóa phiên đăng nhập.

### 1.3. Hỗ trợ Đa ngôn ngữ (Bilingual i18n — EN / VI)
- Chuyển đổi tức thì giữa **Tiếng Việt (`vi`)** và **English (`en`)** trong trang **Cài đặt (`/settings`)**, trong menu tài khoản, trên TopBar hoặc màn hình đăng nhập.

---

## 2. Kiến trúc Frontend & Cấu trúc Thư mục

```text
public/
└── sw.js                        # Service Worker xử lý Web Push Notification
src/
├── components/
│   ├── appointment-form/
│   │   └── AppointmentFormModal.tsx  # Form React Hook Form + Zod + Lặp lại (Recurrence) + Reminders
│   ├── calendar/
│   │   ├── CalendarGrid.tsx          # Day / Week / Month view + Drag & Drop đổi giờ
│   │   └── CategoryBadge.tsx         # Nhãn màu danh mục & trạng thái
│   ├── layout/
│   │   ├── AppShell.tsx              # Header 3D theo buổi, Primary Nav, Claude-style Account Popover, Logout Confirm
│   │   └── AuthLayout.tsx            # Layout 2 cột cho Login / Register
│   ├── notification-bell/
│   │   └── NotificationBell.tsx      # Chuông thông báo lịch sử nhắc nhở & morning digest
│   └── ui/
│       ├── TimeOfDay3DIcon.tsx       # Bộ icon SVG 3D cho Sáng / Chiều / Tối / Đêm
│       └── ToastContainer.tsx        # Hệ thống toast phản hồi thao tác API
├── hooks/
│   ├── useAppointments.ts            # TanStack Query hooks (list, detail, create, update, delete)
│   ├── useNotificationSettings.ts    # Query & mutation cài đặt nhắc sáng + device push
│   └── useTranslation.ts             # Hook lấy chuỗi dịch EN/VI theo uiStore
├── i18n/
│   └── translations.ts               # Từ điển song ngữ đầy đủ cho mọi màn hình & validation
├── pages/
│   ├── Login.tsx                     # Đăng nhập (email/mật khẩu, OAuth UI, Demo user)
│   ├── Register.tsx                  # Đăng ký + chọn múi giờ mặc định
│   ├── Dashboard.tsx                 # Today-first: Cuộc hẹn tiếp theo + Lịch trình hôm nay + Trạng thái Morning Brief tự động
│   ├── CalendarView.tsx              # Lịch Ngày/Tuần/Tháng + lọc danh mục + kéo-thả
│   ├── AppointmentDetail.tsx         # Chi tiết lịch hẹn, quy tắc lặp lại, danh sách reminders, thao tác nhanh
│   ├── Settings.tsx                  # Cài đặt nhắc sáng, kênh nhận, Web Push, Ngôn ngữ (EN/VI) & xem trước mẫu
│   └── Profile.tsx                   # Hồ sơ cá nhân, múi giờ (timezone), thiết bị đã đăng ký
├── services/
│   ├── apiClient.ts                  # Axios instance + JWT Bearer & auto refresh token queue
│   ├── mockBackend.ts                # Adapter mô phỏng REST API + sinh chuỗi lặp lại + localStorage
│   ├── authService.ts
│   ├── appointmentService.ts
│   └── notificationService.ts
├── store/
│   ├── authStore.ts
│   ├── uiStore.ts
│   └── notificationStore.ts
├── types/
│   └── index.ts                      # User, Appointment, RecurrenceRule, Reminder, NotificationSettings
└── utils/
    ├── dateUtils.ts                  # Format ngày giờ song ngữ, getDayPeriod, formatRecurrenceSummary
    └── digestFormatter.ts            # Tạo nội dung thông báo tổng hợp sáng (EN/VI)
```

---

## 3. Ánh xạ Màn hình & Luồng Tương tác

| Route | Component | Quyền truy cập | Mục đích & Bố cục |
|---|---|---|---|
| `/login` | `Login.tsx` | Public | Đăng nhập email/mật khẩu, Google OAuth, Demo Sign-in |
| `/register` | `Register.tsx` | Public | Tạo tài khoản, tự động nhận diện `timezone` trình duyệt |
| `/` | `Dashboard.tsx` | Protected | Màn hình ưu tiên lịch trình: **Cuộc hẹn tiếp theo** + **Lịch trình hôm nay** ở cột chính; **Sắp tới trong tuần**, **Trạng thái Morning Brief tự động** (không có nút tự gửi thừa thãi) và thống kê gọn ở cột phụ |
| `/calendar` | `CalendarView.tsx` | Protected | Lịch **Ngày / Tuần / Tháng**, lọc danh mục, **kéo-thả** đổi ngày/giờ, bấm ô trống để tạo nhanh |
| `/appointments/:id` | `AppointmentDetail.tsx` | Protected | Chi tiết cuộc hẹn, quy tắc lặp lại (`daily/weekly/monthly`), danh sách **Reminders** (`15m`, `1h`, `1d`), hoàn thành/hủy/xóa |
| `/settings` | `Settings.tsx` | Protected | **Cài đặt** giờ gửi Morning Summary tự động, kênh (`Push`/`Email`), **Ngôn ngữ (EN/VI)** và xem trước mẫu Push/Email do backend gửi |
| `/profile` | `Profile.tsx` | Protected | Cập nhật tên, cấu hình **Timezone IANA**, quản lý Web Push device |

---

## 4. Tính năng Lịch lặp lại (Recurrence Rule)
Trong `AppointmentFormModal.tsx`, người dùng có thể thiết lập lặp lại khi tạo/sửa lịch hẹn:
- **Tần suất (`frequency`):** Không lặp lại (`none`), Hằng ngày (`daily`), Hằng tuần (`weekly`), Hằng tháng (`monthly`) với bước nhảy (`interval`: mỗi `N` ngày/tuần/tháng).
- **Điều kiện kết thúc (`end_type`):**
  - Sau `N` lần lặp (`after_count`)
  - Vào ngày cụ thể (`on_date`)
  - Không giới hạn (`never`, tự động sinh trước tối đa 90 ngày ở chế độ demo local).
