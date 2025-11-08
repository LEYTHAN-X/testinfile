import React, { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import AuthContext from '../context/AuthContext';
import './Profile.css';

const Profile = () => {
  const { user, fetchUser } = useContext(AuthContext);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      fetchReviews();
      // Refresh user data to get latest trust score and exchange counts
      fetchUser();
    }
  }, [user]);

  const fetchReviews = async () => {
    try {
      const userId = user?._id || user?.id;
      const response = await axios.get(`/api/reviews/user/${userId}`);
      setReviews(response.data);
    } catch (error) {
      console.error('Error fetching reviews:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="container">Loading...</div>;
  }

  return (
    <div className="container">
      <h1>My Profile</h1>
      
      <div className="card">
        <h2>Profile Information</h2>
        <div className="profile-info">
          <p><strong>Name:</strong> {user?.name}</p>
          <p><strong>Email:</strong> {user?.email}</p>
          <p><strong>Trust Score:</strong> {user?.trustScore || 0}/100</p>
          <p><strong>Total Exchanges:</strong> {user?.totalExchanges || 0}</p>
          <p><strong>Completed Exchanges:</strong> {user?.completedExchanges || 0}</p>
        </div>
      </div>

      <div className="card">
        <h2>My Skills</h2>
        <div className="skills-grid">
          <div className="skill-card">
            <h3>I Offer</h3>
            <p className="skill-name">{user?.offerSkill?.skill}</p>
            <span className="skill-level">{user?.offerSkill?.level}</span>
            {user?.offerSkill?.description && (
              <p className="skill-description">{user?.offerSkill?.description}</p>
            )}
          </div>
          <div className="skill-card">
            <h3>I Want to Learn</h3>
            <p className="skill-name">{user?.wantSkill?.skill}</p>
            <span className="skill-level">{user?.wantSkill?.level}</span>
            {user?.wantSkill?.description && (
              <p className="skill-description">{user?.wantSkill?.description}</p>
            )}
          </div>
        </div>
      </div>

      <div className="card">
        <h2>Reviews Received</h2>
        {reviews.length === 0 ? (
          <p>No reviews yet.</p>
        ) : (
          <div className="reviews-list">
            {reviews.map((review) => (
              <div key={review._id} className="review-item">
                <div className="review-header">
                  <strong>{review.reviewer?.name || 'Anonymous'}</strong>
                  <div className="review-rating">
                    {'⭐'.repeat(review.rating)}
                  </div>
                </div>
                <p className="review-skill">Skill: {review.skillTaught}</p>
                {review.review && <p className="review-text">{review.review}</p>}
                <div className="review-details">
                  {review.teachingQuality && (
                    <span>Teaching: {review.teachingQuality}/5</span>
                  )}
                  {review.communication && (
                    <span>Communication: {review.communication}/5</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Profile;

