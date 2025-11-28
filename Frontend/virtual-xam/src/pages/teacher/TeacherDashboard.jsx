import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import teacherAPI from '../../api/teacher.api';
import { getStoredUser, clearAuth, getUserId, getUserEmail } from '../../utils/auth';
import ProctoringView from './ProctoringView';
import './Dashboard.css';

const TeacherDashboard = () => {
  const navigate = useNavigate();
  const [tests, setTests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTest, setSelectedTest] = useState(null);
  const [testDetails, setTestDetails] = useState(null);
  const [user, setUser] = useState(null);
  const [showProctoring, setShowProctoring] = useState(false);
  const [proctoringTestId, setProctoringTestId] = useState(null);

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

  const fetchTests = async (teacherId) => {
    try {
      setLoading(true);
      const response = await teacherAPI.getMyTests(teacherId);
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

  const fetchTestDetails = async (testId) => {
    try {
      const response = await teacherAPI.getTestDetails(testId);
      if (response && response.success) {
        setTestDetails(response.test);
        setSelectedTest(testId);
      } else {
        setTestDetails(null);
        setSelectedTest(null);
      }
    } catch (error) {
      console.error('Error fetching test details:', error);
      setTestDetails(null);
      setSelectedTest(null);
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

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div className="header-content">
          <div>
            <h1>Teacher Dashboard</h1>
            <p className="welcome-text">Welcome, {user?.name || 'Teacher'}!</p>
          </div>
          <button className="btn-secondary" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      <div className="dashboard-content teacher-layout">
        <div className="tests-section">
          <h2>Tests to Proctor</h2>
          {loading ? (
            <div className="loading">Loading tests...</div>
          ) : tests.length === 0 ? (
            <div className="empty-state">
              <p>No tests assigned to you for proctoring yet.</p>
            </div>
          ) : (
            <div className="tests-list">
              {tests.map((test) => (
                <div
                  key={test._id || test.id}
                  className={`test-card ${selectedTest === (test._id || test.id) ? 'selected' : ''}`}
                  onClick={() => fetchTestDetails(test._id || test.id)}
                >
                  <div className="test-header">
                    <h3>{test.title}</h3>
                    <span className="student-count">
                      {test.studentCount || 0} Student(s)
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
                    <div className="detail-item">
                      <span className="detail-label">Duration:</span>
                      <span>{test.durationMinutes} minutes</span>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">Questions:</span>
                      <span>{test.totalQuestions}</span>
                    </div>
                  </div>
                  <button
                    className="btn-primary test-action"
                    onClick={(e) => {
                      e.stopPropagation();
                      setProctoringTestId(test._id || test.id);
                      setShowProctoring(true);
                    }}
                  >
                    Start Proctoring
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {testDetails && (
          <div className="test-details-panel">
            <div className="panel-header">
              <h2>Test Details</h2>
              <button className="close-btn" onClick={() => {
                setSelectedTest(null);
                setTestDetails(null);
              }}>×</button>
            </div>
            <div className="panel-content">
              <h3>{testDetails.title}</h3>
              {testDetails.description && (
                <p className="test-description">{testDetails.description}</p>
              )}
              
              <div className="info-section">
                <h4>Test Information</h4>
                <div className="info-grid">
                  <div className="info-item">
                    <span className="info-label">Start Time:</span>
                    <span>{formatDate(testDetails.startAt)}</span>
                  </div>
                  {testDetails.endAt && (
                    <div className="info-item">
                      <span className="info-label">End Time:</span>
                      <span>{formatDate(testDetails.endAt)}</span>
                    </div>
                  )}
                  <div className="info-item">
                    <span className="info-label">Duration:</span>
                    <span>{testDetails.durationMinutes} minutes</span>
                  </div>
                  <div className="info-item">
                    <span className="info-label">Total Questions:</span>
                    <span>{testDetails.totalQuestions}</span>
                  </div>
                  <div className="info-item">
                    <span className="info-label">Total Marks:</span>
                    <span>{testDetails.totalMarks}</span>
                  </div>
                </div>
              </div>

              <div className="students-section">
                <h4>
                  Assigned Students ({testDetails.studentCount || 0})
                </h4>
                {testDetails.students && testDetails.students.length > 0 ? (
                  <div className="students-list">
                    {testDetails.students.map((student) => (
                      <div key={student.id} className="student-item">
                        <div className="student-avatar">
                          {student.name?.charAt(0).toUpperCase() || 'S'}
                        </div>
                        <div className="student-info">
                          <div className="student-name">{student.name}</div>
                          <div className="student-email">{student.email}</div>
                          {student.phone && (
                            <div className="student-phone">{student.phone}</div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="no-students">No students assigned to this test.</p>
                )}
              </div>
            </div>
          </div>
        )}

        {showProctoring && (
          <ProctoringView
            testId={proctoringTestId}
            onClose={() => {
              setShowProctoring(false);
              setProctoringTestId(null);
            }}
          />
        )}
      </div>
    </div>
  );
};

export default TeacherDashboard;

