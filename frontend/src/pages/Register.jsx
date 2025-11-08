import React, { useState, useContext } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import AuthContext from '../context/AuthContext';
import './Auth.css';

const Register = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    offerSkill: {
      skill: '',
      level: 'Intermediate',
      description: ''
    },
    wantSkill: {
      skill: '',
      level: 'Beginner',
      description: ''
    }
  });
  const [error, setError] = useState('');
  const { register } = useContext(AuthContext);
  const navigate = useNavigate();

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name.startsWith('offerSkill.') || name.startsWith('wantSkill.')) {
      const [parent, child] = name.split('.');
      setFormData(prev => ({
        ...prev,
        [parent]: {
          ...prev[parent],
          [child]: value
        }
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value
      }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const result = await register(formData);
    if (result.success) {
      navigate('/dashboard');
    } else {
      let errorMessage = result.message || 'Registration failed';
      if (result.errors && Array.isArray(result.errors)) {
        errorMessage = result.errors.map(err => err.msg || err).join(', ');
      }
      setError(errorMessage);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <h2>Join Skill Swap</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Name</label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              required
            />
          </div>
          <div className="form-group">
            <label>Email</label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              required
            />
          </div>
          <div className="form-group">
            <label>Password</label>
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              required
              minLength={6}
            />
          </div>

          <h3 style={{ marginTop: '20px', marginBottom: '10px' }}>Skill You Offer</h3>
          <div className="form-group">
            <label>Skill Name</label>
            <input
              type="text"
              name="offerSkill.skill"
              value={formData.offerSkill.skill}
              onChange={handleChange}
              placeholder="e.g., Advanced Excel Modeling"
              required
            />
          </div>
          <div className="form-group">
            <label>Skill Level</label>
            <select
              name="offerSkill.level"
              value={formData.offerSkill.level}
              onChange={handleChange}
              required
            >
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
              <option value="Expert">Expert</option>
            </select>
          </div>
          <div className="form-group">
            <label>Description (Optional)</label>
            <textarea
              name="offerSkill.description"
              value={formData.offerSkill.description}
              onChange={handleChange}
            />
          </div>

          <h3 style={{ marginTop: '20px', marginBottom: '10px' }}>Skill You Want to Learn</h3>
          <div className="form-group">
            <label>Skill Name</label>
            <input
              type="text"
              name="wantSkill.skill"
              value={formData.wantSkill.skill}
              onChange={handleChange}
              placeholder="e.g., Beginner Python for Data"
              required
            />
          </div>
          <div className="form-group">
            <label>Skill Level</label>
            <select
              name="wantSkill.level"
              value={formData.wantSkill.level}
              onChange={handleChange}
              required
            >
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
              <option value="Expert">Expert</option>
            </select>
          </div>
          <div className="form-group">
            <label>Description (Optional)</label>
            <textarea
              name="wantSkill.description"
              value={formData.wantSkill.description}
              onChange={handleChange}
            />
          </div>

          {error && <div className="error">{error}</div>}
          <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '20px' }}>
            Register
          </button>
        </form>
        <p style={{ marginTop: '20px', textAlign: 'center' }}>
          Already have an account? <Link to="/login">Login here</Link>
        </p>
      </div>
    </div>
  );
};

export default Register;

