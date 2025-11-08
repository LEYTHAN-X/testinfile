const User = require('../models/User');
const Match = require('../models/Match');

// Calculate match score based on skill compatibility
function calculateMatchScore(user1, user2) {
  let score = 0;

  // Perfect match: user1 offers what user2 wants AND user2 offers what user1 wants
  if (user1.offerSkill.skill.toLowerCase() === user2.wantSkill.skill.toLowerCase() &&
      user2.offerSkill.skill.toLowerCase() === user1.wantSkill.skill.toLowerCase()) {
    score += 100;
  }

  // Partial match: one-way match
  if (user1.offerSkill.skill.toLowerCase() === user2.wantSkill.skill.toLowerCase()) {
    score += 50;
  }
  if (user2.offerSkill.skill.toLowerCase() === user1.wantSkill.skill.toLowerCase()) {
    score += 50;
  }

  // Level compatibility bonus
  const levelMap = { 'Beginner': 1, 'Intermediate': 2, 'Advanced': 3, 'Expert': 4 };
  
  // If user1 offers advanced/expert and user2 wants beginner/intermediate, good match
  if (levelMap[user1.offerSkill.level] >= 3 && levelMap[user2.wantSkill.level] <= 2) {
    score += 10;
  }
  if (levelMap[user2.offerSkill.level] >= 3 && levelMap[user1.wantSkill.level] <= 2) {
    score += 10;
  }

  // Trust score bonus
  score += (user1.trustScore + user2.trustScore) / 2;

  return Math.min(score, 100);
}

// Find potential matches for a user
async function findMatches(userId) {
  try {
    const user = await User.findById(userId);
    if (!user || !user.profileComplete) {
      return [];
    }

    // Find users who want what this user offers AND offer what this user wants
    const potentialMatches = await User.find({
      _id: { $ne: userId },
      profileComplete: true,
      $or: [
        { 'wantSkill.skill': { $regex: new RegExp(user.offerSkill.skill, 'i') } },
        { 'offerSkill.skill': { $regex: new RegExp(user.wantSkill.skill, 'i') } }
      ]
    });

    // Calculate match scores and filter existing matches
    const existingMatches = await Match.find({
      $or: [
        { user1: userId },
        { user2: userId }
      ],
      status: { $in: ['pending', 'accepted', 'in-progress'] }
    }).select('user1 user2');

    const existingUserIds = new Set();
    existingMatches.forEach(match => {
      if (match.user1.toString() === userId.toString()) {
        existingUserIds.add(match.user2.toString());
      } else {
        existingUserIds.add(match.user1.toString());
      }
    });

    const matchesWithScores = await Promise.all(
      potentialMatches
        .filter(potentialUser => !existingUserIds.has(potentialUser._id.toString()))
        .map(async (potentialUser) => {
          const matchScore = calculateMatchScore(user, potentialUser);
          return {
            user: potentialUser,
            matchScore
          };
        })
    );

    // Sort by match score (highest first)
    matchesWithScores.sort((a, b) => b.matchScore - a.matchScore);

    return matchesWithScores.map(m => ({
      userId: m.user._id,
      name: m.user.name,
      email: m.user.email,
      offerSkill: m.user.offerSkill,
      wantSkill: m.user.wantSkill,
      trustScore: m.user.trustScore,
      matchScore: m.matchScore
    }));
  } catch (error) {
    console.error('Error finding matches:', error);
    return [];
  }
}

// Create a match between two users
async function createMatch(user1Id, user2Id) {
  try {
    const user1 = await User.findById(user1Id);
    const user2 = await User.findById(user2Id);

    if (!user1 || !user2) {
      throw new Error('One or both users not found');
    }

    const matchScore = calculateMatchScore(user1, user2);

    const match = new Match({
      user1: user1Id,
      user2: user2Id,
      user1SkillOffered: user1.offerSkill.skill,
      user1SkillWanted: user1.wantSkill.skill,
      user2SkillOffered: user2.offerSkill.skill,
      user2SkillWanted: user2.wantSkill.skill,
      matchScore,
      status: 'pending'
    });

    await match.save();
    return match;
  } catch (error) {
    console.error('Error creating match:', error);
    throw error;
  }
}

module.exports = {
  findMatches,
  createMatch,
  calculateMatchScore
};

