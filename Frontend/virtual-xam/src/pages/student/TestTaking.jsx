import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { connectSocket, getSocket, disconnectSocket } from '../../utils/socket';
import { getStoredUser, getUserId } from '../../utils/auth';
import { toast } from '../../components/Toast';
import testAPI from '../../api/test.api';
import { useWebRTC } from '../../hooks/useWebRTC';
import { getUserMedia, getDisplayMedia } from '../../utils/webrtc';
import { useFullscreenProtection } from '../../hooks/useFullscreenProtection';
import ViolationWarning from '../../components/ViolationWarning';
import './TestTaking.css';

const TestTaking = () => {
  const { testId } = useParams();
  const navigate = useNavigate();
  const [step, setStep] = useState(1); // 1: Permissions, 2: Test
  const [permissions, setPermissions] = useState({
    camera: false,
    microphone: false,
    screen: false
  });
  const [testData, setTestData] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [timeRemaining, setTimeRemaining] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [violations, setViolations] = useState([]);

  // Media streams
  const screenStreamRef = useRef(null);
  const webcamStreamRef = useRef(null);
  const audioStreamRef = useRef(null);
  const screenVideoRef = useRef(null);
  const webcamVideoRef = useRef(null);
  const socketRef = useRef(null);
  const intervalRef = useRef(null);

  useEffect(() => {
    const user = getStoredUser();
    if (!user) {
      navigate('/signin');
      return;
    }

    // Connect socket
    try {
      socketRef.current = connectSocket(user);
      setupSocketListeners();
    } catch (error) {
      console.error('Socket connection error:', error);
      toast.error('Failed to connect to server');
    }

    return () => {
      // Exit fullscreen on unmount
      if (fullscreenProtection) {
        fullscreenProtection.exitFullscreen();
      }
      stopAllStreams();
      if (socketRef.current) {
        disconnectSocket();
      }
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [navigate]);

  const setupSocketListeners = () => {
    if (!socketRef.current) return;

    socketRef.current.on('teacher:message', ({ message }) => {
      toast.info(`Teacher: ${message}`);
    });

    socketRef.current.on('connect', () => {
      console.log('Socket connected for test');
      setSocketReady(true);
    });
  };

  // Initialize WebRTC hook (will be updated when socket connects)
  const [socketReady, setSocketReady] = useState(false);
  
  const webrtc = useWebRTC(
    socketReady ? socketRef.current : null,
    testId,
    getUserId(),
    (streamType, stream) => {
      // Handle incoming streams (shouldn't happen for student)
      console.log('Received stream:', streamType, stream);
    }
  );

  // Initialize fullscreen protection
  const handleViolation = async (violation) => {
    // Store violation
    setViolations(prev => [...prev, violation]);
    
    // Report to server
    try {
      await testAPI.reportViolation(testId, getUserId(), violation);
    } catch (error) {
      console.error('Failed to report violation:', error);
    }

    // Notify teacher
    if (socketRef.current) {
      socketRef.current.emit('student:test-status', {
        testId,
        studentId: getUserId(),
        status: 'violation',
        data: violation
      });
    }
  };

  const handleViolationAutoSubmit = async (autoSubmitData) => {
    toast.error('Maximum violations reached. Test will be submitted automatically.');
    await submitTest(autoSubmitData.violations || violations);
  };

  const fullscreenProtection = useFullscreenProtection(
    handleViolation,
    handleViolationAutoSubmit
  );

  const requestPermissions = async () => {
    try {
      let cameraGranted = false;
      let micGranted = false;
      let screenGranted = false;

      // Request camera and microphone together (more efficient)
      try {
        const mediaStream = await getUserMedia({
          video: { width: 1280, height: 720 },
          audio: true
        });
        
        // Separate video and audio tracks
        const videoTrack = mediaStream.getVideoTracks()[0];
        const audioTrack = mediaStream.getAudioTracks()[0];
        
        if (videoTrack) {
          webcamStreamRef.current = new MediaStream([videoTrack]);
          if (webcamVideoRef.current) {
            webcamVideoRef.current.srcObject = webcamStreamRef.current;
          }
          setPermissions(prev => ({ ...prev, camera: true }));
          cameraGranted = true;
          
          // Start WebRTC streaming for webcam
          await webrtc.startStreaming('webcam', webcamStreamRef.current);
          toast.success('Camera permission granted');
        }
        
        if (audioTrack) {
          audioStreamRef.current = new MediaStream([audioTrack]);
          setPermissions(prev => ({ ...prev, microphone: true }));
          micGranted = true;
          toast.success('Microphone permission granted');
        }
      } catch (error) {
        toast.error('Camera/Microphone permission denied');
        console.error('Media error:', error);
      }

      // Request screen share
      try {
        const screenStream = await getDisplayMedia();
        screenStreamRef.current = screenStream;
        if (screenVideoRef.current) {
          screenVideoRef.current.srcObject = screenStream;
        }
        setPermissions(prev => ({ ...prev, screen: true }));
        screenGranted = true;
        toast.success('Screen sharing started');

        // Handle screen share end
        screenStream.getVideoTracks()[0].onended = () => {
          toast.warning('Screen sharing stopped. Please restart it.');
          setPermissions(prev => ({ ...prev, screen: false }));
          webrtc.stopStreaming('screen');
        };

        // Start WebRTC streaming for screen
        await webrtc.startStreaming('screen', screenStream);
      } catch (error) {
        toast.error('Screen sharing permission denied');
        console.error('Screen share error:', error);
      }

      // Check if all permissions are granted
      if (cameraGranted && micGranted && screenGranted) {
        setTimeout(() => {
          loadTest();
        }, 1000);
      } else {
        toast.warning('Please grant all permissions to continue');
      }
    } catch (error) {
      toast.error('Failed to request permissions: ' + error.message);
    }
  };


  const loadTest = async () => {
    try {
      setLoading(true);
      const studentId = getUserId();
      const response = await testAPI.getTestForStudent(testId, studentId);
      
      if (response && response.success) {
        setTestData(response.test);
        setQuestions(response.questions || []);
        
        // Join test room via socket
        if (socketRef.current && socketRef.current.connected) {
          socketRef.current.emit('student:join-test', {
            testId,
            studentId
          });
          
          // Notify teacher that test has started
          socketRef.current.emit('student:test-status', {
            testId,
            studentId,
            status: 'started',
            data: { testTitle: response.test.title }
          });
        }

        // Calculate time remaining
        const startTime = new Date(response.test.startAt);
        const duration = response.test.durationMinutes * 60 * 1000;
        const endTime = new Date(startTime.getTime() + duration);
        const now = new Date();
        const remaining = Math.max(0, endTime.getTime() - now.getTime());
        setTimeRemaining(Math.floor(remaining / 1000));

        // Start timer
        intervalRef.current = setInterval(() => {
          setTimeRemaining(prev => {
            if (prev <= 1) {
              handleTimeUp();
              return 0;
            }
            return prev - 1;
          });
        }, 1000);

        setStep(2);
        toast.success('Test loaded successfully');
        
        // Enter fullscreen mode after a short delay
        setTimeout(() => {
          fullscreenProtection.enterFullscreen();
        }, 500);
      } else {
        throw new Error(response?.message || 'Failed to load test');
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Failed to load test');
      console.error('Load test error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAnswerChange = (questionNumber, optionId) => {
    setAnswers(prev => ({
      ...prev,
      [questionNumber]: optionId
    }));

    // Notify teacher via socket
    if (socketRef.current) {
      socketRef.current.emit('student:test-status', {
        testId,
        studentId: getUserId(),
        status: 'question-answered',
        data: { questionNumber, optionId }
      });
    }
  };

  const handleSubmit = async () => {
    if (window.confirm('Are you sure you want to submit the test? This action cannot be undone.')) {
      await submitTest();
    }
  };

  const handleTimeUp = async () => {
    toast.warning('Time is up! Submitting test automatically...');
    await submitTest();
  };

  const submitTest = async (submissionViolations = null) => {
    try {
      setSubmitting(true);
      const studentId = getUserId();
      const timeSpent = (testData.durationMinutes * 60) - timeRemaining;
      const violationsToSubmit = submissionViolations || violations;

      const response = await testAPI.submitTest(testId, studentId, answers, timeSpent, violationsToSubmit);

      if (response && response.success) {
        // Notify teacher
        if (socketRef.current) {
          socketRef.current.emit('student:test-status', {
            testId,
            studentId,
            status: 'submitted',
            data: response.result
          });
        }

        toast.success('Test submitted successfully!');
        
        // Exit fullscreen
        fullscreenProtection.exitFullscreen();
        
        // Stop all streams
        stopAllStreams();

        // Redirect to results page
        setTimeout(() => {
          navigate(`/student/test/${testId}/result`, { 
            state: { result: response.result } 
          });
        }, 2000);
      } else {
        throw new Error(response?.message || 'Failed to submit test');
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Failed to submit test');
      console.error('Submit error:', error);
    } finally {
      setSubmitting(false);
    }
  };

  const stopAllStreams = () => {
    // Stop WebRTC streams
    webrtc.stopStreaming('screen');
    webrtc.stopStreaming('webcam');
    
    // Stop local streams
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach(track => track.stop());
      screenStreamRef.current = null;
    }
    if (webcamStreamRef.current) {
      webcamStreamRef.current.getTracks().forEach(track => track.stop());
      webcamStreamRef.current = null;
    }
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach(track => track.stop());
      audioStreamRef.current = null;
    }
  };

  const formatTime = (seconds) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  if (loading && step === 2) {
    return (
      <div className="test-loading">
        <div className="loading-spinner"></div>
        <p>Loading test...</p>
      </div>
    );
  }

  if (step === 1) {
    return (
      <div className="permissions-screen">
        <div className="permissions-container">
          <h1>Test Permissions Required</h1>
          <p className="permissions-subtitle">
            To ensure academic integrity, we need the following permissions:
          </p>

          <div className="permissions-list">
            <div className={`permission-item ${permissions.camera ? 'granted' : ''}`}>
              <div className="permission-icon">📹</div>
              <div className="permission-info">
                <h3>Camera Access</h3>
                <p>Required for video monitoring during the test</p>
                <span className="permission-status">
                  {permissions.camera ? '✓ Granted' : 'Pending'}
                </span>
              </div>
            </div>

            <div className={`permission-item ${permissions.microphone ? 'granted' : ''}`}>
              <div className="permission-icon">🎤</div>
              <div className="permission-info">
                <h3>Microphone Access</h3>
                <p>Required for audio monitoring during the test</p>
                <span className="permission-status">
                  {permissions.microphone ? '✓ Granted' : 'Pending'}
                </span>
              </div>
            </div>

            <div className={`permission-item ${permissions.screen ? 'granted' : ''}`}>
              <div className="permission-icon">🖥️</div>
              <div className="permission-info">
                <h3>Screen Sharing</h3>
                <p>Required for real-time screen monitoring</p>
                <span className="permission-status">
                  {permissions.screen ? '✓ Active' : 'Pending'}
                </span>
              </div>
            </div>
          </div>

          <div className="permission-videos">
            {permissions.camera && (
              <div className="video-preview">
                <h4>Camera Preview</h4>
                <video
                  ref={webcamVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className="preview-video"
                />
              </div>
            )}
            {permissions.screen && (
              <div className="video-preview">
                <h4>Screen Share Preview</h4>
                <video
                  ref={screenVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className="preview-video"
                />
              </div>
            )}
          </div>

          <button
            className="btn-primary permission-btn"
            onClick={requestPermissions}
            disabled={permissions.camera && permissions.microphone && permissions.screen}
          >
            {permissions.camera && permissions.microphone && permissions.screen
              ? 'All Permissions Granted - Starting Test...'
              : 'Grant Permissions'}
          </button>

          {permissions.camera && permissions.microphone && permissions.screen && (
            <p className="permission-note">
              All permissions granted! Loading test...
            </p>
          )}
        </div>
      </div>
    );
  }

  if (!testData || questions.length === 0) {
    return (
      <div className="test-error">
        <p>No test data available</p>
        <button onClick={() => navigate('/student/dashboard')}>Back to Dashboard</button>
      </div>
    );
  }

  const currentQ = questions[currentQuestion];
  const totalQuestions = questions.length;
  const answeredCount = Object.keys(answers).length;

  return (
    <div className="test-taking-container" ref={fullscreenProtection.containerRef}>
      {/* Violation Warning Overlay */}
      {fullscreenProtection.showWarning && (
        <ViolationWarning
          message={fullscreenProtection.warningMessage}
          violationCount={fullscreenProtection.violationCount}
          maxViolations={fullscreenProtection.MAX_VIOLATIONS}
        />
      )}
      <header className="test-header">
        <div className="test-header-content">
          <h2>{testData.title}</h2>
          <div className="test-timer">
            <span className={`timer ${timeRemaining < 300 ? 'warning' : ''}`}>
              ⏱️ {formatTime(timeRemaining)}
            </span>
          </div>
        </div>
        <div className="test-progress">
          <span>Question {currentQuestion + 1} of {totalQuestions}</span>
          <span>Answered: {answeredCount}/{totalQuestions}</span>
        </div>
      </header>

      <div className="test-content">
        <div className="test-main">
          <div className="question-container">
            <div className="question-header">
              <span className="question-number">Q{currentQuestion + 1}</span>
              <span className="question-marks">{currentQ.marks} mark(s)</span>
            </div>
            <div className="question-text">
              {currentQ.questionText}
            </div>
            <div className="options-container">
              {currentQ.options.map((option) => (
                <label
                  key={option.optionId}
                  className={`option-item ${
                    answers[currentQ.questionNumber] === option.optionId ? 'selected' : ''
                  }`}
                >
                  <input
                    type="radio"
                    name={`question-${currentQ.questionNumber}`}
                    value={option.optionId}
                    checked={answers[currentQ.questionNumber] === option.optionId}
                    onChange={() => handleAnswerChange(currentQ.questionNumber, option.optionId)}
                  />
                  <span className="option-text">{option.text}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="test-navigation">
            <button
              className="btn-secondary"
              onClick={() => setCurrentQuestion(Math.max(0, currentQuestion - 1))}
              disabled={currentQuestion === 0}
            >
              ← Previous
            </button>
            <button
              className="btn-primary"
              onClick={() => setCurrentQuestion(Math.min(totalQuestions - 1, currentQuestion + 1))}
              disabled={currentQuestion === totalQuestions - 1}
            >
              Next →
            </button>
          </div>
        </div>

        <div className="test-sidebar">
          <div className="questions-list">
            <h3>Questions</h3>
            <div className="questions-grid">
              {questions.map((q, idx) => (
                <button
                  key={q.questionNumber}
                  className={`question-btn ${
                    answers[q.questionNumber] ? 'answered' : ''
                  } ${idx === currentQuestion ? 'current' : ''}`}
                  onClick={() => setCurrentQuestion(idx)}
                >
                  {q.questionNumber}
                </button>
              ))}
            </div>
          </div>

          <div className="test-summary">
            <div className="summary-item">
              <span>Total Questions:</span>
              <span>{totalQuestions}</span>
            </div>
            <div className="summary-item">
              <span>Answered:</span>
              <span>{answeredCount}</span>
            </div>
            <div className="summary-item">
              <span>Unanswered:</span>
              <span>{totalQuestions - answeredCount}</span>
            </div>
          </div>

          <button
            className="btn-submit"
            onClick={handleSubmit}
            disabled={submitting}
          >
            {submitting ? 'Submitting...' : 'Submit Test'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default TestTaking;

