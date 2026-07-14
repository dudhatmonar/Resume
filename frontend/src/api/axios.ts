import axios from "axios";

let envApiUrl = import.meta.env.VITE_API_URL;
if (envApiUrl && envApiUrl.startsWith('http://skillful-fascination-production.up.railway.app')) {
  envApiUrl = envApiUrl.replace('http://', 'https://');
}

export const API_BASE_URL = envApiUrl || 
  (import.meta.env.PROD 
    ? "https://skillful-fascination-production.up.railway.app" 
    : "http://127.0.0.1:8000");

const api = axios.create({
  baseURL: API_BASE_URL
});

// Request interceptor to add Authorization header
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle 401 errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const isAuthPage = window.location.pathname === '/login' || window.location.pathname === '/register';
      const isLoginRequest = error.config?.url?.includes('/auth/login');
      
      localStorage.removeItem('access_token');
      
      if (!isAuthPage && !isLoginRequest) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export const getResumeViewUrl = (fileUrl: string | undefined): string => {
  if (!fileUrl) return '';
  if (fileUrl.startsWith('http://') || fileUrl.startsWith('https://')) {
    return fileUrl;
  }
  return `${API_BASE_URL}/uploads/${fileUrl}`;
};

export default api;