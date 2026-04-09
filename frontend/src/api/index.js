import request from '../utils/request';
import axios from 'axios';

const AUTH_TOKEN_KEY = 'demo_auth_token';

const STAGE_ENDPOINT_MAP = {
  requirement: '/ai/require',
  design: '/ai/design',
  development: '/ai/dev',
  testing: '/ai/test',
  operations: '/ai/operate'
};

export function login(payload) {
  return request.post('/login', payload);
}

export function saveAuthToken(token) {
  localStorage.setItem(AUTH_TOKEN_KEY, token);
}

export function clearAuthToken() {
  localStorage.removeItem(AUTH_TOKEN_KEY);
}

export function getAuthToken() {
  return localStorage.getItem(AUTH_TOKEN_KEY) || '';
}

export function isLoggedIn() {
  return Boolean(getAuthToken());
}

export function createProject(payload) {
  return request.post('/projects', payload);
}

export function fetchProjects() {
  return request.get('/projects');
}

export function fetchProjectDetail(projectId) {
  return request.get(`/projects/${projectId}`);
}

export function generateAiContent(payload) {
  const endpoint = STAGE_ENDPOINT_MAP[payload.stage];
  return request.post(endpoint, {
    projectId: payload.projectId,
    extraPrompt: payload.extraPrompt || ''
  });
}

export function confirmAiContent(payload) {
  return request.post('/ai/confirm', payload);
}

export function uploadFile(formData, onUploadProgress) {
  const backendBase = String(import.meta.env.VITE_BACKEND_URL || '').trim().replace(/\/$/, '') || `${window.location.protocol}//${window.location.hostname}:3002`;
  const uploadUrl = `${backendBase}/api/files/upload`;
  const demoPassword = (import.meta.env.VITE_DEMO_PASSWORD || '').trim();
  const headers = { 'Content-Type': 'multipart/form-data' };
  if (demoPassword) headers['x-demo-password'] = demoPassword;
  return axios.post(uploadUrl, formData, {
    headers,
    timeout: 600000,
    maxContentLength: Infinity,
    maxBodyLength: Infinity,
    onUploadProgress
  });
}

export function deleteFile(fileId) {
  return request.delete(`/files/${fileId}`);
}

export function extractZipContent(fileId) {
  return request.get(`/files/${fileId}/extract`, { timeout: 600000 });
}

export function getFilePreview(fileId) {
  return request.get(`/files/${fileId}/preview`);
}

export function getFileDownloadUrl(fileId) {
  return `/api/files/${fileId}/download`;
}

export function deleteProject(projectId) {
  return request.delete(`/projects/${projectId}`);
}
