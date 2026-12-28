# Đặc tả Sản phẩm và Thiết kế Hệ thống — Ứng dụng Lịch hẹn & Nhắc nhở

> Phiên bản: Web (giai đoạn 1) → Mobile (giai đoạn 2)
> Mục tiêu: Giúp người dùng quản lý lịch hẹn và nhận thông báo tổng hợp mỗi sáng.
> Trạng thái: **Bản nháp — chưa duyệt**
> Vai trò tài liệu: Đặc tả yêu cầu sản phẩm và bản phác thảo thiết kế hệ thống. Các quyết định có nhãn `NEEDS CLARIFICATION` chưa được xem là yêu cầu đã chốt.

---

## Đặc tả sản phẩm — bản nháp

### Mục tiêu và phạm vi

Ứng dụng giúp người dùng quản lý lịch hẹn và chủ động nhận nhắc nhở, để không phải tự mở ứng dụng liên tục nhằm kiểm tra lịch.

- **Phạm vi đang đề xuất cho Web MVP:** tài khoản người dùng, quản lý lịch hẹn, cấu hình thông báo, thông báo tổng hợp hằng ngày và nhắc riêng lẻ.
- **Ngoài phạm vi Web MVP theo lộ trình hiện tại:** ứng dụng mobile, đồng bộ offline, chia sẻ lịch, tích hợp lịch bên ngoài và trợ lý AI.
- **Chưa thống nhất:** tính năng lịch lặp lại được tài liệu frontend mô tả chi tiết nhưng lộ trình hệ thống hiện xếp ở giai đoạn 2. Cần xác nhận trước khi đưa vào MVP.

### Yêu cầu chức năng và tiêu chí nghiệm thu

Các yêu cầu dưới đây được rút ra từ nội dung hiện có. Những chi tiết chưa có căn cứ được nêu riêng ở phần cần làm rõ, không tự coi là mặc định.

#### FR-01 — Tài khoản

Người dùng có thể đăng ký và đăng nhập để truy cập dữ liệu lịch hẹn của mình.

- **Given** người dùng chưa có tài khoản, **When** họ gửi thông tin đăng ký hợp lệ, **Then** hệ thống tạo tài khoản và cho phép đăng nhập.
- **Given** người dùng có tài khoản hợp lệ, **When** họ đăng nhập với thông tin xác thực đúng, **Then** hệ thống cấp quyền truy cập các chức năng được bảo vệ.
- **NEEDS CLARIFICATION:** đăng nhập Google có thuộc MVP không; quy tắc xác minh email, khôi phục mật khẩu và xử lý tài khoản trùng email.

#### FR-02 — Tạo và xem lịch hẹn

Người dùng có thể tạo lịch hẹn với tiêu đề, thời gian bắt đầu/kết thúc và các thông tin tùy chọn như mô tả, địa điểm, danh mục và nhắc nhở.

- **Given** người dùng đã đăng nhập và nhập dữ liệu hợp lệ, **When** họ lưu lịch hẹn, **Then** lịch được lưu gắn với tài khoản của họ và xuất hiện trong danh sách lịch.
- **Given** người dùng yêu cầu xem lịch trong một khoảng thời gian, **When** hệ thống trả kết quả, **Then** chỉ các lịch thuộc tài khoản đó và phù hợp khoảng thời gian được hiển thị.
- **NEEDS CLARIFICATION:** trường bắt buộc, quy tắc thời lượng, lịch trùng giờ, trạng thái lịch hẹn và cách xử lý thời gian đã qua.

#### FR-03 — Sửa và xóa lịch hẹn

Người dùng có thể cập nhật hoặc xóa lịch hẹn của mình.

- **Given** lịch hẹn thuộc người dùng, **When** họ lưu thay đổi hợp lệ, **Then** các thông tin đã cập nhật được phản ánh trong lịch và các nhắc nhở liên quan được đồng bộ.
- **Given** người dùng xóa một lịch hẹn, **When** thao tác được xác nhận bởi hệ thống, **Then** lịch không còn được hiển thị như lịch đang hoạt động và các nhắc nhở chưa gửi của lịch đó không được gửi.
- **NEEDS CLARIFICATION:** xóa mềm hay xóa vĩnh viễn; có cần hộp thoại xác nhận; quyền và phản hồi khi truy cập lịch của tài khoản khác.

#### FR-04 — Thông báo tổng hợp hằng ngày

Hệ thống tự động lập và gửi bản tổng hợp các lịch trong ngày theo cấu hình của người dùng; việc gửi không phụ thuộc vào việc người dùng đang mở ứng dụng.

- **Given** người dùng bật tính năng và có cấu hình giờ gửi, **When** đến giờ đó theo múi giờ của người dùng, **Then** hệ thống xử lý bản tổng hợp cho ngày địa phương tương ứng qua các kênh đã bật.
- **Given** người dùng tắt tính năng, **When** đến giờ gửi, **Then** hệ thống không gửi bản tổng hợp.
- **NEEDS CLARIFICATION:** mặc định bật/tắt; giờ mặc định; gửi thế nào khi không có lịch; cách xử lý đổi múi giờ, giờ mùa hè và lỗi gửi; kênh nào nằm trong MVP.

#### FR-05 — Nhắc nhở riêng lẻ

Người dùng có thể cấu hình nhắc nhở trước một lịch hẹn; hệ thống gửi nhắc tự động vào thời điểm đã định.

- **Given** lịch hẹn có nhắc nhở đang bật, **When** đến thời điểm nhắc và lịch vẫn còn hiệu lực, **Then** hệ thống gửi nhắc qua kênh đã cấu hình.
- **Given** lịch hẹn bị sửa hoặc xóa trước thời điểm nhắc, **When** worker xử lý công việc nhắc, **Then** hệ thống không gửi nội dung dựa trên lịch cũ hoặc lịch đã xóa.
- **NEEDS CLARIFICATION:** các mốc nhắc được hỗ trợ (15 phút, 1 giờ, 1 ngày hiện mới là ví dụ), có cho chọn nhiều mốc không, kênh gửi, và cách xử lý lịch được tạo/sửa sau thời điểm nhắc.

#### FR-06 — Cài đặt thông báo và múi giờ

Người dùng có thể quản lý giờ gửi bản tổng hợp, bật/tắt tính năng và chọn kênh nhận; lịch được xử lý theo múi giờ của người dùng.

- **Given** người dùng cập nhật cài đặt hợp lệ, **When** thay đổi được lưu, **Then** các lần gửi tiếp theo sử dụng cấu hình mới.
- **NEEDS CLARIFICATION:** danh sách múi giờ được hỗ trợ, hành vi khi đổi múi giờ và trạng thái quyền thông báo của trình duyệt.

### Yêu cầu phi chức năng đang đề xuất

- Dữ liệu lịch hẹn phải được phân quyền theo người dùng; không được trả dữ liệu của tài khoản khác.
- Lịch và thời điểm gửi phải được diễn giải nhất quán theo múi giờ người dùng.
- Tác vụ gửi thông báo chạy nền, có ghi nhận kết quả và cơ chế tránh gửi trùng khi thử lại.
- Thông tin xác thực và dữ liệu đầu vào phải được xử lý an toàn.
- **NEEDS CLARIFICATION:** mục tiêu khả dụng, thời gian phản hồi, lưu giữ/xóa dữ liệu, yêu cầu khôi phục tài khoản và chính sách bảo mật cụ thể.

### Các quyết định cần làm rõ trước khi chốt spec

1. **Phạm vi MVP:** lịch lặp lại ở giai đoạn 1 hay giai đoạn 2; đăng nhập Google có nằm trong MVP không.
2. **Quy tắc lịch hẹn:** trường bắt buộc, thời gian kết thúc, lịch trùng nhau, trạng thái, xóa mềm/vĩnh viễn.
3. **Lịch lặp lại:** ngày trong tuần/tháng, trường hợp tháng thiếu ngày tương ứng, sửa/xóa một lần hay cả chuỗi, và điều kiện kết thúc.
4. **Thông báo:** giá trị mặc định, kênh MVP, không có lịch thì có gửi không, hành vi khi không cấp quyền push hoặc gửi thất bại.
5. **Thời gian:** múi giờ mặc định, đổi múi giờ, giờ mùa hè và quy tắc xác định “hôm nay”.
6. **Tài khoản và bảo mật:** xác minh email, khôi phục mật khẩu, thời hạn phiên và xử lý thiết bị đăng nhập.

Khi chốt mỗi quyết định, cập nhật yêu cầu tại đây trước khi cập nhật thiết kế kỹ thuật, task và kiểm thử. Không thay các nhãn `NEEDS CLARIFICATION` bằng giả định nếu chưa có xác nhận.

## Thiết kế kỹ thuật — đề xuất, chưa chốt

Các phần tiếp theo mô tả hướng triển khai sơ bộ, không phải yêu cầu sản phẩm hay quyết định công nghệ cuối cùng. Cần thống nhất lựa chọn kỹ thuật và hợp đồng API trong kế hoạch triển khai sau khi các yêu cầu liên quan được làm rõ.

## 1. Tổng quan hệ thống

### 1.1. Bài toán
Người dùng thường quên các cuộc hẹn trong ngày vì phải tự mở app để kiểm tra. Hệ thống cần:
- Cho phép tạo/sửa/xóa lịch hẹn.
- Tự động gửi **thông báo tổng hợp mỗi sáng** (ví dụ 7:00 AM) liệt kê các cuộc hẹn trong ngày.
- Gửi **nhắc nhở riêng lẻ** trước mỗi cuộc hẹn (tùy chọn 15 phút / 1 giờ / 1 ngày trước).
- Đồng bộ dữ liệu giữa Web và Mobile trong tương lai.

### 1.2. Kiến trúc tổng thể

```mermaid
flowchart LR
    subgraph Client
        A[Web App - React]
        B[Mobile App - Flutter / React Native]
    end

    subgraph Backend
        C[API Gateway / REST API]
        D[Auth Service]
        E[Appointment Service]
        F[Notification Service]
        G[Scheduler / Cron Job]
    end

    subgraph Infra
        H[(Database - PostgreSQL)]
        I[(Redis - Queue/Cache)]
        J[Push Notification - FCM/Web Push]
        K[Email Service - SMTP/SendGrid]
    end

    A --> C
    B --> C
    C --> D
    C --> E
    E --> H
    D --> H
    G --> F
    F --> I
    F --> J
    F --> K
    E --> I
```

### 1.3. Nguyên tắc thiết kế
- **Tách biệt Frontend/Backend** qua REST API (có thể nâng cấp GraphQL sau).
- **Stateless API**, xác thực bằng JWT (access token + refresh token).
- **Scheduler độc lập** xử lý việc quét lịch hẹn và gửi thông báo, không chặn luồng chính của API.
- **Thiết kế để mở rộng sang Mobile** ngay từ đầu (API dùng chung, không gắn chặt với giao diện web).

---

## 2. FRONTEND (Web)

### 2.1. Công nghệ đề xuất
| Thành phần | Công nghệ |
|---|---|
| Framework | React (Vite) hoặc Next.js |
| Ngôn ngữ | TypeScript |
| State management | Zustand hoặc Redux Toolkit |
| Styling | TailwindCSS |
| Lịch/Calendar UI | FullCalendar.js hoặc react-big-calendar |
| Gọi API | Axios / React Query (TanStack Query) |
| Form & validate | React Hook Form + Zod |
| Thông báo trình duyệt | Web Push API (Service Worker) |

### 2.2. Cấu trúc thư mục đề xuất
```
src/
├── assets/
├── components/
│   ├── calendar/
│   ├── appointment-form/
│   ├── notification-bell/
│   └── layout/
├── pages/
│   ├── Login.tsx
│   ├── Register.tsx
│   ├── Dashboard.tsx
│   ├── CalendarView.tsx
│   ├── AppointmentDetail.tsx
│   └── Settings.tsx
├── hooks/
├── services/        # gọi API
├── store/           # state management
├── types/
└── utils/
```

### 2.3. Danh sách màn hình chính
1. **Đăng nhập / Đăng ký** — email + mật khẩu, hoặc OAuth (Google).
2. **Dashboard** — tổng quan lịch hẹn hôm nay, tuần này.
3. **Calendar View** — xem theo ngày/tuần/tháng, kéo-thả để đổi giờ.
4. **Form tạo/sửa lịch hẹn** — tiêu đề, thời gian, địa điểm, ghi chú, danh mục, thời gian nhắc nhở.
5. **Trang cài đặt thông báo** — bật/tắt nhắc sáng, giờ nhắc, kênh nhận (push/email).
6. **Trang hồ sơ cá nhân**.

### 2.4. Luồng tương tác người dùng (UI flow)
```mermaid
flowchart TD
    Start([Mở app]) --> Login{Đã đăng nhập?}
    Login -- Chưa --> LoginPage[Trang đăng nhập]
    LoginPage --> Dashboard
    Login -- Rồi --> Dashboard[Dashboard]
    Dashboard --> ViewCalendar[Xem lịch]
    Dashboard --> CreateAppt[Tạo lịch hẹn mới]
    CreateAppt --> FillForm[Điền form: tên, giờ, nhắc nhở]
    FillForm --> SaveAppt[Lưu - gọi API POST /appointments]
    SaveAppt --> Dashboard
    ViewCalendar --> EditAppt[Sửa/Xóa lịch hẹn]
    EditAppt --> Dashboard
```

---

## 3. BACKEND

### 3.1. Công nghệ đề xuất
| Thành phần | Công nghệ |
|---|---|
| Ngôn ngữ/Framework | Node.js (NestJS) hoặc Python (FastAPI) |
| Database | PostgreSQL |
| ORM | Prisma (Node) / SQLAlchemy (Python) |
| Queue / Job xử lý nền | BullMQ (Redis) hoặc Celery |
| Scheduler | node-cron / Celery Beat |
| Auth | JWT + bcrypt |
| Push notification | Firebase Cloud Messaging (FCM) + Web Push |
| Email | SendGrid / SMTP |
| Deploy | Docker + Nginx, hoặc nền tảng như Railway/Render ở giai đoạn đầu |

### 3.2. Kiến trúc module Backend
```
src/
├── modules/
│   ├── auth/            # đăng ký, đăng nhập, refresh token
│   ├── users/
│   ├── appointments/    # CRUD lịch hẹn
│   ├── notifications/   # tạo & gửi thông báo
│   └── scheduler/       # cron job quét lịch hẹn
├── common/
│   ├── guards/          # JWT guard, role guard
│   ├── interceptors/
│   └── filters/
├── config/
└── main.ts
```

### 3.3. Thiết kế Database (ERD rút gọn)

```mermaid
erDiagram
    USERS ||--o{ APPOINTMENTS : "tạo"
    USERS ||--o{ NOTIFICATION_SETTINGS : "có"
    APPOINTMENTS ||--o{ REMINDERS : "có nhiều"

    USERS {
        uuid id PK
        string email
        string password_hash
        string full_name
        string timezone
        datetime created_at
    }

    APPOINTMENTS {
        uuid id PK
        uuid user_id FK
        string title
        string description
        string location
        datetime start_time
        datetime end_time
        string category
        string status
    }

    REMINDERS {
        uuid id PK
        uuid appointment_id FK
        datetime remind_at
        string channel
        string status
    }

    NOTIFICATION_SETTINGS {
        uuid id PK
        uuid user_id FK
        time morning_summary_time
        boolean morning_summary_enabled
        boolean push_enabled
        boolean email_enabled
    }
```

### 3.4. Danh sách API chính (REST)

| Method | Endpoint | Mô tả |
|---|---|---|
| POST | `/auth/register` | Đăng ký tài khoản |
| POST | `/auth/login` | Đăng nhập, trả access + refresh token |
| POST | `/auth/refresh` | Làm mới access token |
| GET | `/appointments` | Lấy danh sách lịch hẹn (filter theo ngày/tuần/tháng) |
| POST | `/appointments` | Tạo lịch hẹn mới |
| PUT | `/appointments/:id` | Cập nhật lịch hẹn |
| DELETE | `/appointments/:id` | Xóa lịch hẹn |
| GET | `/notifications/settings` | Lấy cấu hình thông báo của user |
| PUT | `/notifications/settings` | Cập nhật giờ nhắc sáng, kênh nhận |
| POST | `/devices/register` | Đăng ký device token (push notification) |

### 3.5. Luồng xử lý nhắc nhở buổi sáng (phần quan trọng nhất)

```mermaid
sequenceDiagram
    participant Cron as Scheduler (Cron Job)
    participant DB as Database
    participant Queue as Job Queue (Redis)
    participant Worker as Notification Worker
    participant Push as FCM / Web Push
    participant Email as Email Service

    Cron->>DB: Mỗi phút, quét user có morning_summary_time = giờ hiện tại
    DB-->>Cron: Danh sách user cần gửi
    Cron->>DB: Lấy appointments của user trong ngày hôm nay
    DB-->>Cron: Danh sách lịch hẹn
    Cron->>Queue: Đẩy job "gửi tổng hợp sáng" cho từng user
    Queue->>Worker: Worker lấy job để xử lý
    Worker->>Push: Gửi push notification (nếu bật)
    Worker->>Email: Gửi email tổng hợp (nếu bật)
    Worker->>DB: Ghi log trạng thái gửi (success/failed)
```

**Giải thích logic:**
1. Một **cron job** chạy định kỳ (mỗi phút) kiểm tra bảng `notification_settings`, tìm user có `morning_summary_time` trùng với giờ hiện tại và `morning_summary_enabled = true`.
2. Với mỗi user, hệ thống truy vấn các `appointments` có `start_time` trong ngày hôm nay.
3. Dữ liệu được đẩy vào **hàng đợi (queue)** thay vì gửi trực tiếp — để tránh nghẽn khi có nhiều user cùng giờ.
4. **Worker** xử lý từng job: tạo nội dung thông báo (ví dụ: "Hôm nay bạn có 3 cuộc hẹn: 9h gặp khách hàng A, 14h họp nhóm B..."), gửi qua kênh phù hợp (push/email).
5. Ghi log kết quả để phục vụ debug và thống kê tỷ lệ gửi thành công.

### 3.6. Luồng nhắc nhở riêng lẻ (trước mỗi cuộc hẹn)
```mermaid
sequenceDiagram
    participant User
    participant API
    participant DB
    participant Cron
    participant Worker

    User->>API: Tạo lịch hẹn, chọn "nhắc trước 1 giờ"
    API->>DB: Lưu appointment + tạo record trong bảng reminders
    Cron->>DB: Quét reminders có remind_at <= now và status = pending
    DB-->>Cron: Danh sách reminder cần gửi
    Cron->>Worker: Đẩy job gửi nhắc nhở
    Worker->>User: Gửi push/email nhắc nhở cuộc hẹn sắp tới
    Worker->>DB: Cập nhật status = sent
```

### 3.7. Luồng xác thực (Authentication flow)
```mermaid
sequenceDiagram
    participant Client
    participant API
    participant DB

    Client->>API: POST /auth/login (email, password)
    API->>DB: Kiểm tra email + so sánh password_hash
    DB-->>API: Thông tin user hợp lệ
    API-->>Client: Trả access_token (hết hạn 15') + refresh_token (hết hạn 7 ngày)
    Client->>API: Gọi API kèm Authorization: Bearer access_token
    API->>API: Middleware kiểm tra JWT hợp lệ
    API-->>Client: Trả dữ liệu
    Note over Client,API: Khi access_token hết hạn
    Client->>API: POST /auth/refresh (refresh_token)
    API-->>Client: Access_token mới
```

---

## 4. HỆ THỐNG THÔNG BÁO (Notification Service) — chi tiết

- **Kênh hỗ trợ:**
  - Push notification trên web (Web Push API qua Service Worker).
  - Email (dùng cho thông báo tổng hợp sáng hoặc khi không mở app).
  - (Giai đoạn 2) Push notification mobile qua Firebase Cloud Messaging.
- **Cơ chế chống trùng/chống thiếu:** mỗi job gửi thông báo có `idempotency_key` để tránh gửi 2 lần nếu worker bị restart.
- **Theo múi giờ (timezone):** mỗi user lưu `timezone` riêng; cron job phải tính giờ địa phương của user, không dùng giờ server UTC trực tiếp.
- **Retry:** nếu gửi thất bại (mất mạng, token hết hạn), hệ thống thử lại tối đa 3 lần với backoff.

---

## 5. BẢO MẬT

- Mật khẩu mã hóa bằng bcrypt (salt rounds ≥ 10).
- JWT access token thời gian sống ngắn (15 phút), refresh token lưu trong HttpOnly Cookie.
- Giới hạn tần suất gọi API (rate limiting) cho endpoint đăng nhập để chống brute-force.
- Validate dữ liệu đầu vào ở cả Frontend (Zod) và Backend (class-validator/Pydantic).
- CORS chỉ cho phép domain của Frontend.

---

## 6. LỘ TRÌNH PHÁT TRIỂN

| Giai đoạn | Nội dung |
|---|---|
| **Giai đoạn 1 — Web MVP** | Đăng ký/đăng nhập, CRUD lịch hẹn, nhắc nhở sáng qua email + web push |
| **Giai đoạn 2 — Tối ưu** | Thêm cài đặt chi tiết, thống kê, danh mục lịch hẹn, lặp lại lịch hẹn (recurring) |
| **Giai đoạn 3 — Mobile** | Xây app Flutter/React Native dùng chung API, thêm push notification qua FCM, đồng bộ offline |
| **Giai đoạn 4 — Mở rộng** | Chia sẻ lịch với người khác, tích hợp Google Calendar, trợ lý AI gợi ý sắp xếp lịch |

---

## 7. GHI CHÚ TRIỂN KHAI

- Nên viết API theo chuẩn để Mobile dùng lại được ngay, tránh phải sửa backend khi sang giai đoạn 2.
- Dùng Docker Compose để chạy local (API + PostgreSQL + Redis) giúp đồng bộ môi trường dev dễ dàng.
- Viết tài liệu API bằng Swagger/OpenAPI ngay từ đầu để thuận tiện khi phát triển Mobile sau này.
