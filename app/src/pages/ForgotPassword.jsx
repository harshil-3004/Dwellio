import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import './Auth.css';

export default function ForgotPassword() {
  const { forgotPassword, loading } = useAuth();
  const [email, setEmail] = useState('');
  const [result, setResult] = useState(null);
  const [localError, setLocalError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setLocalError('');
    if (!email.trim()) {
      setLocalError('Email is required');
      return;
    }
    try {
      const res = await forgotPassword(email);
      setResult(res);
    } catch (err) {
      setLocalError(err.message || 'Unable to request password reset');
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

        {result ? (
          <div style={{ textAlign: 'center', padding: '24px 0' }}>
            <p style={{ fontSize: 32, marginBottom: 12 }}>{result.emailConfigured ? '📬' : '🔐'}</p>
            <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--charcoal)', marginBottom: 6 }}>
              {result.emailConfigured ? 'Check your email' : 'Reset Token Generated'}
            </p>
            <p style={{ fontSize: 13, color: 'var(--sage-gray)', marginBottom: 20, lineHeight: 1.5 }}>
              {result.emailConfigured
                ? `If an account exists for ${email}, a reset link has been sent.`
                : 'Email delivery (SMTP) is not configured on this server. Ask your administrator or check server development logs for the reset token, then continue below.'}
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
              {!result.emailConfigured && (
                <Link to="/reset-password" className="btn btn--primary" style={{ display: 'inline-flex' }}>
                  Enter Reset Token
                </Link>
              )}
              <Link to="/login" className="btn btn--secondary" style={{ display: 'inline-flex' }}>
                Back to sign in
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="auth-form">
            {localError && <div className="auth-error">{localError}</div>}
            <div className="form-group">
              <label className="input-label" htmlFor="forgot-email">Email</label>
              <input
                id="forgot-email"
                className="input"
                type="email"
                placeholder="you@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoFocus
              />
            </div>
            <button type="submit" className="btn btn--primary auth-submit" disabled={loading}>
              {loading ? 'Requesting...' : 'Send reset link'}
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
