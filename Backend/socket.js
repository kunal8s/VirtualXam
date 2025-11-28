import { Server } from 'socket.io';

let io;

export const initializeSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: process.env.FRONTEND_URL || "http://localhost:5173",
      methods: ["GET", "POST"],
      credentials: true
    },
    transports: ['websocket', 'polling']
  });

  io.on('connection', (socket) => {
    console.log(`✅ Client connected: ${socket.id}`);

    // Student joins test session
    socket.on('student:join-test', ({ testId, studentId }) => {
      const room = `test:${testId}`;
      socket.join(room);
      socket.testId = testId;
      socket.studentId = studentId;
      socket.role = 'student';
      
      console.log(`📝 Student ${studentId} joined test ${testId}`);
      
      // Notify teachers in this test
      socket.to(room).emit('student:joined', {
        studentId,
        testId,
        socketId: socket.id
      });
    });

    // Teacher joins test session for monitoring
    socket.on('teacher:join-test', ({ testId, teacherId }) => {
      const room = `test:${testId}`;
      socket.join(room);
      socket.testId = testId;
      socket.teacherId = teacherId;
      socket.role = 'teacher';
      
      console.log(`👨‍🏫 Teacher ${teacherId} joined test ${testId}`);
    });

    // WebRTC Signaling - Student offers connection
    socket.on('webrtc:offer', ({ testId, studentId, offer, streamType }) => {
      const room = `test:${testId}`;
      // Forward offer to teachers
      socket.to(room).emit('webrtc:offer', {
        studentId,
        offer,
        streamType, // 'screen' or 'webcam'
        socketId: socket.id
      });
    });

    // WebRTC Signaling - Teacher answers
    socket.on('webrtc:answer', ({ testId, studentId, answer, streamType }) => {
      const room = `test:${testId}`;
      // Forward answer to specific student
      io.to(room).emit('webrtc:answer', {
        studentId,
        answer,
        streamType,
        socketId: socket.id
      });
    });

    // WebRTC Signaling - ICE candidates
    socket.on('webrtc:ice-candidate', ({ testId, studentId, candidate, streamType }) => {
      const room = `test:${testId}`;
      // Forward ICE candidate
      socket.to(room).emit('webrtc:ice-candidate', {
        studentId,
        candidate,
        streamType,
        socketId: socket.id
      });
    });

    // Teacher requests student stream
    socket.on('teacher:request-stream', ({ testId, studentId, streamType }) => {
      const room = `test:${testId}`;
      io.to(room).emit('student:request-stream', {
        studentId,
        streamType,
        teacherId: socket.teacherId
      });
    });

    // Student test status updates
    socket.on('student:test-status', ({ testId, studentId, status, data }) => {
      const room = `test:${testId}`;
      socket.to(room).emit('teacher:student-status', {
        studentId,
        status, // 'started', 'question-answered', 'submitted', etc.
        data,
        timestamp: new Date().toISOString()
      });
    });

    // Teacher sends message to student
    socket.on('teacher:message-student', ({ testId, studentId, message }) => {
      const room = `test:${testId}`;
      io.to(room).emit('student:teacher-message', {
        studentId,
        message,
        timestamp: new Date().toISOString()
      });
    });

    // Student sends message to teacher
    socket.on('student:message-teacher', ({ testId, message }) => {
      const room = `test:${testId}`;
      socket.to(room).emit('teacher:student-message', {
        studentId: socket.studentId,
        message,
        timestamp: new Date().toISOString()
      });
    });

    // Handle disconnection
    socket.on('disconnect', () => {
      console.log(`❌ Client disconnected: ${socket.id}`);
      
      if (socket.testId && socket.studentId) {
        const room = `test:${socket.testId}`;
        socket.to(room).emit('student:left', {
          studentId: socket.studentId,
          testId: socket.testId
        });
      }
    });

    // Error handling
    socket.on('error', (error) => {
      console.error(`🔥 Socket error for ${socket.id}:`, error);
    });
  });

  return io;
};

export const getIO = () => {
  if (!io) {
    throw new Error('Socket.IO not initialized');
  }
  return io;
};


