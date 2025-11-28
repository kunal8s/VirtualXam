// Custom hook for WebRTC peer connections
import { useRef, useEffect, useCallback } from 'react';
import {
  createPeerConnection,
  addLocalStream,
  createOffer,
  createAnswer,
  setRemoteDescription,
  addIceCandidate,
  closePeerConnection,
  stopStream,
  monitorConnectionQuality
} from '../utils/webrtc';

export const useWebRTC = (socket, testId, studentId, onStreamReceived) => {
  const peerConnectionsRef = useRef(new Map()); // Map<streamType, RTCPeerConnection>
  const localStreamsRef = useRef(new Map()); // Map<streamType, MediaStream>
  const statsCleanupRef = useRef(new Map());

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      // Close all peer connections
      peerConnectionsRef.current.forEach((pc, streamType) => {
        closePeerConnection(pc);
      });
      peerConnectionsRef.current.clear();

      // Stop all local streams
      localStreamsRef.current.forEach((stream, streamType) => {
        stopStream(stream);
      });
      localStreamsRef.current.clear();

      // Clear stats monitoring
      statsCleanupRef.current.forEach(cleanup => cleanup());
      statsCleanupRef.current.clear();
    };
  }, []);

  // Setup WebRTC signaling listeners
  useEffect(() => {
    if (!socket) return;

    // Handle answer from teacher
    const handleAnswer = async ({ studentId: targetStudentId, answer, streamType }) => {
      if (targetStudentId !== studentId) return;

      const pc = peerConnectionsRef.current.get(streamType);
      if (pc && answer) {
        try {
          await setRemoteDescription(pc, answer);
        } catch (error) {
          console.error('Error setting remote description:', error);
        }
      }
    };

    // Handle ICE candidate from teacher
    const handleIceCandidate = async ({ studentId: targetStudentId, candidate, streamType }) => {
      if (targetStudentId !== studentId) return;

      const pc = peerConnectionsRef.current.get(streamType);
      if (pc && candidate) {
        try {
          await addIceCandidate(pc, candidate);
        } catch (error) {
          console.error('Error adding ICE candidate:', error);
        }
      }
    };

    // Handle teacher request for stream
    const handleStreamRequest = ({ studentId: targetStudentId, streamType }) => {
      if (targetStudentId !== studentId) return;
      // Teacher is requesting stream - initiate offer if we have the stream
      const stream = localStreamsRef.current.get(streamType);
      if (stream) {
        initiateConnection(streamType, stream);
      }
    };

    socket.on('webrtc:answer', handleAnswer);
    socket.on('webrtc:ice-candidate', handleIceCandidate);
    socket.on('student:request-stream', handleStreamRequest);

    return () => {
      socket.off('webrtc:answer', handleAnswer);
      socket.off('webrtc:ice-candidate', handleIceCandidate);
      socket.off('student:request-stream', handleStreamRequest);
    };
  }, [socket, studentId]);

  // Initiate WebRTC connection
  const initiateConnection = useCallback(async (streamType, stream) => {
    if (!socket || !socket.connected) {
      console.error('Socket not connected');
      return;
    }

    try {
      // Create peer connection
      const pc = createPeerConnection(
        (candidate) => {
          // Send ICE candidate to teacher
          socket.emit('webrtc:ice-candidate', {
            testId,
            studentId,
            candidate,
            streamType
          });
        },
        (remoteStream) => {
          // Handle incoming stream (shouldn't happen for student, but just in case)
          if (onStreamReceived) {
            onStreamReceived(streamType, remoteStream);
          }
        },
        (state) => {
          console.log(`Connection state (${streamType}):`, state);
          if (state === 'failed' || state === 'disconnected') {
            // Attempt to reconnect
            setTimeout(() => {
              const stream = localStreamsRef.current.get(streamType);
              if (stream) {
                initiateConnection(streamType, stream);
              }
            }, 2000);
          }
        }
      );

      // Add local stream
      await addLocalStream(pc, stream, streamType === 'screen');

      // Create and send offer
      const offer = await createOffer(pc);
      socket.emit('webrtc:offer', {
        testId,
        studentId,
        offer,
        streamType
      });

      // Store peer connection
      peerConnectionsRef.current.set(streamType, pc);

      // Monitor connection quality
      const cleanup = monitorConnectionQuality(pc, (stats) => {
        // Log stats for debugging (can be used for UI indicators)
        if (stats.connectionState === 'connected') {
          console.log(`Connection quality (${streamType}):`, stats);
        }
      });
      statsCleanupRef.current.set(streamType, cleanup);

    } catch (error) {
      console.error(`Error initiating WebRTC connection (${streamType}):`, error);
    }
  }, [socket, testId, studentId, onStreamReceived]);

  // Start streaming
  const startStreaming = useCallback(async (streamType, stream) => {
    // Store stream
    localStreamsRef.current.set(streamType, stream);

    // Initiate connection
    await initiateConnection(streamType, stream);
  }, [initiateConnection]);

  // Stop streaming
  const stopStreaming = useCallback((streamType) => {
    // Close peer connection
    const pc = peerConnectionsRef.current.get(streamType);
    if (pc) {
      closePeerConnection(pc);
      peerConnectionsRef.current.delete(streamType);
    }

    // Stop local stream
    const stream = localStreamsRef.current.get(streamType);
    if (stream) {
      stopStream(stream);
      localStreamsRef.current.delete(streamType);
    }

    // Cleanup stats
    const cleanup = statsCleanupRef.current.get(streamType);
    if (cleanup) {
      cleanup();
      statsCleanupRef.current.delete(streamType);
    }
  }, []);

  // Replace stream (e.g., when screen share is restarted)
  const replaceStream = useCallback(async (streamType, newStream) => {
    // Stop old stream
    stopStreaming(streamType);

    // Start new stream
    await startStreaming(streamType, newStream);
  }, [stopStreaming, startStreaming]);

  return {
    startStreaming,
    stopStreaming,
    replaceStream,
    getLocalStream: (streamType) => localStreamsRef.current.get(streamType)
  };
};


