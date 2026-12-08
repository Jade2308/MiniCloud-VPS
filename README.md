# MiniCloud VPS — Proxmox Hybrid IaaS Platform

Nền tảng quản trị và cung cấp máy chủ ảo (KVM/QEMU & LXC) trên hạ tầng **Proxmox VE 9.2**, tích hợp thanh toán theo giờ (Measured Service), Web SSH, noVNC Console, Snapshot/Rollback, Elastic Scaling và Resource Guard.

## Cấu trúc Monorepo

```
MiniCloud-VPS/
├── backend/    # Node.js + Express + Mongoose + Proxmox API + WebSocket (SSH/noVNC)
└── frontend/   # React + Vite + Tailwind CSS (Light UI) + Firebase Auth
```

## Yêu cầu hệ thống

- Node.js >= 20
- MongoDB (Atlas hoặc local)
- Proxmox VE API Token (`PVE_TOKEN_ID`, `PVE_TOKEN_SECRET`)
- Firebase Project (Authentication + Service Account cho Backend)

## Cài đặt & Chạy local

### 1. Backend (`/backend`)

```bash
cd backend
cp .env.example .env
# Điền các biến môi trường Proxmox, MongoDB, Firebase vào .env
# Đặt file firebase-service-account.json đúng đường dẫn cấu hình
npm install
npm run dev
```

### 2. Frontend (`/frontend`)

```bash
cd frontend
cp .env.example .env
# Điền VITE_API_BASE_URL và các biến VITE_FIREBASE_*
npm install
npm run dev
```

## Tài liệu chi tiết

Xem thêm hướng dẫn cấu hình và triển khai Frontend tại [`frontend/README.md`](frontend/README.md).
