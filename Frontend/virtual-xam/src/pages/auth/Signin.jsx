import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import authAPI from '../../api/auth.api';
import { setAuth } from '../../utils/auth';
import './Auth.css';

const Signin = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    // Clear error when user types
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const validate = () => {
    const newErrors = {};
    
    if (!formData.email) {
      newErrors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Invalid email format';
    }

    if (!formData.password) {
      newErrors.password = 'Password is required';
    } else if (formData.password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');
    
    // Check for admin login with hardcoded credentials
    if (formData.email === 'kunalsharmakunu09@gmail.com' && formData.password === 'pappuCAN09@') {
      setLoading(true);
      try {
        // Create admin user object for hardcoded login
        const adminUser = {
          id: 'admin-001',
          name: 'Admin',
          email: 'kunalsharmakunu09@gmail.com',
          role: 'admin'
        };
        
        // Generate a simple token (in production, use proper JWT)
        const adminToken = 'admin-token-' + Date.now();
        
        setAuth(adminUser, adminToken);
        
        setMessage('Admin login successful! Redirecting...');
        
        setTimeout(() => {
          navigate('/admin/dashboard');
        }, 1000);
      } catch (error) {
        setMessage('Admin login failed. Please try again.');
      } finally {
        setLoading(false);
      }
      return;
    }
    
    if (!validate()) {
      return;
    }

    setLoading(true);
    try {
      const response = await authAPI.signin(formData.email, formData.password);
      
      if (response.success) {
        // Store token and user data
        setAuth(response.user, response.token);
        
        setMessage('Login successful! Redirecting...');
        
        // Redirect based on role
        setTimeout(() => {
          window.location.href = response.user.role === 'admin' ? '/admin/dashboard' :
                                response.user.role === 'teacher' ? '/teacher/dashboard' :
                                '/student/dashboard';
        }, 1000);
      }
    } catch (error) {
      setMessage(
        error.response?.data?.message || 'Login failed. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const ShieldIcon = () => (
    <svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg" style={{ width: '100%', height: '100%' }}>
      {/* Shield background */}
      <path d="M40 8L12 18v20c0 20 10 36 28 40 18-4 28-20 28-40V18L40 8z" fill="#1a73e8" opacity="0.08"/>
      <path d="M40 10L14 19v19c0 18.5 9 32 26 35 17-3 26-16.5 26-35V19L40 10z" fill="none" stroke="#1a73e8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
      {/* Two U letters at top */}
      <text x="26" y="30" fontFamily="'Google Sans', Arial, sans-serif" fontSize="14" fontWeight="600" fill="#1a73e8" letterSpacing="0.5">U</text>
      <text x="46" y="30" fontFamily="'Google Sans', Arial, sans-serif" fontSize="14" fontWeight="600" fill="#1a73e8" letterSpacing="0.5">U</text>
      {/* Open book icon below - left page */}
      <path d="M22 42 L32 42 L32 52 L22 52 Z" fill="none" stroke="#1a73e8" strokeWidth="2" strokeLinecap="round"/>
      {/* Open book icon - right page */}
      <path d="M48 42 L58 42 L58 52 L48 52 Z" fill="none" stroke="#1a73e8" strokeWidth="2" strokeLinecap="round"/>
      {/* Book binding/spine in middle */}
      <line x1="40" y1="42" x2="40" y2="52" stroke="#1a73e8" strokeWidth="1.5"/>
      {/* Lines on pages */}
      <line x1="25" y1="46" x2="30" y2="46" stroke="#1a73e8" strokeWidth="1.2"/>
      <line x1="25" y1="49" x2="30" y2="49" stroke="#1a73e8" strokeWidth="1.2"/>
      <line x1="50" y1="46" x2="56" y2="46" stroke="#1a73e8" strokeWidth="1.2"/>
      <line x1="50" y1="49" x2="56" y2="49" stroke="#1a73e8" strokeWidth="1.2"/>
    </svg>
  );

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-logo">
          <div className="shield-icon">
            <ShieldIcon />
          </div>
        </div>
        
        <h1 className="auth-title">Sign In</h1>
        <p className="auth-subtitle">Welcome back! Please sign in to your account.</p>

        {message && (
          <div className={`auth-message ${message.includes('successful') ? 'success' : 'error'}`}>
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              type="email"
              id="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              className={errors.email ? 'error' : ''}
              placeholder="Enter your email"
              disabled={loading}
            />
            {errors.email && <span className="error-text">{errors.email}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              type="password"
              id="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              className={errors.password ? 'error' : ''}
              placeholder="Enter your password"
              disabled={loading}
            />
            {errors.password && <span className="error-text">{errors.password}</span>}
          </div>

          <button type="submit" className="auth-button" disabled={loading}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="auth-footer">
          <p>
            Don't have an account?{' '}
            <span className="auth-link" onClick={() => navigate('/signup/student')}>
              Sign up as Student
            </span>
            {' | '}
            <span className="auth-link" onClick={() => navigate('/signup/teacher')}>
              Teacher
            </span>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Signin;

