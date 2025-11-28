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

export const testAPI = {
  getTestForStudent: async (testId, studentId) => {
    const response = await api.get(`/test/${testId}/start`, {
      params: { studentId }
    });
    return response.data;
  },

  submitTest: async (testId, studentId, answers, timeSpent, violations = null) => {
    const response = await api.post(`/test/${testId}/submit`, {
      studentId,
      answers,
      timeSpent,
      violations
    });
    return response.data;
  },

  reportViolation: async (testId, studentId, violation) => {
    const response = await api.post(`/test/${testId}/violation`, {
      studentId,
      violation
    });
    return response.data;
  },
};

export default testAPI;


