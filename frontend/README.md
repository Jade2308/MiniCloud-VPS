# Cloud VPS Customer Portal (Frontend)

Giao diện quản trị dịch vụ thuê máy chủ ảo (IaaS) kết nối tới Gateway Backend trên CT 102 (`https://cloud-api.nguyenvinhsanh.tech`) và Firebase Authentication (`cloud-vps-portal`).

## Cấu hình biến môi trường (`.env`)

```env
VITE_API_BASE_URL=https://cloud-api.nguyenvinhsanh.tech
VITE_FIREBASE_API_KEY=<nhap-api-key-tu-firebase-console>
VITE_FIREBASE_AUTH_DOMAIN=cloud-vps-portal.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=cloud-vps-portal
VITE_FIREBASE_STORAGE_BUCKET=cloud-vps-portal.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=410787726261
VITE_FIREBASE_APP_ID=1:410787726261:web:5fb777b7b13305227a8ffc
```

## Chạy local / Build production

```bash
npm install
npm run dev      # Chạy chế độ dev tại http://localhost:5173
npm run build    # Build thư mục dist/
```

## Triển khai Public Cloud (Cloudflare Pages / Render / Vercel)

1. Đẩy thư mục này lên GitHub repository.
2. Tạo dự án trên Cloudflare Pages (hoặc Render Static Site / Vercel):
   - Build command: `npm run build`
   - Output directory: `dist`
   - Environment variables: thêm đủ 7 biến `VITE_*` ở trên.
3. Vào **Firebase Console → Authentication → Settings → Authorized domains** và thêm tên miền deploy (VD: `cloud-vps-portal.pages.dev` hoặc `cloud.nguyenvinhsanh.tech`) để Google Sign-In hoạt động.
