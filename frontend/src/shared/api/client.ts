import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';

import type { AuthTokens } from '../../entities/types';
import { authStorage } from '../utils/authStorage';

const baseURL = import.meta.env.VITE_API_BASE_URL ?? '/api';

const authClient = axios.create({ baseURL });

let isRefreshing = false;
let queued: Array<(tokens: AuthTokens | null) => void> = [];

const flushQueue = (tokens: AuthTokens | null): void => {
  queued.forEach((resolve) => resolve(tokens));
  queued = [];
};

authClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const tokens = authStorage.getTokens();
  if (tokens?.access_token) {
    config.headers.Authorization = `Bearer ${tokens.access_token}`;
  }
  return config;
});

authClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
    if (error.response?.status !== 401 || originalRequest._retry) {
      return Promise.reject(error);
    }

    const savedTokens = authStorage.getTokens();
    if (!savedTokens?.refresh_token) {
      authStorage.clearAll();
      return Promise.reject(error);
    }

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        queued.push((tokens) => {
          if (!tokens) {
            reject(error);
            return;
          }
          originalRequest.headers = originalRequest.headers ?? {};
          originalRequest.headers.Authorization = `Bearer ${tokens.access_token}`;
          resolve(authClient(originalRequest));
        });
      });
    }

    isRefreshing = true;
    originalRequest._retry = true;

    try {
      const refreshResponse = await axios.post<AuthTokens>(`${baseURL}/auth/refresh`, {
        refresh_token: savedTokens.refresh_token
      });

      authStorage.setTokens(refreshResponse.data);
      flushQueue(refreshResponse.data);

      originalRequest.headers = originalRequest.headers ?? {};
      originalRequest.headers.Authorization = `Bearer ${refreshResponse.data.access_token}`;
      return authClient(originalRequest);
    } catch (refreshError) {
      flushQueue(null);
      authStorage.clearAll();
      window.location.assign('/login');
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  }
);

export { authClient };
