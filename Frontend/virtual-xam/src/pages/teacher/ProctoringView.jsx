import { useState, useEffect, useRef } from 'react';
import teacherAPI from '../../api/teacher.api';
import { connectSocket, getSocket, disconnectSocket } from '../../utils/socket';
import { getStoredUser, getUserId } from '../../utils/auth';
import { toast } from '../../components/Toast';
import { useWebRTCReceiver } from '../../hooks/useWebRTCReceiver';
import './ProctoringView.css';

const ProctoringView = ({ testId, onClose }) => {
  const [testDetails, setTestDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [activeStudents, setActiveStudents] = useState(new Map());
  const [screenStreams, setScreenStreams] = useState(new Map()); // Map<studentId, MediaStream>
  const [webcamStreams, setWebcamStreams] = useState(new Map()); // Map<studentId, MediaStream>
  const [messages, setMessages] = useState([]);
  const socketRef = useRef(null);
  const screenVideoRefs = useRef(new Map());
  const webcamVideoRefs = useRef(new Map());

  const [socketReady, setSocketReady] = useState(false);

  // Initialize WebRTC receiver hook
  const webrtc = useWebRTCReceiver(
    socketReady ? socketRef.current : null,
    testId,
    getUserId(),
    (studentId, streamType, stream) => {
      // Handle incoming stream
      if (streamType === 'screen') {
        setScreenStreams(prev => {
          const newMap = new Map(prev);
          newMap.set(studentId, stream);
          return newMap;
        });
        
        // Update video element
        const videoRef = screenVideoRefs.current.get(studentId);
        if (videoRef) {
          videoRef.srcObject = stream;
        }
      } else if (streamType === 'webcam') {
        setWebcamStreams(prev => {
          const newMap = new Map(prev);
          newMap.set(studentId, stream);
          return newMap;
        });
        
        // Update video element
        const videoRef = webcamVideoRefs.current.get(studentId);
        if (videoRef) {
          videoRef.srcObject = stream;
        }
      }
    }
  );

  useEffect(() => {
    fetchTestDetails();
    
    // Connect socket
    try {
      const user = getStoredUser();
      socketRef.current = connectSocket(user);
      
      socketRef.current.on('connect', () => {
        setSocketReady(true);
        setupSocketListeners();
        
        // Join test room as teacher
        const teacherId = getUserId();
        socketRef.current.emit('teacher:join-test', {
          testId,
          teacherId
        });
      });
    } catch (error) {
      console.error('Socket connection error:', error);
      toast.error('Failed to connect to monitoring server');
    }
    
    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, [testId]);

  const setupSocketListeners = () => {
    if (!socketRef.current) return;

    // Student joined
    socketRef.current.on('student:joined', ({ studentId, socketId }) => {
      console.log('Student joined:', studentId);
      setActiveStudents(prev => {
        const newMap = new Map(prev);
        newMap.set(studentId, { socketId, joinedAt: new Date() });
        return newMap;
      });
      toast.info(`Student ${studentId} started the test`);
      
      // Request streams from student
      setTimeout(() => {
        webrtc.requestStream(studentId, 'screen');
        webrtc.requestStream(studentId, 'webcam');
      }, 1000);
    });

    // Student left
    socketRef.current.on('student:left', ({ studentId }) => {
      console.log('Student left:', studentId);
      setActiveStudents(prev => {
        const newMap = new Map(prev);
        newMap.delete(studentId);
        return newMap;
      });
      
      // Stop receiving streams
      webrtc.stopReceiving(studentId, 'screen');
      webrtc.stopReceiving(studentId, 'webcam');
      
      setScreenStreams(prev => {
        const newMap = new Map(prev);
        newMap.delete(studentId);
        return newMap;
      });
      setWebcamStreams(prev => {
        const newMap = new Map(prev);
        newMap.delete(studentId);
        return newMap;
      });
    });


    // Student status updates
    socketRef.current.on('teacher:student-status', ({ studentId, status, data }) => {
      console.log('Student status:', studentId, status, data);
      if (status === 'submitted') {
        toast.success(`Student ${studentId} submitted the test`);
      }
    });

    // Student message
    socketRef.current.on('teacher:student-message', ({ studentId, message, timestamp }) => {
      setMessages(prev => [...prev, {
        from: studentId,
        message,
        timestamp,
        type: 'student'
      }]);
      toast.info(`Message from student: ${message}`);
    });
  };

  const sendMessage = (message) => {
    if (!socketRef.current || !selectedStudent) return;
    
    socketRef.current.emit('teacher:message-student', {
      testId,
      studentId: selectedStudent.id,
      message
    });

    setMessages(prev => [...prev, {
      to: selectedStudent.id,
      message,
      timestamp: new Date().toISOString(),
      type: 'teacher'
    }]);
  };

  const fetchTestDetails = async () => {
    try {
      const response = await teacherAPI.getTestDetails(testId);
      if (response.success) {
        setTestDetails(response.test);
      }
    } catch (error) {
      console.error('Error fetching test details:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="proctoring-overlay">
        <div className="proctoring-modal">
          <div className="loading">Loading test details...</div>
        </div>
      </div>
    );
  }

  if (!testDetails) {
    return (
      <div className="proctoring-overlay">
        <div className="proctoring-modal">
          <div className="error-message">Failed to load test details</div>
          <button className="btn-primary" onClick={onClose}>Close</button>
        </div>
      </div>
    );
  }

  return (
    <div className="proctoring-overlay">
      <div className="proctoring-modal">
        <div className="proctoring-header">
          <div>
            <h2>Proctoring: {testDetails.title}</h2>
            <p className="test-info">
              {testDetails.studentCount || 0} Student(s) | 
              Duration: {testDetails.durationMinutes} minutes
            </p>
          </div>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>

        <div className="proctoring-content">
          <div className="students-panel">
            <h3>Students ({testDetails.students?.length || 0})</h3>
            <div className="students-list-proctoring">
              {testDetails.students && testDetails.students.length > 0 ? (
                testDetails.students.map((student) => (
                  <div
                    key={student.id}
                    className={`student-card-proctoring ${
                      selectedStudent?.id === student.id ? 'selected' : ''
                    }`}
                    onClick={() => setSelectedStudent(student)}
                  >
                    <div className="student-avatar-proctoring">
                      {student.name?.charAt(0).toUpperCase() || 'S'}
                    </div>
                    <div className="student-info-proctoring">
                      <div className="student-name-proctoring">{student.name}</div>
                      <div className="student-email-proctoring">{student.email}</div>
                      <div className="student-status">
                        <span className={`status-indicator ${activeStudents.has(student.id) ? 'active' : 'inactive'}`}></span>
                        {activeStudents.has(student.id) ? 'Active' : 'Not Started'}
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="no-students">No students assigned to this test</div>
              )}
            </div>
          </div>

          <div className="monitoring-panel">
            {selectedStudent ? (
              <div className="monitoring-view">
                <h3>Monitoring: {selectedStudent.name}</h3>
                <div className="monitoring-features">
                  <div className="feature-section">
                    <h4>Screen Share {screenStreams.has(selectedStudent.id) && <span className="live-badge">LIVE</span>}</h4>
                    <div className="screen-preview">
                      {screenStreams.has(selectedStudent.id) ? (
                        <video
                          ref={el => {
                            if (el) screenVideoRefs.current.set(selectedStudent.id, el);
                          }}
                          autoPlay
                          playsInline
                          muted
                          style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                        />
                      ) : (
                        <p>Waiting for student to start screen sharing...</p>
                      )}
                    </div>
                  </div>
                  
                  <div className="feature-section">
                    <h4>Webcam Feed {webcamStreams.has(selectedStudent.id) && <span className="live-badge">LIVE</span>}</h4>
                    <div className="webcam-preview">
                      {webcamStreams.has(selectedStudent.id) ? (
                        <video
                          ref={el => {
                            if (el) webcamVideoRefs.current.set(selectedStudent.id, el);
                          }}
                          autoPlay
                          playsInline
                          muted
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      ) : (
                        <p>Waiting for student to enable webcam...</p>
                      )}
                    </div>
                  </div>

                  <div className="feature-section">
                    <h4>Chat</h4>
                    <div className="chat-container">
                      <div className="chat-messages">
                        {messages.filter(m => m.from === selectedStudent.id).length > 0 ? (
                          messages
                            .filter(m => m.from === selectedStudent.id)
                            .map((msg, idx) => (
                              <div key={idx} className={`chat-message ${msg.type}`}>
                                <div className="message-text">{msg.message}</div>
                                <div className="message-time">
                                  {new Date(msg.timestamp).toLocaleTimeString()}
                                </div>
                              </div>
                            ))
                        ) : (
                          <p className="chat-placeholder">No messages yet</p>
                        )}
                      </div>
                      <div className="chat-input-container">
                        <input
                          type="text"
                          placeholder="Type a message..."
                          className="chat-input"
                          onKeyPress={(e) => {
                            if (e.key === 'Enter' && e.target.value.trim()) {
                              sendMessage(e.target.value);
                              e.target.value = '';
                            }
                          }}
                        />
                        <button 
                          className="send-btn"
                          onClick={(e) => {
                            const input = e.target.previousElementSibling;
                            if (input.value.trim()) {
                              sendMessage(input.value);
                              input.value = '';
                            }
                          }}
                        >
                          Send
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="feature-section">
                    <h4>Student Actions</h4>
                    <div className="action-buttons">
                      <button className="action-btn warning">Warn Student</button>
                      <button className="action-btn danger">Flag Suspicious Activity</button>
                      <button className="action-btn info">View Answers</button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="no-selection">
                <p>Select a student from the list to start proctoring</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProctoringView;

