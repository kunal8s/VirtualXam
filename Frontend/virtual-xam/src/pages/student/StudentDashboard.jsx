import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import studentAPI from '../../api/student.api';
import { getStoredUser, clearAuth, getUserId, getUserEmail } from '../../utils/auth';
import './Dashboard.css';

const StudentDashboard = () => {
  const navigate = useNavigate();
  const [tests, setTests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);

  useEffect(() => {
    const userData = getStoredUser();
    if (!userData) {
      navigate('/signin');
      return;
    }
    
    setUser(userData);
    
    // Try to fetch tests with user ID or email
    const userId = getUserId() || getUserEmail();
    if (userId) {
      fetchTests(userId);
    }
  }, [navigate]);

  const fetchTests = async (studentId) => {
    try {
      setLoading(true);
      const response = await studentAPI.getMyTests(studentId);
      if (response && response.success) {
        setTests(response.tests || []);
      } else {
        setTests([]);
      }
    } catch (error) {
      console.error('Error fetching tests:', error);
      setTests([]);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    clearAuth();
    window.location.href = '/signin';
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getTestStatus = (test) => {
    const now = new Date();
    const startAt = new Date(test.startAt);
    const endAt = test.endAt ? new Date(test.endAt) : null;

    if (now < startAt) {
      return { status: 'upcoming', label: 'Upcoming', color: '#3b82f6' };
    } else if (endAt && now > endAt) {
      return { status: 'ended', label: 'Ended', color: '#ef4444' };
    } else {
      return { status: 'active', label: 'Active', color: '#10b981' };
    }
  };

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div className="header-content">
          <div>
            <h1>Student Dashboard</h1>
            <p className="welcome-text">Welcome, {user?.name || 'Student'}!</p>
          </div>
          <button className="btn-secondary" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      <div className="dashboard-content">
        <div className="tests-section">
          <h2>My Tests</h2>
          {loading ? (
            <div className="loading">Loading tests...</div>
          ) : tests.length === 0 ? (
            <div className="empty-state">
              <p>No tests assigned to you yet.</p>
            </div>
          ) : (
            <div className="tests-grid">
              {tests.map((test) => {
                const statusInfo = getTestStatus(test);
                return (
                  <div key={test._id || test.id} className="test-card">
                    <div className="test-header">
                      <h3>{test.title}</h3>
                      <span className="status-badge" style={{ background: statusInfo.color }}>
                        {statusInfo.label}
                      </span>
                    </div>
                    {test.description && (
                      <p className="test-description">{test.description}</p>
                    )}
                    <div className="test-details">
                      <div className="detail-item">
                        <span className="detail-label">Start:</span>
                        <span>{formatDate(test.startAt)}</span>
                      </div>
                      {test.endAt && (
                        <div className="detail-item">
                          <span className="detail-label">End:</span>
                          <span>{formatDate(test.endAt)}</span>
                        </div>
                      )}
                      <div className="detail-item">
                        <span className="detail-label">Duration:</span>
                        <span>{test.durationMinutes} minutes</span>
                      </div>
                      <div className="detail-item">
                        <span className="detail-label">Questions:</span>
                        <span>{test.totalQuestions}</span>
                      </div>
                      <div className="detail-item">
                        <span className="detail-label">Total Marks:</span>
                        <span>{test.totalMarks}</span>
                      </div>
                    </div>
                    {statusInfo.status === 'active' && (
                      <button 
                        className="btn-primary test-action"
                        onClick={() => navigate(`/student/test/${test._id || test.id}/take`)}
                      >
                        Start Test
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default StudentDashboard;

