import axios from 'axios';

const api = axios.create({ baseURL: '/api' });

// Attach the saved token to every request.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// If the token expired, clear it and go to the login page.
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const isAuthCall = err.config?.url?.startsWith('/auth/login') || err.config?.url?.startsWith('/auth/register');
    if (err.response?.status === 401 && !isAuthCall) {
      localStorage.removeItem('token');
      if (window.location.pathname !== '/login') window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

// Turns an API error into one readable message.
export function errorMessage(err) {
  const data = err.response?.data;
  if (!data) return 'Cannot reach the server. Check that the API is running.';
  const details = data.details?.map((d) => d.message).join('. ');
  return details ? `${data.message}: ${details}` : data.message;
}

export const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];
export const STATUSES = ['Open', 'In Progress', 'Resolved'];
export const TRANSITIONS = {
  Open: ['In Progress'],
  'In Progress': ['Resolved', 'Open'],
  Resolved: ['In Progress'],
};

export default api;
