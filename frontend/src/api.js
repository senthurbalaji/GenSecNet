import axios from 'axios';

const apiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/+$/, '');

const api = axios.create({
  baseURL: `${apiUrl}/api`,
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const detail = error.response?.data?.detail;
    if (status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    if (status === 403) error.userMessage = detail || 'You do not have permission to perform this action.';
    else if (status === 422) error.userMessage = detail || 'The submitted data did not pass validation.';
    else if (status >= 500) error.userMessage = 'The server could not complete the request.';
    else if (detail) error.userMessage = detail;
    else if (!error.response) error.userMessage = 'The backend could not be reached.';
    return Promise.reject(error);
  }
);

export default api;
