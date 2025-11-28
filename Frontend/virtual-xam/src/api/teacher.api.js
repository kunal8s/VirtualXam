import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const teacherAPI = {
  getMyTests: async (teacherId) => {
    const response = await api.get(`/teacher/tests${teacherId ? `/${teacherId}` : ''}`);
    return response.data;
  },
  
  getTestDetails: async (testId) => {
    const response = await api.get(`/teacher/test/${testId}`);
    return response.data;
  },
};

export default teacherAPI;


