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

// Auth API functions
export const authAPI = {
  // Send OTP
  sendOtp: async (identifier, channel = 'email') => {
    const response = await api.post('/auth/send-otp', { identifier, channel });
    return response.data;
  },

  // Verify OTP
  verifyOtp: async (identifier, otp) => {
    const response = await api.post('/auth/verify-otp', { identifier, otp });
    return response.data;
  },

  // Signup
  signupStudent: async (data) => {
    const response = await api.post('/auth/signup-student', data);
    return response.data;
  },

  signupTeacher: async (data) => {
    const response = await api.post('/auth/signup-teacher', data);
    return response.data;
  },

  signupAdmin: async (data) => {
    const response = await api.post('/auth/signup-admin', data);
    return response.data;
  },

  // Signin
  signin: async (email, password) => {
    const response = await api.post('/auth/signin', { email, password });
    return response.data;
  },
};

export default authAPI;


