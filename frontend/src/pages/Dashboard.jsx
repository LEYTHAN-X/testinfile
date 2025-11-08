import React, { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import AuthContext from '../context/AuthContext';
import './Dashboard.css';

const Dashboard = () => {
  const { user, fetchUser } = useContext(AuthContext);
  const navigate = useNavigate();
  const [potentialMatches, setPotentialMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    // Refresh user data to get latest trust score and exchange counts
    if (fetchUser) {
      fetchUser();
    }
    fetchPotentialMatches();
  }, []);

  const fetchPotentialMatches = async () => {
    try {
      setLoading(true);
      const response = await axios.get('/api/users/matches/potential');
      setPotentialMatches(response.data);
    } catch (error) {
      console.error('Error fetching matches:', error);
      setError('Failed to load potential matches');
    } finally {
      setLoading(false);
    }
  };

  const createMatch = async (userId2) => {
    try {
      const response = await axios.post('/api/matches', { userId2 });
      navigate('/matches');
    } catch (error) {
      console.error('Error creating match:', error);
      alert(error.response?.data?.message || 'Failed to create match');
    }
  };

  if (loading) {
    return <div className="container">Loading...</div>;
  }

  return (
    <div className="container">
      <div className="dashboard-header">
        <h1>Welcome, {user?.name}!</h1>
        <p>Find your perfect skill exchange partner</p>
      </div>

      <div className="card">
        <h2>Your Profile</h2>
        <div className="profile-summary">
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
        <div className="trust-score">
          <strong>Trust Score:</strong> {user?.trustScore || 0}/100
        </div>
      </div>

      <div className="card">
        <h2>Potential Matches</h2>
        {error && <div className="error">{error}</div>}
        {potentialMatches.length === 0 ? (
          <p>No potential matches found. Check back later!</p>
        ) : (
          <div className="matches-grid">
            {potentialMatches.map((match) => (
              <div key={match.userId} className="match-card">
                <h3>{match.name}</h3>
                <div className="match-score">Match Score: {Math.round(match.matchScore)}%</div>
                <div className="match-skills">
                  <div>
                    <strong>Offers:</strong> {match.offerSkill.skill} ({match.offerSkill.level})
                  </div>
                  <div>
                    <strong>Wants:</strong> {match.wantSkill.skill} ({match.wantSkill.level})
                  </div>
                </div>
                <div className="trust-score-small">Trust: {match.trustScore}/100</div>
                <button
                  className="btn btn-primary"
                  onClick={() => createMatch(match.userId)}
                >
                  Create Match
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;

