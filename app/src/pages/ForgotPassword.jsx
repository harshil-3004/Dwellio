import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import './Auth.css';

export default function ForgotPassword() {
  const { forgotPassword, loading } = useAuth();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [localError, setLocalError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setLocalError('');
    if (!email.trim()) { setLocalError('Email is required'); return; }
    try {
      await forgotPassword(email);
      setSent(true);
    } catch (err) {
      setLocalError(err.message);
    }
  }

  return (
    <div className="auth-page">
      <motion.div
        className="auth-container"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <div className="auth-logo">dwellio</div>
        <h1 className="auth-title">Reset password</h1>
        <p className="auth-subtitle">We'll send you a link to reset your password</p>

        {sent ? (
          <div style={{ textAlign: 'center', padding: '24px 0' }}>
            <p style={{ fontSize: 32, marginBottom: 12 }}>📬</p>
            <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--charcoal)', marginBottom: 4 }}>Check your email</p>
            <p style={{ fontSize: 13, color: 'var(--sage-gray)', marginBottom: 20 }}>
              We've sent a reset link to {email}
            </p>
            <Link to="/login" className="btn btn--primary" style={{ display: 'inline-flex' }}>Back to sign in</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="auth-form">
            {localError && <div className="auth-error">{localError}</div>}
            <div className="form-group">
              <label className="input-label" htmlFor="forgot-email">Email</label>
              <input id="forgot-email" className="input" type="email" placeholder="you@email.com" value={email} onChange={e => setEmail(e.target.value)} autoFocus />
            </div>
            <button type="submit" className="btn btn--primary auth-submit" disabled={loading}>
              {loading ? 'Sending...' : 'Send reset link'}
            </button>
          </form>
        )}

        <p className="auth-footer">
          <Link to="/login" className="auth-link">Back to sign in</Link>
        </p>
      </motion.div>
    </div>
  );
}
