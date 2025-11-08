import React, { useState, useEffect, useRef, useContext } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import io from 'socket.io-client';
import AuthContext from '../context/AuthContext';
import './Classroom.css';

const Classroom = () => {
  const { matchId } = useParams();
  const navigate = useNavigate();
  const { user, fetchUser } = useContext(AuthContext);
  const [classroom, setClassroom] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [whiteboardData, setWhiteboardData] = useState('');
  const [isVideoOn, setIsVideoOn] = useState(false);
  const [isAudioOn, setIsAudioOn] = useState(false);
  const [mediaError, setMediaError] = useState(null);
  const [permissionDenied, setPermissionDenied] = useState(false);
  
  const socketRef = useRef(null);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const peerConnectionRef = useRef(null);
  const canvasRef = useRef(null);
  const isDrawingRef = useRef(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    fetchClassroom();
    initializeSocket();

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
      if (peerConnectionRef.current) {
        peerConnectionRef.current.close();
      }
    };
  }, [matchId]);

  // Initialize whiteboard after canvas is ready and socket is connected
  useEffect(() => {
    const initWhiteboard = () => {
      if (canvasRef.current && socketRef.current && socketRef.current.connected) {
        initializeWhiteboard();
      }
    };

    // Try to initialize immediately
    initWhiteboard();

    // Also try after a short delay to ensure everything is ready
    const timeout = setTimeout(initWhiteboard, 500);

    return () => clearTimeout(timeout);
  }, [matchId, whiteboardData]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const fetchClassroom = async () => {
    try {
      const response = await axios.get(`/api/classrooms/match/${matchId}`);
      setClassroom(response.data);
      setMessages(response.data.messages || []);
      setWhiteboardData(response.data.whiteboardData || '');
    } catch (error) {
      console.error('Error fetching classroom:', error);
      if (error.response?.status === 404) {
        alert('Classroom not found. Please make sure the match is accepted.');
      } else if (error.response?.status === 403) {
        alert('You are not authorized to access this classroom.');
      } else {
        alert('Failed to load classroom. Please try again.');
      }
    }
  };

  const initializeSocket = () => {
    socketRef.current = io('http://localhost:5000');
    
    socketRef.current.on('connect', () => {
      console.log('Socket connected');
      socketRef.current.emit('join-classroom', matchId);
    });

    socketRef.current.on('whiteboard-update', (data) => {
      const userId = user?._id || user?.id;
      if (data.userId !== userId && data.whiteboardData) {
        loadWhiteboardData(data.whiteboardData);
      }
    });

    socketRef.current.on('new-message', (data) => {
      setMessages(prev => [...prev, data]);
    });

    socketRef.current.on('video-offer', async (data) => {
      await handleVideoOffer(data);
    });

    socketRef.current.on('video-answer', async (data) => {
      await handleVideoAnswer(data);
    });

    socketRef.current.on('ice-candidate', async (data) => {
      await handleIceCandidate(data);
    });
  };

  const initializeWhiteboard = () => {
    const canvas = canvasRef.current;
    if (!canvas || !socketRef.current) return;

    const ctx = canvas.getContext('2d');
    
    // Set canvas properties
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    let isDrawing = false;
    let lastX = 0;
    let lastY = 0;
    let updateTimeout = null;

    // Helper to get coordinates from event (mouse or touch)
    const getCoordinates = (e) => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      
      if (e.touches && e.touches.length > 0) {
        return {
          x: (e.touches[0].clientX - rect.left) * scaleX,
          y: (e.touches[0].clientY - rect.top) * scaleY
        };
      }
      return {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY
      };
    };

    const startDrawing = (e) => {
      e.preventDefault();
      isDrawing = true;
      const coords = getCoordinates(e);
      lastX = coords.x;
      lastY = coords.y;
    };

    const draw = (e) => {
      if (!isDrawing) return;
      e.preventDefault();
      
      const coords = getCoordinates(e);
      const currentX = coords.x;
      const currentY = coords.y;

      ctx.beginPath();
      ctx.moveTo(lastX, lastY);
      ctx.lineTo(currentX, currentY);
      ctx.stroke();

      lastX = currentX;
      lastY = currentY;

      // Throttle updates - send every 100ms instead of on every mousemove
      if (updateTimeout) {
        clearTimeout(updateTimeout);
      }
      
      updateTimeout = setTimeout(() => {
        if (socketRef.current && socketRef.current.connected) {
          const dataURL = canvas.toDataURL('image/png');
          const userId = user?._id || user?.id;
          socketRef.current.emit('whiteboard-draw', {
            classroomId: matchId,
            userId: userId,
            whiteboardData: dataURL
          });
        }
      }, 100);
    };

    const stopDrawing = (e) => {
      if (isDrawing) {
        e.preventDefault();
        isDrawing = false;
        
        // Send final update
        if (socketRef.current && socketRef.current.connected) {
          const dataURL = canvas.toDataURL('image/png');
          const userId = user?._id || user?.id;
          socketRef.current.emit('whiteboard-draw', {
            classroomId: matchId,
            userId: userId,
            whiteboardData: dataURL
          });
        }
      }
    };

    // Remove existing listeners if any
    canvas.removeEventListener('mousedown', startDrawing);
    canvas.removeEventListener('mousemove', draw);
    canvas.removeEventListener('mouseup', stopDrawing);
    canvas.removeEventListener('mouseout', stopDrawing);
    canvas.removeEventListener('mouseleave', stopDrawing);
    canvas.removeEventListener('touchstart', startDrawing);
    canvas.removeEventListener('touchmove', draw);
    canvas.removeEventListener('touchend', stopDrawing);
    canvas.removeEventListener('touchcancel', stopDrawing);

    // Add mouse event listeners
    canvas.addEventListener('mousedown', startDrawing);
    canvas.addEventListener('mousemove', draw);
    canvas.addEventListener('mouseup', stopDrawing);
    canvas.addEventListener('mouseout', stopDrawing);
    canvas.addEventListener('mouseleave', stopDrawing);

    // Add touch event listeners for mobile
    canvas.addEventListener('touchstart', startDrawing, { passive: false });
    canvas.addEventListener('touchmove', draw, { passive: false });
    canvas.addEventListener('touchend', stopDrawing, { passive: false });
    canvas.addEventListener('touchcancel', stopDrawing, { passive: false });

    // Load existing whiteboard data
    if (whiteboardData) {
      loadWhiteboardData(whiteboardData);
    } else {
      // Clear canvas if no existing data
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  const loadWhiteboardData = (dataURL) => {
    const canvas = canvasRef.current;
    if (!canvas || !dataURL) return;

    const img = new Image();
    img.onload = () => {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    };
    img.onerror = () => {
      console.error('Error loading whiteboard image');
    };
    img.src = dataURL;
  };

  const sendMessage = async () => {
    if (!newMessage.trim()) return;

    const userId = user?._id || user?.id;
    const messageData = {
      classroomId: matchId,
      userId: userId,
      userName: user?.name,
      message: newMessage,
      timestamp: new Date()
    };

    socketRef.current.emit('chat-message', messageData);

    try {
      await axios.post(`/api/classrooms/${classroom._id}/messages`, {
        message: newMessage
      });
    } catch (error) {
      console.error('Error sending message:', error);
    }

    setNewMessage('');
  };

  const startVideo = async () => {
    // Check if mediaDevices API is available
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMediaError('Your browser does not support video/audio access. Please use a modern browser like Chrome, Firefox, or Edge.');
      setPermissionDenied(true);
      return;
    }

    try {
      setMediaError(null);
      setPermissionDenied(false);

      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true
      });

      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }

      setIsVideoOn(true);
      setIsAudioOn(true);

      // Initialize WebRTC
      initializeWebRTC(stream);
    } catch (error) {
      console.error('Error accessing media devices:', error);
      
      let errorMessage = 'Could not access camera/microphone. ';
      
      if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        errorMessage += 'Please allow camera and microphone access in your browser settings and try again.';
        setPermissionDenied(true);
      } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
        errorMessage += 'No camera or microphone found. Please connect a device and try again.';
      } else if (error.name === 'NotReadableError' || error.name === 'TrackStartError') {
        errorMessage += 'Camera or microphone is already in use by another application.';
      } else if (error.name === 'OverconstrainedError' || error.name === 'ConstraintNotSatisfiedError') {
        errorMessage += 'Camera or microphone does not meet the required specifications.';
      } else {
        errorMessage += 'Please check your browser settings and try again.';
      }
      
      setMediaError(errorMessage);
      setIsVideoOn(false);
      setIsAudioOn(false);
    }
  };

  const stopVideo = () => {
    if (localVideoRef.current && localVideoRef.current.srcObject) {
      localVideoRef.current.srcObject.getTracks().forEach(track => track.stop());
      localVideoRef.current.srcObject = null;
    }
    setIsVideoOn(false);
    setIsAudioOn(false);
  };

  const initializeWebRTC = (localStream) => {
    const configuration = {
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
    };

    peerConnectionRef.current = new RTCPeerConnection(configuration);

    localStream.getTracks().forEach(track => {
      peerConnectionRef.current.addTrack(track, localStream);
    });

    peerConnectionRef.current.ontrack = (event) => {
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = event.streams[0];
      }
    };

    peerConnectionRef.current.onicecandidate = (event) => {
      if (event.candidate) {
        socketRef.current.emit('ice-candidate', {
          classroomId: matchId,
          candidate: event.candidate
        });
      }
    };

    // Create and send offer
    peerConnectionRef.current.createOffer()
      .then(offer => peerConnectionRef.current.setLocalDescription(offer))
      .then(() => {
        socketRef.current.emit('video-offer', {
          classroomId: matchId,
          offer: peerConnectionRef.current.localDescription
        });
      });
  };

  const handleVideoOffer = async (data) => {
    if (!peerConnectionRef.current) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true
        });
        
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
        setIsVideoOn(true);
        setIsAudioOn(true);
        
        initializeWebRTC(stream);
      } catch (error) {
        console.error('Error accessing media for incoming call:', error);
        setMediaError('Could not access camera/microphone for incoming call.');
        return;
      }
    }

    try {
      await peerConnectionRef.current.setRemoteDescription(data.offer);
      const answer = await peerConnectionRef.current.createAnswer();
      await peerConnectionRef.current.setLocalDescription(answer);

      socketRef.current.emit('video-answer', {
        classroomId: matchId,
        answer: peerConnectionRef.current.localDescription
      });
    } catch (error) {
      console.error('Error handling video offer:', error);
    }
  };

  const handleVideoAnswer = async (data) => {
    await peerConnectionRef.current.setRemoteDescription(data.answer);
  };

  const handleIceCandidate = async (data) => {
    await peerConnectionRef.current.addIceCandidate(data.candidate);
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const confirmCompletion = async () => {
    try {
      await axios.post(`/api/matches/${matchId}/confirm`);
      // Refresh user data to update exchange counts
      if (fetchUser) {
        await fetchUser();
      }
      alert('Exchange completion confirmed! You can now leave a review.');
      navigate('/matches');
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to confirm completion');
    }
  };

  if (!classroom) {
    return <div className="container">Loading classroom...</div>;
  }

  return (
    <div className="classroom-container">
      <div className="classroom-header">
        <h1>Classroom</h1>
        <button className="btn btn-secondary" onClick={() => navigate('/matches')}>
          Back to Matches
        </button>
      </div>

      <div className="classroom-content">
        <div className="classroom-main">
          <div className="video-section">
            <div className="video-controls">
              <button
                className={`btn ${isVideoOn ? 'btn-danger' : 'btn-primary'}`}
                onClick={isVideoOn ? stopVideo : startVideo}
                disabled={permissionDenied && !isVideoOn}
              >
                {isVideoOn ? 'Stop Video' : 'Start Video'}
              </button>
              {permissionDenied && !isVideoOn && (
                <button
                  className="btn btn-secondary"
                  onClick={() => {
                    setPermissionDenied(false);
                    setMediaError(null);
                  }}
                  style={{ marginLeft: '10px' }}
                >
                  Try Again
                </button>
              )}
            </div>
            {mediaError && (
              <div className="media-error">
                <strong>⚠️ {mediaError}</strong>
                {permissionDenied && (
                  <div className="permission-help">
                    <p><strong>How to enable permissions:</strong></p>
                    <ul>
                      <li><strong>Chrome/Edge:</strong> Click the lock icon in the address bar → Allow camera and microphone</li>
                      <li><strong>Firefox:</strong> Click the shield icon → Permissions → Allow camera and microphone</li>
                      <li><strong>Safari:</strong> Safari → Settings → Websites → Camera/Microphone → Allow</li>
                    </ul>
                    <p><em>Note: You can still use the whiteboard and chat without video/audio.</em></p>
                  </div>
                )}
              </div>
            )}
            <div className="video-container">
              <video
                ref={localVideoRef}
                autoPlay
                muted
                className="video local-video"
                style={{ display: isVideoOn ? 'block' : 'none' }}
              />
              {!isVideoOn && (
                <div className="video-placeholder">
                  <p>📹 Video not started</p>
                  <p>Click "Start Video" to begin</p>
                </div>
              )}
              <video
                ref={remoteVideoRef}
                autoPlay
                className="video remote-video"
                style={{ display: isVideoOn ? 'block' : 'none' }}
              />
              {!isVideoOn && (
                <div className="video-placeholder">
                  <p>👤 Waiting for partner</p>
                </div>
              )}
            </div>
          </div>

          <div className="whiteboard-section">
            <h3>Collaborative Whiteboard</h3>
            <canvas
              ref={canvasRef}
              width={800}
              height={400}
              className="whiteboard-canvas"
            />
            <div className="whiteboard-controls">
              <button
                className="btn btn-secondary"
                onClick={() => {
                  const canvas = canvasRef.current;
                  const ctx = canvas.getContext('2d');
                  ctx.clearRect(0, 0, canvas.width, canvas.height);
                  const userId = user?._id || user?.id;
                  socketRef.current.emit('whiteboard-draw', {
                    classroomId: matchId,
                    userId: userId,
                    whiteboardData: ''
                  });
                }}
              >
                Clear
              </button>
            </div>
          </div>
        </div>

        <div className="chat-section">
          <h3>Chat</h3>
          <div className="messages-container">
            {messages.map((msg, index) => (
              <div
                key={index}
                className={`message ${(msg.userId === (user?._id || user?.id)) ? 'message-sent' : 'message-received'}`}
              >
                <div className="message-author">{msg.userName || 'User'}</div>
                <div className="message-text">{msg.message}</div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
          <div className="chat-input">
            <input
              type="text"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
              placeholder="Type a message..."
            />
            <button className="btn btn-primary" onClick={sendMessage}>
              Send
            </button>
          </div>
        </div>
      </div>

      <div className="classroom-footer">
        <button className="btn btn-success" onClick={confirmCompletion}>
          Confirm Exchange Completion
        </button>
      </div>
    </div>
  );
};

export default Classroom;

