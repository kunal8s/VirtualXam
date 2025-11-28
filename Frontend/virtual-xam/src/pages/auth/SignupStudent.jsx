import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import authAPI from '../../api/auth.api';
import { setAuth } from '../../utils/auth';
import './Auth.css';

const SignupStudent = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState(1); // 1: OTP send, 2: OTP verify, 3: Signup form
  const [formData, setFormData] = useState({
    email: '',
    phone: '',
    otp: '',
    name: '',
    password: '',
    confirmPassword: '',
    batchYear: '',
    branch: '',
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [identifier, setIdentifier] = useState('');

  // Generate years from 2000 to current year + 5 years (forward years)
  const currentYear = new Date().getFullYear();
  const futureYears = 5; // Include 5 years into the future
  const years = Array.from({ length: (currentYear + futureYears) - 1999 }, (_, i) => (currentYear + futureYears) - i);

  // Engineering branches
  const branches = [
    'Computer Science',
    'Information Technology',
    'Electrical Engineering',
    'Electronics and Communication Engineering',
    'Mechanical Engineering',
    'Civil Engineering',
    'Chemical Engineering',
    'Aerospace Engineering',
    'Biomedical Engineering',
    'Automobile Engineering',
    'Industrial Engineering',
    'Environmental Engineering',
    'Other'
  ];

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setMessage('');
    
    if (!formData.email) {
      setErrors({ email: 'Email is required' });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      setErrors({ email: 'Invalid email format' });
      return;
    }

    setLoading(true);
    try {
      const response = await authAPI.sendOtp(formData.email, 'email');
      if (response.success) {
        setOtpSent(true);
        setIdentifier(formData.email);
        setStep(2);
        setMessage('OTP sent to your email!');
      }
    } catch (error) {
      setMessage(error.response?.data?.message || 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setMessage('');
    
    if (!formData.otp) {
      setErrors({ otp: 'OTP is required' });
      return;
    }

    setLoading(true);
    try {
      const response = await authAPI.verifyOtp(identifier, formData.otp);
      if (response.success) {
        setStep(3);
        setMessage('OTP verified successfully!');
      }
    } catch (error) {
      setMessage(error.response?.data?.message || 'Invalid OTP');
    } finally {
      setLoading(false);
    }
  };

  const validateSignup = () => {
    const newErrors = {};
    
    if (!formData.name || formData.name.trim().length < 2) {
      newErrors.name = 'Name must be at least 2 characters';
    }

    if (!formData.password) {
      newErrors.password = 'Password is required';
    } else if (formData.password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters';
    }

    if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    if (formData.phone && !/^[0-9]{10}$/.test(formData.phone)) {
      newErrors.phone = 'Phone must be a valid 10-digit number';
    }

    if (!formData.batchYear) {
      newErrors.batchYear = 'Batch year is required';
    }

    if (!formData.branch) {
      newErrors.branch = 'Branch is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSignup = async (e) => {
    e.preventDefault();
    setMessage('');
    
    if (!validateSignup()) {
      return;
    }

    setLoading(true);
    try {
      const response = await authAPI.signupStudent({
        name: formData.name,
        email: formData.email,
        password: formData.password,
        phone: formData.phone || undefined,
        identifier: identifier,
        batchYear: parseInt(formData.batchYear),
        branch: formData.branch,
      });
      
      if (response.success) {
        setAuth(response.user, response.token);
        setMessage('Signup successful! Redirecting...');
        setTimeout(() => {
          window.location.href = '/student/dashboard';
        }, 1000);
      }
    } catch (error) {
      setMessage(error.response?.data?.message || 'Signup failed. Please try again.');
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
        
        <div className="step-indicator">
          <div className={`step-dot ${step === 1 ? 'active' : ''}`}></div>
          <div className={`step-dot ${step === 2 ? 'active' : ''}`}></div>
          <div className={`step-dot ${step === 3 ? 'active' : ''}`}></div>
        </div>
        
        <h1 className="auth-title">Create Account</h1>
        <p className="auth-subtitle">Sign up as a student</p>

        {message && (
          <div className={`auth-message ${message.includes('successful') || message.includes('sent') || message.includes('verified') ? 'success' : 'error'}`}>
            {message}
          </div>
        )}

        {step === 1 && (
          <form onSubmit={handleSendOtp} className="auth-form">
            <div className="form-group">
              <label htmlFor="email">Email Address</label>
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

            <button type="submit" className="auth-button" disabled={loading}>
              {loading ? 'Sending...' : 'Send Verification Link'}
            </button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={handleVerifyOtp} className="auth-form">
            <div className="form-group">
              <label htmlFor="otp">Enter OTP</label>
              <input
                type="text"
                id="otp"
                name="otp"
                value={formData.otp}
                onChange={handleChange}
                className={errors.otp ? 'error' : ''}
                placeholder="Enter 6-digit OTP"
                maxLength="6"
                disabled={loading}
              />
              {errors.otp && <span className="error-text">{errors.otp}</span>}
            </div>

            <button type="submit" className="auth-button" disabled={loading}>
              {loading ? 'Verifying...' : 'Verify OTP'}
            </button>
            <button
              type="button"
              className="auth-button-secondary"
              onClick={() => setStep(1)}
              disabled={loading}
            >
              Back
            </button>
          </form>
        )}

        {step === 3 && (
          <form onSubmit={handleSignup} className="auth-form">
            <div className="form-group">
              <label htmlFor="name">Full Name</label>
              <input
                type="text"
                id="name"
                name="name"
                value={formData.name}
                onChange={handleChange}
                className={errors.name ? 'error' : ''}
                placeholder="Enter your full name"
                disabled={loading}
              />
              {errors.name && <span className="error-text">{errors.name}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="phone">Mobile Number</label>
              <input
                type="tel"
                id="phone"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                className={errors.phone ? 'error' : ''}
                placeholder="Enter 10-digit phone number"
                maxLength="10"
                disabled={loading}
              />
              {errors.phone && <span className="error-text">{errors.phone}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="batchYear">Batch Year</label>
              <select
                id="batchYear"
                name="batchYear"
                value={formData.batchYear}
                onChange={handleChange}
                className={errors.batchYear ? 'error' : ''}
                disabled={loading}
              >
                <option value="">Select batch year</option>
                {years.map(year => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </select>
              {errors.batchYear && <span className="error-text">{errors.batchYear}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="branch">Branch</label>
              <select
                id="branch"
                name="branch"
                value={formData.branch}
                onChange={handleChange}
                className={errors.branch ? 'error' : ''}
                disabled={loading}
              >
                <option value="">Select branch</option>
                {branches.map(branch => (
                  <option key={branch} value={branch}>{branch}</option>
                ))}
              </select>
              {errors.branch && <span className="error-text">{errors.branch}</span>}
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
                placeholder="Enter password (min 6 characters)"
                disabled={loading}
              />
              {errors.password && <span className="error-text">{errors.password}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="confirmPassword">Confirm Password</label>
              <input
                type="password"
                id="confirmPassword"
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleChange}
                className={errors.confirmPassword ? 'error' : ''}
                placeholder="Confirm your password"
                disabled={loading}
              />
              {errors.confirmPassword && <span className="error-text">{errors.confirmPassword}</span>}
            </div>

            <button type="submit" className="auth-button" disabled={loading}>
              {loading ? 'Creating Account...' : 'Sign Up'}
            </button>
            <button
              type="button"
              className="auth-button-secondary"
              onClick={() => setStep(2)}
              disabled={loading}
            >
              Back
            </button>
          </form>
        )}

        <div className="auth-footer">
          <p>
            Already have an account?{' '}
            <span className="auth-link" onClick={() => navigate('/signin')}>
              Sign In
            </span>
          </p>
        </div>
      </div>
    </div>
  );
};

export default SignupStudent;
