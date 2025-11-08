const express = require('express');
const Match = require('../models/Match');
const Classroom = require('../models/Classroom');
const User = require('../models/User');
const auth = require('../middleware/auth');
const { createMatch } = require('../utils/matching');

const router = express.Router();

// Create a match
router.post('/', auth, async (req, res) => {
  try {
    const { userId2 } = req.body;
    
    if (!userId2) {
      return res.status(400).json({ message: 'userId2 is required' });
    }

    const userId1 = req.user._id;

    if (userId1.toString() === userId2.toString()) {
      return res.status(400).json({ message: 'Cannot match with yourself' });
    }

    // Check if match already exists
    const existingMatch = await Match.findOne({
      $or: [
        { user1: userId1, user2: userId2 },
        { user1: userId2, user2: userId1 }
      ]
    });

    if (existingMatch) {
      return res.status(400).json({ message: 'Match already exists' });
    }

    const match = await createMatch(userId1, userId2);
    const populatedMatch = await Match.findById(match._id)
      .populate('user1', 'name email offerSkill wantSkill trustScore')
      .populate('user2', 'name email offerSkill wantSkill trustScore');

    res.status(201).json(populatedMatch);
  } catch (error) {
    console.error('Error creating match:', error);
    res.status(500).json({ 
      message: error.message || 'Server error',
      ...(process.env.NODE_ENV === 'development' && { error: error.toString() })
    });
  }
});

// Get all matches for current user
router.get('/', auth, async (req, res) => {
  try {
    const matches = await Match.find({
      $or: [
        { user1: req.user._id },
        { user2: req.user._id }
      ]
    })
    .populate('user1', 'name email offerSkill wantSkill trustScore')
    .populate('user2', 'name email offerSkill wantSkill trustScore')
    .sort({ createdAt: -1 });

    res.json(matches);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get match by ID
router.get('/:id', auth, async (req, res) => {
  try {
    const { id } = req.params;
    
    // Validate ObjectId format
    if (!id || !id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({ message: 'Invalid match ID format' });
    }

    const match = await Match.findById(id)
      .populate('user1', 'name email offerSkill wantSkill trustScore')
      .populate('user2', 'name email offerSkill wantSkill trustScore');

    if (!match) {
      return res.status(404).json({ message: 'Match not found' });
    }

    // Check if user is part of this match
    if (match.user1._id.toString() !== req.user._id.toString() &&
        match.user2._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    res.json(match);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Accept a match
router.post('/:id/accept', auth, async (req, res) => {
  try {
    const match = await Match.findById(req.params.id);

    if (!match) {
      return res.status(404).json({ message: 'Match not found' });
    }

    // Check if user is part of this match
    if (match.user1.toString() !== req.user._id.toString() &&
        match.user2.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (match.status !== 'pending') {
      return res.status(400).json({ message: 'Match is not pending' });
    }

    match.status = 'accepted';
    match.acceptedAt = new Date();
    await match.save();

    // Update total exchanges for both users
    const user1 = await User.findById(match.user1);
    const user2 = await User.findById(match.user2);
    
    user1.totalExchanges += 1;
    user2.totalExchanges += 1;
    
    await user1.save();
    await user2.save();

    // Create classroom for the match
    const classroom = new Classroom({
      matchId: match._id,
      participants: [match.user1, match.user2]
    });
    await classroom.save();

    const populatedMatch = await Match.findById(match._id)
      .populate('user1', 'name email offerSkill wantSkill trustScore')
      .populate('user2', 'name email offerSkill wantSkill trustScore');

    res.json(populatedMatch);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Reject a match
router.post('/:id/reject', auth, async (req, res) => {
  try {
    const match = await Match.findById(req.params.id);

    if (!match) {
      return res.status(404).json({ message: 'Match not found' });
    }

    if (match.user1.toString() !== req.user._id.toString() &&
        match.user2.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    match.status = 'rejected';
    await match.save();

    res.json(match);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Start a match (begin exchange)
router.post('/:id/start', auth, async (req, res) => {
  try {
    const match = await Match.findById(req.params.id);

    if (!match) {
      return res.status(404).json({ message: 'Match not found' });
    }

    if (match.user1.toString() !== req.user._id.toString() &&
        match.user2.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (match.status !== 'accepted') {
      return res.status(400).json({ message: 'Match must be accepted first' });
    }

    match.status = 'in-progress';
    match.startedAt = new Date();
    await match.save();

    res.json(match);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Confirm completion (for trust score)
router.post('/:id/confirm', auth, async (req, res) => {
  try {
    const match = await Match.findById(req.params.id);

    if (!match) {
      return res.status(404).json({ message: 'Match not found' });
    }

    if (match.user1.toString() === req.user._id.toString()) {
      match.user1Confirmation = true;
    } else if (match.user2.toString() === req.user._id.toString()) {
      match.user2Confirmation = true;
    } else {
      return res.status(403).json({ message: 'Not authorized' });
    }

    // If both confirmed, mark as completed
    if (match.user1Confirmation && match.user2Confirmation) {
      match.status = 'completed';
      match.completedAt = new Date();

      // Update user exchange counts
      const user1 = await User.findById(match.user1);
      const user2 = await User.findById(match.user2);
      
      user1.totalExchanges += 1;
      user1.completedExchanges += 1;
      user2.totalExchanges += 1;
      user2.completedExchanges += 1;

      await user1.save();
      await user2.save();
    }

    await match.save();

    res.json(match);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;

