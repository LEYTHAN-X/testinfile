const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const http = require('http');
const socketIo = require('socket.io');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
    methods: ["GET", "POST"]
  }
});

// Middleware
app.use(cors());
app.use(express.json());

// Request logging middleware (only in development)
if (process.env.NODE_ENV === 'development') {
  app.use((req, res, next) => {
    console.log(`${req.method} ${req.path}`, Object.keys(req.body).length > 0 ? req.body : '');
    next();
  });
}

// Database connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/skillswap', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log('MongoDB connected'))
.catch(err => console.error('MongoDB connection error:', err));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/matches', require('./routes/matches'));
app.use('/api/classrooms', require('./routes/classrooms'));
app.use('/api/reviews', require('./routes/reviews'));

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// Error handling middleware (must be last)
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(err.status || 500).json({
    message: err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

// Socket.io for real-time features
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('join-classroom', (classroomId) => {
    socket.join(classroomId);
    console.log(`User ${socket.id} joined classroom ${classroomId}`);
  });

  socket.on('leave-classroom', (classroomId) => {
    socket.leave(classroomId);
    console.log(`User ${socket.id} left classroom ${classroomId}`);
  });

  socket.on('whiteboard-draw', (data) => {
    // Broadcast to other users in the classroom (excluding sender)
    socket.to(data.classroomId).emit('whiteboard-update', data);
    console.log(`Whiteboard update from ${data.userId} in classroom ${data.classroomId}`);
  });

  socket.on('chat-message', (data) => {
    io.to(data.classroomId).emit('new-message', data);
  });

  socket.on('video-offer', (data) => {
    socket.to(data.classroomId).emit('video-offer', data);
  });

  socket.on('video-answer', (data) => {
    socket.to(data.classroomId).emit('video-answer', data);
  });

  socket.on('ice-candidate', (data) => {
    socket.to(data.classroomId).emit('ice-candidate', data);
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

module.exports = { io };

