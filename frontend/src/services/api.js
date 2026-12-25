import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || '';

const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const auth = {
  register: (data) => api.post('/api/auth/register', data),
  login: (data) => api.post('/api/auth/login', data),
  me: () => api.get('/api/auth/me'),
};

export const questions = {
  list: (params) => api.get('/api/questions', { params }),
  get: (id) => api.get(`/api/questions/${id}`),
  create: (data) => api.post('/api/questions', data),
  update: (id, data) => api.put(`/api/questions/${id}`, data),
  remove: (id) => api.delete(`/api/questions/${id}`),
};

export const answers = {
  create: (questionId, content) =>
    api.post(`/api/answers/${questionId}`, { content }),
  vote: (answerId, vote_type) =>
    api.post(`/api/answers/${answerId}/vote`, { vote_type }),
  accept: (answerId) => api.put(`/api/answers/${answerId}/accept`),
};

export default api;
