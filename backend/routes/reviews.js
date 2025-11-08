const express = require('express');
const Review = require('../models/Review');
const Match = require('../models/Match');
const User = require('../models/User');
const auth = require('../middleware/auth');

const router = express.Router();

// Create a review
router.post('/', auth, async (req, res) => {
  try {
    const { matchId, rating, review, teachingQuality, communication } = req.body;

    const match = await Match.findById(matchId);

    if (!match) {
      return res.status(404).json({ message: 'Match not found' });
    }

    if (match.status !== 'completed') {
      return res.status(400).json({ message: 'Match must be completed before reviewing' });
    }

    // Determine reviewee (the other user)
    const user1Id = match.user1._id ? match.user1._id.toString() : match.user1.toString();
    const user2Id = match.user2._id ? match.user2._id.toString() : match.user2.toString();
    const currentUserId = req.user._id.toString();
    
    const revieweeId = user1Id === currentUserId ? match.user2 : match.user1;

    // Check if review already exists
    const existingReview = await Review.findOne({
      matchId,
      reviewer: req.user._id
    });

    if (existingReview) {
      return res.status(400).json({ message: 'Review already submitted' });
    }

    // Determine which skill was taught
    const skillTaught = user1Id === currentUserId
      ? match.user2SkillOffered
      : match.user1SkillOffered;

    const newReview = new Review({
      matchId,
      reviewer: req.user._id,
      reviewee: revieweeId,
      skillTaught,
      rating,
      review,
      teachingQuality,
      communication
    });

    await newReview.save();

    // Update trust score of reviewee
    const reviewee = await User.findById(revieweeId);
    const allReviews = await Review.find({ reviewee: revieweeId });
    
    if (allReviews.length > 0) {
      const avgRating = allReviews.reduce((sum, r) => sum + r.rating, 0) / allReviews.length;
      const avgTeaching = allReviews.reduce((sum, r) => sum + (r.teachingQuality || r.rating), 0) / allReviews.length;
      const avgCommunication = allReviews.reduce((sum, r) => sum + (r.communication || r.rating), 0) / allReviews.length;
      
      // Trust score is average of all ratings (0-100 scale)
      reviewee.trustScore = Math.round((avgRating + avgTeaching + avgCommunication) / 3 * 20);
      await reviewee.save();
    }

    const populatedReview = await Review.findById(newReview._id)
      .populate('reviewer', 'name email')
      .populate('reviewee', 'name email');

    res.status(201).json(populatedReview);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get reviews for a user
router.get('/user/:userId', auth, async (req, res) => {
  try {
    const reviews = await Review.find({ reviewee: req.params.userId })
      .populate('reviewer', 'name email')
      .populate('reviewee', 'name email')
      .sort({ createdAt: -1 });

    res.json(reviews);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get reviews for a match
router.get('/match/:matchId', auth, async (req, res) => {
  try {
    const reviews = await Review.find({ matchId: req.params.matchId })
      .populate('reviewer', 'name email')
      .populate('reviewee', 'name email');

    res.json(reviews);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;

