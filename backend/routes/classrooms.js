const express = require('express');
const Classroom = require('../models/Classroom');
const Match = require('../models/Match');
const auth = require('../middleware/auth');

const router = express.Router();

// Get classroom by match ID
router.get('/match/:matchId', auth, async (req, res) => {
  try {
    const { matchId } = req.params;
    
    // Validate ObjectId format
    if (!matchId || !matchId.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({ message: 'Invalid match ID format' });
    }

    const match = await Match.findById(matchId);

    if (!match) {
      return res.status(404).json({ message: 'Match not found' });
    }

    // Check if user is part of this match
    // Handle both populated and non-populated user references
    const user1Id = match.user1._id ? match.user1._id.toString() : match.user1.toString();
    const user2Id = match.user2._id ? match.user2._id.toString() : match.user2.toString();
    const currentUserId = req.user._id.toString();

    if (user1Id !== currentUserId && user2Id !== currentUserId) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    let classroom = await Classroom.findOne({ matchId: matchId })
      .populate('participants', 'name email')
      .populate('messages.userId', 'name email');

    if (!classroom) {
      // Create classroom if it doesn't exist
      try {
        classroom = new Classroom({
          matchId: matchId,
          participants: [match.user1, match.user2]
        });
        await classroom.save();
        await classroom.populate('participants', 'name email');
      } catch (createError) {
        // If creation fails due to duplicate, try to fetch again
        if (createError.code === 11000) {
          classroom = await Classroom.findOne({ matchId: matchId })
            .populate('participants', 'name email')
            .populate('messages.userId', 'name email');
        } else {
          throw createError;
        }
      }
    }

    // Ensure messages array exists
    if (!classroom.messages) {
      classroom.messages = [];
    }

    res.json(classroom);
  } catch (error) {
    console.error('Error fetching classroom:', error);
    console.error('Error stack:', error.stack);
    if (error.name === 'CastError') {
      return res.status(400).json({ message: 'Invalid match ID format' });
    }
    res.status(500).json({ 
      message: error.message || 'Server error',
      ...(process.env.NODE_ENV === 'development' && { error: error.toString(), stack: error.stack })
    });
  }
});

// Add message to classroom
router.post('/:id/messages', auth, async (req, res) => {
  try {
    const { message } = req.body;
    const classroom = await Classroom.findById(req.params.id);

    if (!classroom) {
      return res.status(404).json({ message: 'Classroom not found' });
    }

    // Check if user is participant
    const isParticipant = classroom.participants.some(
      p => p.toString() === req.user._id.toString()
    );

    if (!isParticipant) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    classroom.messages.push({
      userId: req.user._id,
      message
    });

    await classroom.save();
    await classroom.populate('messages.userId', 'name email');

    res.json(classroom);
  } catch (error) {
    console.error('Error adding message:', error);
    if (error.name === 'CastError') {
      return res.status(400).json({ message: 'Invalid classroom ID format' });
    }
    res.status(500).json({ message: 'Server error' });
  }
});

// Update whiteboard data
router.put('/:id/whiteboard', auth, async (req, res) => {
  try {
    const { whiteboardData } = req.body;
    const classroom = await Classroom.findById(req.params.id);

    if (!classroom) {
      return res.status(404).json({ message: 'Classroom not found' });
    }

    // Check if user is participant
    const isParticipant = classroom.participants.some(
      p => p.toString() === req.user._id.toString()
    );

    if (!isParticipant) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    classroom.whiteboardData = whiteboardData;
    await classroom.save();

    res.json(classroom);
  } catch (error) {
    console.error('Error updating whiteboard:', error);
    if (error.name === 'CastError') {
      return res.status(400).json({ message: 'Invalid classroom ID format' });
    }
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;

