import axios from 'axios';
import { ElMessage } from 'element-plus';

const request = axios.create({
  baseURL: '/api',
  timeout: 300000
});

// Request interceptor: optional demo password for single-user lock
request.interceptors.request.use((config) => {
  const demoPassword = (import.meta.env.VITE_DEMO_PASSWORD || '').trim();
  if (demoPassword) {
    config.headers = config.headers || {};
    config.headers['x-demo-password'] = demoPassword;
  }
  return config;
});

// Response interceptor: unified error handling
request.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isCancel(error)) return Promise.reject(error);

    const status = error?.response?.status;
    const serverMsg = error?.response?.data?.message;

    if (status === 504 || String(error?.message || '').includes('timeout')) {
      ElMessage.error('请求超时，请稍后重试');
    } else if (status === 502 || status === 503) {
      ElMessage.error('服务暂时不可用，请稍后重试');
    } else if (status === 404) {
      // 404 silently handled by callers
    } else if (status >= 500) {
      ElMessage.error(serverMsg || '服务器错误，请稍后重试');
    } else if (status === 401 || status === 403) {
      // permission warning hidden intentionally
    } else if (serverMsg) {
      // Let caller handle 4xx with message
    } else if (!error?.response) {
      ElMessage.error('网络连接失败，请检查网络');
    }

    return Promise.reject(error);
  }
);

export default request;
