# Hướng dẫn Deploy 0đ (Free Tier) — CAT (Calendar, Agenda, Timeline)

## 1. Database PostgreSQL — Neon (Free ~500 MB)
1. Tạo project mới tại [neon.tech](https://neon.tech).
2. Copy chuỗi `DATABASE_URL` (có `?sslmode=require`).
3. Chạy migration từ máy local một lần:
   ```powershell
   cd backend
   $env:DATABASE_URL="postgresql://..."
   npx prisma migrate deploy
   ```

## 2. Backend API & Worker — Render / Koyeb (Free Tier)
- **Root Directory:** `backend`
- **Build Command:** `npm install && npx prisma generate && npm run build`
- **Start Command (API):** `npm run start`
- **Start Command (Worker):** `npm run start:worker`
- **Biến môi trường bắt buộc:**
  - `NODE_ENV=production`
  - `PORT=4000` (hoặc port platform cấp)
  - `DATABASE_URL=<chuỗi Neon>`
  - `CORS_ORIGIN=https://<ten-mien-vercel>.vercel.app`
  - `APP_URL=https://<ten-mien-vercel>.vercel.app`
  - `JWT_ACCESS_SECRET=<chuỗi ngẫu nhiên >= 32 ký tự>` *(bắt buộc khác mặc định)*
  - `JWT_REFRESH_SECRET=<chuỗi ngẫu nhiên >= 32 ký tự>` *(bắt buộc khác mặc định)*
- **Biến tùy chọn (Email & Web Push):**
  - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
  - `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`
- **Healthcheck path:** `/api/health` (trả `200` khi DB kết nối tốt, `503` khi mất kết nối DB).

## 3. Frontend — Vercel / Cloudflare Pages (Free Tier)
- **Root Directory:** `.`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Environment Variable:** `VITE_API_BASE_URL=https://<ten-mien-backend>/api`
