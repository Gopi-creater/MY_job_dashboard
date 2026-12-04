import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  withCredentials: true,
  // Long enough for a free Render instance to wake up (it sleeps after 15 min without traffic).
  timeout: 90000,
});

let onUnauthorized = null;
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    if (status === 401 && !url.includes('/auth/login') && !url.includes('/auth/me')) {
      onUnauthorized?.();
    }
    const message =
      error.response?.data?.error ||
      (error.code === 'ECONNABORTED' ? 'The request timed out.' : null) ||
      (!error.response
        ? import.meta.env.DEV
          ? 'Cannot reach the server. Is the API running on port 5000?'
          : 'Cannot reach the server. It may be waking up - try again in a minute.'
        : error.message);
    const wrapped = new Error(message);
    wrapped.status = status;
    wrapped.details = error.response?.data?.details;
    return Promise.reject(wrapped);
  }
);

export const authApi = {
  login: (email, password) => api.post('/auth/login', { email, password }).then((r) => r.data),
  logout: () => api.post('/auth/logout').then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
};

export const jobsApi = {
  list: (params) => api.get('/jobs', { params }).then((r) => r.data),
  filters: (params) => api.get('/jobs/filters', { params }).then((r) => r.data),
  get: (id) => api.get(`/jobs/${id}`).then((r) => r.data),
  updateStatus: (id, status) => api.patch(`/jobs/${id}/status`, { status }).then((r) => r.data),
  updateInsights: (id, insights) => api.patch(`/jobs/${id}/insights`, { insights }).then((r) => r.data),
  remove: (id, permanent = false) => api.delete(`/jobs/${id}`, { params: permanent ? { permanent: true } : {} }).then((r) => r.data),
};

export const dashboardApi = {
  stats: (params) => api.get('/dashboard/stats', { params }).then((r) => r.data),
};

export const collectionApi = {
  start: (options = {}) => api.post('/collection/start', options).then((r) => r.data),
  status: () => api.get('/collection/status').then((r) => r.data),
  cancel: () => api.post('/collection/cancel').then((r) => r.data),
};

export const resumeApi = {
  upload: (file, force = false) => {
    const form = new FormData();
    form.append('resume', file);
    return api
      .post('/resume/upload', form, { params: force ? { force: true } : {}, timeout: 60000 })
      .then((r) => r.data);
  },
  profile: () => api.get('/resume/profile').then((r) => r.data),
  reanalyze: () => api.post('/resume/reanalyze').then((r) => r.data),
};

export const settingsApi = {
  getProtocolJobs: () => api.get('/settings/protocoljobs').then((r) => r.data),
  saveProtocolJobs: (body) => api.put('/settings/protocoljobs', body).then((r) => r.data),
  testProtocolJobs: () => api.post('/settings/protocoljobs/test').then((r) => r.data),
};
