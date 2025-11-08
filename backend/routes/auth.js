const express = require('express');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const auth = require('../middleware/auth');

const router = express.Router();

// Register
router.post('/register', [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Please provide a valid email'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('offerSkill').custom((value) => {
    if (!value || !value.skill || !value.skill.trim()) {
      throw new Error('Offer skill is required');
    }
    if (!['Beginner', 'Intermediate', 'Advanced', 'Expert'].includes(value.level)) {
      throw new Error('Invalid offer skill level');
    }
    return true;
  }),
  body('wantSkill').custom((value) => {
    if (!value || !value.skill || !value.skill.trim()) {
      throw new Error('Want skill is required');
    }
    if (!['Beginner', 'Intermediate', 'Advanced', 'Expert'].includes(value.level)) {
      throw new Error('Invalid want skill level');
    }
    return true;
  })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      const errorMessages = errors.array().map(err => {
        // Handle both express-validator format and custom error format
        if (typeof err === 'string') return err;
        return err.msg || err.message || JSON.stringify(err);
      });
      return res.status(400).json({ 
        message: 'Validation failed',
        errors: errorMessages
      });
    }

    const { name, email, password, offerSkill, wantSkill } = req.body;

    // Additional validation
    if (!offerSkill || !offerSkill.skill || !offerSkill.skill.trim()) {
      return res.status(400).json({ message: 'Offer skill is required' });
    }
    if (!wantSkill || !wantSkill.skill || !wantSkill.skill.trim()) {
      return res.status(400).json({ message: 'Want skill is required' });
    }

    // Check if user exists
    let user = await User.findOne({ email });
    if (user) {
      return res.status(400).json({ message: 'User already exists' });
    }

    // Create user
    user = new User({
      name,
      email,
      password,
      offerSkill,
      wantSkill,
      profileComplete: true
    });

    await user.save();

    // Generate token
    const token = jwt.sign(
      { userId: user._id },
      process.env.JWT_SECRET || 'your_jwt_secret_key_here',
      { expiresIn: '7d' }
    );

    res.status(201).json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        offerSkill: user.offerSkill,
        wantSkill: user.wantSkill,
        trustScore: user.trustScore
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Login
router.post('/login', [
  body('email').isEmail().withMessage('Please provide a valid email'),
  body('password').notEmpty().withMessage('Password is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      const errorMessages = errors.array().map(err => {
        if (typeof err === 'string') return err;
        return err.msg || err.message || JSON.stringify(err);
      });
      return res.status(400).json({ 
        message: 'Validation failed',
        errors: errorMessages
      });
    }

    const { email, password } = req.body;

    // Check if user exists
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    // Check password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    // Generate token
    const token = jwt.sign(
      { userId: user._id },
      process.env.JWT_SECRET || 'your_jwt_secret_key_here',
      { expiresIn: '7d' }
    );

    res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        offerSkill: user.offerSkill,
        wantSkill: user.wantSkill,
        trustScore: user.trustScore
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get current user
router.get('/me', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    const userObj = user.toObject();
    userObj.id = userObj._id;
    res.json(userObj);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;

