import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add token to requests if available
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Admin API functions
export const adminAPI = {
  // Get all students
  getAllStudents: async () => {
    const response = await api.get('/admin/students');
    return response.data;
  },

  // Get all teachers
  getAllTeachers: async () => {
    const response = await api.get('/admin/teachers');
    return response.data;
  },

  // Create test
  createTest: async (testData) => {
    const response = await api.post('/admin/tests', testData);
    return response.data;
  },

  // Upload questions from JSON
  uploadQuestionsFromJSON: async (questions, testId) => {
    const response = await api.post('/admin/questions/upload-json', {
      questions,
      testId
    });
    return response.data;
  },
};

export default adminAPI;


