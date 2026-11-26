import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ui } from '../utils/styles';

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
    const trimmedName = name.trim();
    if (!trimmedName) errs.name = 'Please enter your name';
    else if (trimmedName.length < 2) errs.name = 'Name must be at least 2 characters';
    else if (trimmedName.length > 50) errs.name = 'Name cannot exceed 50 characters';

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const trimmedEmail = email.trim();
    if (!trimmedEmail) errs.email = 'Please enter your email address';
    else if (!emailRegex.test(trimmedEmail)) errs.email = 'Please enter a valid email address';

    if (!password) errs.password = 'Please create a password';
    else if (password.length < 8) errs.password = 'Password must be at least 8 characters';

    if (!confirmPassword) errs.confirmPassword = 'Please confirm your password';
    else if (password !== confirmPassword) errs.confirmPassword = 'Passwords do not match';

    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setServerError('');
    if (!validate()) return;

    try {
      await signup(name.trim(), email.trim().toLowerCase(), password);
      navigate(codeParam ? `/onboarding?code=${codeParam}` : '/onboarding');
    } catch (err) {
      setServerError(err.message || 'Failed to create account. Please try again.');
    }
  }

  return (
    <div className="min-h-screen min-h-dvh flex items-center justify-center p-6 bg-background">
      <motion.div
        className="w-full max-w-[380px]"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <div className="text-[24px] font-extrabold text-forest tracking-[-0.5px] mb-7">dwellio</div>
        <h1 className="text-[22px] font-extrabold text-charcoal mb-1.5">Create your account</h1>
        <p className="text-[14px] text-sage-gray mb-7">Join Dwellio to manage your shared home</p>

        {serverError && (
          <motion.div
            className="px-3.5 py-2.5 rounded-[10px] bg-danger/10 text-danger text-[13px] font-medium mb-3.5"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
          >
            {serverError}
          </motion.div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col" noValidate>
          <div className={ui.formGroup}>
            <label className={ui.label} htmlFor="signup-name">
              Full Name *
            </label>
            <input
              id="signup-name"
              className={`${ui.input} ${errors.name ? ui.inputErrorBorder : ''}`}
              placeholder="e.g. Harshil Sharma"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) setErrors((prev) => ({ ...prev, name: null }));
              }}
              autoFocus
            />
            {errors.name && <p className="text-terracotta text-[11px] mt-1">{errors.name}</p>}
          </div>

          <div className={ui.formGroup}>
            <label className={ui.label} htmlFor="signup-email">
              Email *
            </label>
            <input
              id="signup-email"
              type="email"
              className={`${ui.input} ${errors.email ? ui.inputErrorBorder : ''}`}
              placeholder="you@email.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (errors.email) setErrors((prev) => ({ ...prev, email: null }));
              }}
              autoComplete="email"
            />
            {errors.email && <p className="text-terracotta text-[11px] mt-1">{errors.email}</p>}
          </div>

          <div className={ui.formGroup}>
            <label className={ui.label} htmlFor="signup-password">
              Password *
            </label>
            <div className="relative">
              <input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                className={`${ui.input} !pr-10 ${errors.password ? ui.inputErrorBorder : ''}`}
                placeholder="At least 8 characters"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errors.password) setErrors((prev) => ({ ...prev, password: null }));
                }}
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword((p) => !p)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-sage-gray flex items-center"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {errors.password && <p className="text-terracotta text-[11px] mt-1">{errors.password}</p>}
          </div>

          <div className={ui.formGroup}>
            <label className={ui.label} htmlFor="signup-confirm-password">
              Confirm Password *
            </label>
            <input
              id="signup-confirm-password"
              type={showPassword ? 'text' : 'password'}
              className={`${ui.input} ${errors.confirmPassword ? ui.inputErrorBorder : ''}`}
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (errors.confirmPassword) setErrors((prev) => ({ ...prev, confirmPassword: null }));
              }}
              autoComplete="new-password"
            />
            {errors.confirmPassword && <p className="text-terracotta text-[11px] mt-1">{errors.confirmPassword}</p>}
          </div>

          <button
            type="submit"
            className={`${ui.btnPrimary} w-full !py-3 !text-[14px] mt-1.5`}
            disabled={loading}
          >
            {loading ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="text-[13px] text-sage-gray text-center mt-6">
          Already have an account?{' '}
          <Link
            to={codeParam ? `/login?code=${encodeURIComponent(codeParam)}` : '/login'}
            className="text-forest font-semibold hover:underline"
          >
            Sign in
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
