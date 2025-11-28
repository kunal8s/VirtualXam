// Custom hook for WebRTC peer connections (Teacher/Receiver side)
import { useRef, useEffect, useCallback } from 'react';
import {
  createPeerConnection,
  createAnswer,
  setRemoteDescription,
  addIceCandidate,
  closePeerConnection,
  monitorConnectionQuality
} from '../utils/webrtc';

export const useWebRTCReceiver = (socket, testId, teacherId, onStreamReceived) => {
  const peerConnectionsRef = useRef(new Map()); // Map<studentId_streamType, RTCPeerConnection>
  const remoteStreamsRef = useRef(new Map()); // Map<studentId_streamType, MediaStream>
  const statsCleanupRef = useRef(new Map());

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      // Close all peer connections
      peerConnectionsRef.current.forEach((pc, key) => {
        closePeerConnection(pc);
      });
      peerConnectionsRef.current.clear();

      // Stop all remote streams
      remoteStreamsRef.current.forEach((stream, key) => {
        stream.getTracks().forEach(track => track.stop());
      });
      remoteStreamsRef.current.clear();

      // Clear stats monitoring
      statsCleanupRef.current.forEach(cleanup => cleanup());
      statsCleanupRef.current.clear();
    };
  }, []);

  // Setup WebRTC signaling listeners
  useEffect(() => {
    if (!socket) return;

    // Handle offer from student
    const handleOffer = async ({ studentId, offer, streamType }) => {
      const connectionKey = `${studentId}_${streamType}`;
      
      try {
        // Create peer connection
        const pc = createPeerConnection(
          (candidate) => {
            // Send ICE candidate to student
            socket.emit('webrtc:ice-candidate', {
              testId,
              studentId,
              candidate,
              streamType
            });
          },
          (remoteStream) => {
            // Handle incoming stream
            remoteStreamsRef.current.set(connectionKey, remoteStream);
            if (onStreamReceived) {
              onStreamReceived(studentId, streamType, remoteStream);
            }
          },
          (state) => {
            console.log(`Connection state (${connectionKey}):`, state);
            if (state === 'failed' || state === 'disconnected') {
              // Cleanup failed connection
              const pc = peerConnectionsRef.current.get(connectionKey);
              if (pc) {
                closePeerConnection(pc);
                peerConnectionsRef.current.delete(connectionKey);
              }
              const stream = remoteStreamsRef.current.get(connectionKey);
              if (stream) {
                stream.getTracks().forEach(track => track.stop());
                remoteStreamsRef.current.delete(connectionKey);
              }
            }
          }
        );

        // Set remote description (offer)
        await setRemoteDescription(pc, offer);

        // Create and send answer
        const answer = await createAnswer(pc, offer);
        socket.emit('webrtc:answer', {
          testId,
          studentId,
          answer,
          streamType
        });

        // Store peer connection
        peerConnectionsRef.current.set(connectionKey, pc);

        // Monitor connection quality
        const cleanup = monitorConnectionQuality(pc, (stats) => {
          if (stats.connectionState === 'connected') {
            console.log(`Connection quality (${connectionKey}):`, stats);
          }
        });
        statsCleanupRef.current.set(connectionKey, cleanup);

      } catch (error) {
        console.error(`Error handling offer (${connectionKey}):`, error);
      }
    };

    // Handle ICE candidate from student
    const handleIceCandidate = async ({ studentId, candidate, streamType }) => {
      const connectionKey = `${studentId}_${streamType}`;
      const pc = peerConnectionsRef.current.get(connectionKey);
      if (pc && candidate) {
        try {
          await addIceCandidate(pc, candidate);
        } catch (error) {
          console.error('Error adding ICE candidate:', error);
        }
      }
    };

    socket.on('webrtc:offer', handleOffer);
    socket.on('webrtc:ice-candidate', handleIceCandidate);

    return () => {
      socket.off('webrtc:offer', handleOffer);
      socket.off('webrtc:ice-candidate', handleIceCandidate);
    };
  }, [socket, testId, teacherId, onStreamReceived]);

  // Request stream from student
  const requestStream = useCallback((studentId, streamType) => {
    if (socket && socket.connected) {
      socket.emit('teacher:request-stream', {
        testId,
        studentId,
        streamType
      });
    }
  }, [socket, testId]);

  // Stop receiving stream
  const stopReceiving = useCallback((studentId, streamType) => {
    const connectionKey = `${studentId}_${streamType}`;
    
    // Close peer connection
    const pc = peerConnectionsRef.current.get(connectionKey);
    if (pc) {
      closePeerConnection(pc);
      peerConnectionsRef.current.delete(connectionKey);
    }

    // Stop remote stream
    const stream = remoteStreamsRef.current.get(connectionKey);
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      remoteStreamsRef.current.delete(connectionKey);
    }

    // Cleanup stats
    const cleanup = statsCleanupRef.current.get(connectionKey);
    if (cleanup) {
      cleanup();
      statsCleanupRef.current.delete(connectionKey);
    }
  }, []);

  // Get remote stream
  const getRemoteStream = useCallback((studentId, streamType) => {
    const connectionKey = `${studentId}_${streamType}`;
    return remoteStreamsRef.current.get(connectionKey);
  }, []);

  return {
    requestStream,
    stopReceiving,
    getRemoteStream
  };
};


