import axios from 'axios';
import { auth } from './firebase';

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'https://cloud-api.nguyenvinhsanh.tech'
).replace(/\/+$/, '');

export const WS_BASE_URL = API_BASE_URL.replace(/^http/, 'ws');

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 120000,
});

api.interceptors.request.use(async (config) => {
  if (auth?.currentUser) {
    const token = await auth.currentUser.getIdToken();
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function extractApiError(err) {
  return (
    err?.response?.data?.error ||
    err?.response?.data?.message ||
    err?.message ||
    'Có lỗi xảy ra khi kết nối máy chủ'
  );
}

export function formatVND(amount) {
  return new Intl.NumberFormat('vi-VN').format(Number(amount || 0)) + ' đ';
}

export function formatMB(mb) {
  const n = Number(mb || 0);
  if (n >= 1024) return `${(n / 1024).toFixed(1)} GB`;
  return `${Math.round(n)} MB`;
}
