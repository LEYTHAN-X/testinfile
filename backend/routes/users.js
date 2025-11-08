const express = require('express');
const User = require('../models/User');
const auth = require('../middleware/auth');
const { findMatches } = require('../utils/matching');

const router = express.Router();

// Get all users (for testing)
router.get('/', auth, async (req, res) => {
  try {
    const users = await User.find().select('-password');
    res.json(users);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get user by ID
router.get('/:id', auth, async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json(user);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Update user profile
router.put('/profile', auth, async (req, res) => {
  try {
    const { offerSkill, wantSkill } = req.body;
    const user = await User.findById(req.user._id);

    if (offerSkill) {
      user.offerSkill = { ...user.offerSkill, ...offerSkill };
    }
    if (wantSkill) {
      user.wantSkill = { ...user.wantSkill, ...wantSkill };
    }

    user.profileComplete = true;
    await user.save();

    res.json(user);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get potential matches for current user
router.get('/matches/potential', auth, async (req, res) => {
  try {
    const matches = await findMatches(req.user._id);
    res.json(matches);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;

