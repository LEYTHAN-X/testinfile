import React, { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import AuthContext from '../context/AuthContext';
import ReviewModal from '../components/ReviewModal';
import './Matches.css';

const Matches = () => {
  const { user } = useContext(AuthContext);
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reviewMatch, setReviewMatch] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    fetchMatches();
  }, []);

  const fetchMatches = async () => {
    try {
      const response = await axios.get('/api/matches');
      setMatches(response.data);
    } catch (error) {
      console.error('Error fetching matches:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAccept = async (matchId) => {
    try {
      await axios.post(`/api/matches/${matchId}/accept`);
      fetchMatches();
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to accept match');
    }
  };

  const handleReject = async (matchId) => {
    try {
      await axios.post(`/api/matches/${matchId}/reject`);
      fetchMatches();
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to reject match');
    }
  };

  const handleStart = async (matchId) => {
    try {
      await axios.post(`/api/matches/${matchId}/start`);
      navigate(`/classroom/${matchId}`);
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to start match');
    }
  };

  const getOtherUser = (match) => {
    if (!user || !match) return null;
    const userId = user._id || user.id;
    return match.user1._id === userId ? match.user2 : match.user1;
  };

  const getStatusColor = (status) => {
    const colors = {
      pending: '#ffc107',
      accepted: '#28a745',
      'in-progress': '#007bff',
      completed: '#6c757d',
      rejected: '#dc3545',
      cancelled: '#dc3545'
    };
    return colors[status] || '#6c757d';
  };

  if (loading) {
    return <div className="container">Loading...</div>;
  }

  return (
    <div className="container">
      <h1>My Matches</h1>
      {matches.length === 0 ? (
        <div className="card">
          <p>No matches yet. Go to Dashboard to find potential matches!</p>
        </div>
      ) : (
        <div className="matches-list">
          {matches.map((match) => {
            const otherUser = getOtherUser(match);
            return (
              <div key={match._id} className="match-item">
                <div className="match-header">
                  <h3>{otherUser.name}</h3>
                  <span
                    className="status-badge"
                    style={{ backgroundColor: getStatusColor(match.status) }}
                  >
                    {match.status}
                  </span>
                </div>
                <div className="match-details">
                  <div className="exchange-info">
                    <div>
                      <strong>You teach:</strong> {match.user1._id === otherUser._id ? match.user2SkillOffered : match.user1SkillOffered}
                    <br />
                      <strong>You learn:</strong> {match.user1._id === otherUser._id ? match.user2SkillWanted : match.user1SkillWanted}
                    </div>
                  </div>
                  <div className="match-score">Match Score: {Math.round(match.matchScore)}%</div>
                </div>
                <div className="match-actions">
                  {match.status === 'pending' && (
                    <>
                      <button
                        className="btn btn-success"
                        onClick={() => handleAccept(match._id)}
                      >
                        Accept
                      </button>
                      <button
                        className="btn btn-danger"
                        onClick={() => handleReject(match._id)}
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {match.status === 'accepted' && (
                    <button
                      className="btn btn-primary"
                      onClick={() => handleStart(match._id)}
                    >
                      Start Exchange
                    </button>
                  )}
                  {match.status === 'in-progress' && (
                    <button
                      className="btn btn-primary"
                      onClick={() => navigate(`/classroom/${match._id}`)}
                    >
                      Go to Classroom
                    </button>
                  )}
                  {match.status === 'completed' && (
                    <button
                      className="btn btn-success"
                      onClick={() => setReviewMatch(match)}
                    >
                      Leave Review
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {reviewMatch && (
        <ReviewModal
          match={reviewMatch}
          onClose={() => setReviewMatch(null)}
          onReviewSubmitted={() => {
            setReviewMatch(null);
            fetchMatches();
          }}
        />
      )}
    </div>
  );
};

export default Matches;

