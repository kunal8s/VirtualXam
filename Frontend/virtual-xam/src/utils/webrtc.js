// WebRTC utility for production-level video calling
// Similar to WhatsApp, Zoom, Google Meet implementation

const ICE_SERVERS = {
  iceServers: [
    // Free STUN servers (for NAT traversal)
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun3.l.google.com:19302' },
    { urls: 'stun:stun4.l.google.com:19302' },
    // Additional STUN servers for better connectivity
    { urls: 'stun:stun.stunprotocol.org:3478' },
    { urls: 'stun:stun.voiparound.com' },
    { urls: 'stun:stun.voipbuster.com' },
    { urls: 'stun:stun.voipstunt.com' },
    { urls: 'stun:stun.voxgratia.org' },
    // TURN servers (for strict NATs - you can add your own TURN server here)
    // { urls: 'turn:your-turn-server.com:3478', username: 'user', credential: 'pass' }
  ],
  iceCandidatePoolSize: 10
};

// Video constraints with adaptive quality
const getVideoConstraints = (quality = 'high') => {
  const constraints = {
    low: {
      width: { ideal: 320 },
      height: { ideal: 240 },
      frameRate: { ideal: 15, max: 20 }
    },
    medium: {
      width: { ideal: 640 },
      height: { ideal: 480 },
      frameRate: { ideal: 24, max: 30 }
    },
    high: {
      width: { ideal: 1280 },
      height: { ideal: 720 },
      frameRate: { ideal: 30, max: 30 }
    }
  };
  return constraints[quality] || constraints.medium;
};

// Audio constraints
const getAudioConstraints = () => ({
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
  sampleRate: 48000,
  channelCount: 1
});

// Create RTCPeerConnection with optimized settings
export const createPeerConnection = (onIceCandidate, onTrack, onConnectionStateChange) => {
  const pc = new RTCPeerConnection(ICE_SERVERS);

  // Handle ICE candidates
  pc.onicecandidate = (event) => {
    if (event.candidate && onIceCandidate) {
      onIceCandidate(event.candidate);
    }
  };

  // Handle incoming tracks (video/audio)
  pc.ontrack = (event) => {
    if (onTrack) {
      onTrack(event.streams[0] || event.track);
    }
  };

  // Monitor connection state
  pc.onconnectionstatechange = () => {
    if (onConnectionStateChange) {
      onConnectionStateChange(pc.connectionState);
    }
  };

  // Handle ICE connection state
  pc.oniceconnectionstatechange = () => {
    console.log('ICE connection state:', pc.iceConnectionState);
  };

  // Handle ICE gathering state
  pc.onicegatheringstatechange = () => {
    console.log('ICE gathering state:', pc.iceGatheringState);
  };

  return pc;
};

// Add local stream to peer connection
export const addLocalStream = async (pc, stream, isScreenShare = false) => {
  if (!stream) return;

  stream.getTracks().forEach(track => {
    if (track.kind === 'video') {
      // Optimize video track settings
      const sender = pc.getSenders().find(s => 
        s.track && s.track.kind === 'video'
      );
      
      if (sender && sender.track) {
        // Apply constraints for screen share (lower bitrate)
        if (isScreenShare) {
          const params = sender.getParameters();
          if (params.encodings && params.encodings[0]) {
            params.encodings[0].maxBitrate = 2000000; // 2 Mbps for screen
            params.encodings[0].maxFramerate = 30;
          }
          sender.setParameters(params);
        } else {
          // Webcam - adaptive bitrate
          const params = sender.getParameters();
          if (params.encodings && params.encodings[0]) {
            params.encodings[0].maxBitrate = 1500000; // 1.5 Mbps for webcam
            params.encodings[0].maxFramerate = 30;
            params.encodings[0].scaleResolutionDownBy = 1;
          }
          sender.setParameters(params);
        }
      }
    }
    
    pc.addTrack(track, stream);
  });
};

// Create offer for peer connection
export const createOffer = async (pc) => {
  try {
    const offer = await pc.createOffer({
      offerToReceiveAudio: true,
      offerToReceiveVideo: true
    });
    
    await pc.setLocalDescription(offer);
    return offer;
  } catch (error) {
    console.error('Error creating offer:', error);
    throw error;
  }
};

// Create answer for peer connection
export const createAnswer = async (pc, offer) => {
  try {
    await pc.setRemoteDescription(new RTCSessionDescription(offer));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    return answer;
  } catch (error) {
    console.error('Error creating answer:', error);
    throw error;
  }
};

// Set remote description
export const setRemoteDescription = async (pc, description) => {
  try {
    await pc.setRemoteDescription(new RTCSessionDescription(description));
  } catch (error) {
    console.error('Error setting remote description:', error);
    throw error;
  }
};

// Add ICE candidate
export const addIceCandidate = async (pc, candidate) => {
  try {
    await pc.addIceCandidate(new RTCIceCandidate(candidate));
  } catch (error) {
    console.error('Error adding ICE candidate:', error);
    // Don't throw - some candidates may fail, which is normal
  }
};

// Get user media with optimized settings
export const getUserMedia = async (constraints = {}) => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: constraints.video || getVideoConstraints('high'),
      audio: constraints.audio !== false ? getAudioConstraints() : false
    });
    return stream;
  } catch (error) {
    console.error('Error getting user media:', error);
    throw error;
  }
};

// Get display media (screen share) with optimized settings
export const getDisplayMedia = async () => {
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: {
        cursor: 'always',
        width: { ideal: 1920 },
        height: { ideal: 1080 },
        frameRate: { ideal: 30, max: 30 }
      },
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      }
    });
    return stream;
  } catch (error) {
    console.error('Error getting display media:', error);
    throw error;
  }
};

// Adaptive bitrate control based on network conditions
export const adaptBitrate = (pc, quality) => {
  const senders = pc.getSenders();
  senders.forEach(sender => {
    if (sender.track && sender.track.kind === 'video') {
      const params = sender.getParameters();
      if (params.encodings && params.encodings[0]) {
        const bitrates = {
          low: 300000,      // 300 kbps
          medium: 800000,   // 800 kbps
          high: 2000000     // 2 Mbps
        };
        
        params.encodings[0].maxBitrate = bitrates[quality] || bitrates.medium;
        sender.setParameters(params).catch(err => {
          console.error('Error setting bitrate:', err);
        });
      }
    }
  });
};

// Monitor connection quality
export const monitorConnectionQuality = (pc, callback) => {
  if (!pc.getStats) return;

  const statsInterval = setInterval(async () => {
    try {
      const stats = await pc.getStats();
      let videoStats = null;
      let audioStats = null;

      stats.forEach(report => {
        if (report.type === 'outbound-rtp' && report.mediaType === 'video') {
          videoStats = {
            bytesSent: report.bytesSent,
            packetsSent: report.packetsSent,
            packetsLost: report.packetsLost || 0,
            framesEncoded: report.framesEncoded,
            frameWidth: report.frameWidth,
            frameHeight: report.frameHeight,
            framesPerSecond: report.framesPerSecond
          };
        }
        if (report.type === 'inbound-rtp' && report.mediaType === 'video') {
          videoStats = {
            bytesReceived: report.bytesReceived,
            packetsReceived: report.packetsReceived,
            packetsLost: report.packetsLost || 0,
            framesDecoded: report.framesDecoded,
            frameWidth: report.frameWidth,
            frameHeight: report.frameHeight,
            framesPerSecond: report.framesPerSecond
          };
        }
        if (report.type === 'outbound-rtp' && report.mediaType === 'audio') {
          audioStats = {
            bytesSent: report.bytesSent,
            packetsSent: report.packetsSent,
            packetsLost: report.packetsLost || 0
          };
        }
      });

      if (callback) {
        callback({
          video: videoStats,
          audio: audioStats,
          connectionState: pc.connectionState,
          iceConnectionState: pc.iceConnectionState
        });
      }
    } catch (error) {
      console.error('Error getting stats:', error);
    }
  }, 5000); // Check every 5 seconds

  return () => clearInterval(statsInterval);
};

// Close peer connection and cleanup
export const closePeerConnection = (pc) => {
  if (pc) {
    pc.getSenders().forEach(sender => {
      if (sender.track) {
        sender.track.stop();
      }
    });
    pc.getReceivers().forEach(receiver => {
      if (receiver.track) {
        receiver.track.stop();
      }
    });
    pc.close();
  }
};

// Stop all tracks in a stream
export const stopStream = (stream) => {
  if (stream) {
    stream.getTracks().forEach(track => track.stop());
  }
};

export default {
  createPeerConnection,
  addLocalStream,
  createOffer,
  createAnswer,
  setRemoteDescription,
  addIceCandidate,
  getUserMedia,
  getDisplayMedia,
  adaptBitrate,
  monitorConnectionQuality,
  closePeerConnection,
  stopStream,
  getVideoConstraints,
  getAudioConstraints
};


