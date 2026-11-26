import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ui } from '../utils/styles';

export default function Login() {
  const { login, loading, error } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const codeParam = searchParams.get('code') || '';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setLocalError('');
    if (!email.trim()) {
      setLocalError('Email is required');
      return;
    }
    if (!password) {
      setLocalError('Password is required');
      return;
    }

    try {
      const loggedInUser = await login(email.trim().toLowerCase(), password);
      if (!loggedInUser?.household || codeParam) {
        navigate(codeParam ? `/onboarding?code=${codeParam}` : '/onboarding');
      } else {
        navigate('/');
      }
    } catch (err) {
      setLocalError(err.message || 'Invalid email or password.');
    }
  }

  return (
    <div className="min-h-screen min-h-dvh flex items-center justify-center p-6 bg-background">
      <motion.div
        className="w-full max-w-[380px]"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <div className="text-[24px] font-extrabold text-forest tracking-[-0.5px] mb-7">dwellio</div>
        <h1 className="text-[22px] font-extrabold text-charcoal mb-1.5">Welcome back</h1>
        <p className="text-[14px] text-sage-gray mb-7">Sign in to your household</p>

        <form onSubmit={handleSubmit} className="flex flex-col">
          {(localError || error) && (
            <div className="px-3.5 py-2.5 rounded-[10px] bg-danger/10 text-danger text-[13px] font-medium mb-3.5">
              {localError || error}
            </div>
          )}
          <div className={ui.formGroup}>
            <label className={ui.label} htmlFor="login-email">
              Email
            </label>
            <input
              id="login-email"
              className={ui.input}
              type="email"
              placeholder="you@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              autoFocus
            />
          </div>
          <div className={ui.formGroup}>
            <label className={ui.label} htmlFor="login-password">
              Password
            </label>
            <div className="relative">
              <input
                id="login-password"
                className={`${ui.input} !pr-10`}
                type={showPassword ? 'text' : 'password'}
                placeholder="Your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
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
          </div>
          <Link to="/forgot-password" className="text-[12px] text-forest font-medium mb-4 self-end hover:underline">
            Forgot password?
          </Link>
          <button
            type="submit"
            className={`${ui.btnPrimary} w-full !py-3 !text-[14px] mt-1`}
            disabled={loading}
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p className="text-[13px] text-sage-gray text-center mt-6">
          Don't have an account?{' '}
          <Link
            to={codeParam ? `/signup?code=${encodeURIComponent(codeParam)}` : '/signup'}
            className="text-forest font-semibold hover:underline"
          >
            Create one
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
