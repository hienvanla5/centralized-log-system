import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { API_PREFIX } from '@csla/shared';

export const AUTH_TOKEN_STORAGE_KEY = 'csla_access_token';
export const AUTH_USER_STORAGE_KEY = 'csla_auth_user';
export const AUTH_EXPIRED_EVENT = 'csla:auth-expired';

export interface ApiErrorPayload {
  statusCode: number;
  message: string;
  error?: string;
}

export const apiClient = axios.create({
  baseURL: API_PREFIX,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorPayload>) => {
    const status = error.response?.status;

    if (status === 401) {
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      window.localStorage.removeItem(AUTH_USER_STORAGE_KEY);
      window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT));
    }

    if (status === 403) {
      const serverMsg = error.response?.data?.message;
      error.message =
        typeof serverMsg === 'string' && serverMsg.length > 0
          ? serverMsg
          : 'Bạn không có quyền thực hiện thao tác này (HTTP 403 Forbidden).';
    }

    return Promise.reject(error);
  },
);

export function extractApiErrorMessage(err: unknown, fallback = 'Đã xảy ra lỗi kết nối API.'): string {
  if (axios.isAxiosError<ApiErrorPayload>(err)) {
    const dataMsg = err.response?.data?.message;
    if (Array.isArray(dataMsg)) {
      return dataMsg.join('; ');
    }
    if (typeof dataMsg === 'string' && dataMsg.trim().length > 0) {
      return dataMsg;
    }
    if (err.response?.status === 403) {
      return 'Bạn không có quyền truy cập chức năng này (HTTP 403).';
    }
    if (err.response?.status === 401) {
      return 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn (HTTP 401).';
    }
    return err.message || fallback;
  }
  if (err instanceof Error) {
    return err.message;
  }
  return fallback;
}
