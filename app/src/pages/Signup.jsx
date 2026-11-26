import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import './Auth.css';

export default function Signup() {
  const { signup, loading } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const codeParam = searchParams.get('code') || '';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');

  function validate() {
    const errs = {};

    // Name validation
    const trimmedName = name.trim();
    if (!trimmedName) {
      errs.name = 'Please enter your name';
    } else if (trimmedName.length < 2) {
      errs.name = 'Name must be at least 2 characters';
    } else if (trimmedName.length > 50) {
      errs.name = 'Name cannot exceed 50 characters';
    }

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      errs.email = 'Please enter your email address';
    } else if (!emailRegex.test(trimmedEmail)) {
      errs.email = 'Please enter a valid email address';
    }

    // Password validation (min 8 characters)
    if (!password) {
      errs.password = 'Please create a password';
    } else if (password.length < 8) {
      errs.password = 'Password must be at least 8 characters';
    }

    // Confirm password validation
    if (!confirmPassword) {
      errs.confirmPassword = 'Please confirm your password';
    } else if (password !== confirmPassword) {
      errs.confirmPassword = 'Passwords do not match';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setServerError('');

    if (!validate()) return;

    try {
      // Basic registration: full name, email (normalized), password
      await signup(name.trim(), email.trim().toLowerCase(), password);
      // Flow requirement: after registration, take user to dedicated Household Onboarding
      navigate(codeParam ? `/onboarding?code=${codeParam}` : '/onboarding');
    } catch (err) {
      setServerError(err.message || 'Failed to create account. Please try again.');
    }
  }

  return (
    <div className="auth-page">
      <motion.div
        className="auth-container"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <div className="auth-logo">dwellio</div>
        <h1 className="auth-title">Create your account</h1>
        <p className="auth-subtitle">Join Dwellio to manage your shared home</p>

        {serverError && (
          <motion.div 
            className="auth-error"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
          >
            {serverError}
          </motion.div>
        )}

        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          {/* Full Name */}
          <div className="form-group">
            <label className="input-label" htmlFor="signup-name">
              Full Name *
            </label>
            <div style={{ position: 'relative' }}>
              <input
                id="signup-name"
                className={`input ${errors.name ? 'input--error' : ''}`}
                placeholder="e.g. Harshil Sharma"
                value={name}
                onChange={e => {
                  setName(e.target.value);
                  if (errors.name) setErrors(prev => ({ ...prev, name: null }));
                }}
                autoFocus
              />
            </div>
            {errors.name && <p className="input-error" style={{ color: 'var(--terracotta)', fontSize: 11, marginTop: 4 }}>{errors.name}</p>}
          </div>

          {/* Email */}
          <div className="form-group">
            <label className="input-label" htmlFor="signup-email">
              Email *
            </label>
            <input
              id="signup-email"
              type="email"
              className={`input ${errors.email ? 'input--error' : ''}`}
              placeholder="you@email.com"
              value={email}
              onChange={e => {
                setEmail(e.target.value);
                if (errors.email) setErrors(prev => ({ ...prev, email: null }));
              }}
              autoComplete="email"
            />
            {errors.email && <p className="input-error" style={{ color: 'var(--terracotta)', fontSize: 11, marginTop: 4 }}>{errors.email}</p>}
          </div>

          {/* Password */}
          <div className="form-group">
            <label className="input-label" htmlFor="signup-password">
              Password *
            </label>
            <div style={{ position: 'relative' }}>
              <input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                className={`input ${errors.password ? 'input--error' : ''}`}
                placeholder="At least 8 characters"
                value={password}
                onChange={e => {
                  setPassword(e.target.value);
                  if (errors.password) setErrors(prev => ({ ...prev, password: null }));
                }}
                autoComplete="new-password"
                style={{ paddingRight: 40 }}
              />
              <button
                type="button"
                onClick={() => setShowPassword(p => !p)}
                style={{
                  position: 'absolute',
                  right: 12,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: 'var(--sage-gray)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                }}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {errors.password && <p className="input-error" style={{ color: 'var(--terracotta)', fontSize: 11, marginTop: 4 }}>{errors.password}</p>}
          </div>

          {/* Confirm Password */}
          <div className="form-group">
            <label className="input-label" htmlFor="signup-confirm-password">
              Confirm Password *
            </label>
            <input
              id="signup-confirm-password"
              type={showPassword ? 'text' : 'password'}
              className={`input ${errors.confirmPassword ? 'input--error' : ''}`}
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChange={e => {
                setConfirmPassword(e.target.value);
                if (errors.confirmPassword) setErrors(prev => ({ ...prev, confirmPassword: null }));
              }}
              autoComplete="new-password"
            />
            {errors.confirmPassword && <p className="input-error" style={{ color: 'var(--terracotta)', fontSize: 11, marginTop: 4 }}>{errors.confirmPassword}</p>}
          </div>

          <button
            type="submit"
            className="btn btn--primary auth-submit"
            disabled={loading}
            style={{ marginTop: 6 }}
          >
            {loading ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="auth-footer">
          Already have an account?{' '}
          <Link to={codeParam ? `/login?code=${encodeURIComponent(codeParam)}` : '/login'} className="auth-link">
            Sign in
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
