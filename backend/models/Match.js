const mongoose = require('mongoose');

const matchSchema = new mongoose.Schema({
  user1: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  user2: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  user1SkillOffered: {
    type: String,
    required: true
  },
  user1SkillWanted: {
    type: String,
    required: true
  },
  user2SkillOffered: {
    type: String,
    required: true
  },
  user2SkillWanted: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'rejected', 'in-progress', 'completed', 'cancelled'],
    default: 'pending'
  },
  matchScore: {
    type: Number,
    default: 0
  },
  acceptedAt: {
    type: Date
  },
  startedAt: {
    type: Date
  },
  completedAt: {
    type: Date
  },
  user1Confirmation: {
    type: Boolean,
    default: false
  },
  user2Confirmation: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Match', matchSchema);

