import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AuthLayout from '../components/ds/AuthLayout';
import Button from '../components/ds/Button';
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
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to check your household ledger, chores, and bills."
      footer={
        <p className="text-[13.5px] text-muted-foreground">
          Don&apos;t have an account?{' '}
          <Link
            to={codeParam ? `/signup?code=${encodeURIComponent(codeParam)}` : '/signup'}
            className="text-primary font-semibold hover:underline"
          >
            Create one
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col">
        {(localError || error) && (
          <div
            role="alert"
            className="px-3.5 py-2.5 rounded-[12px] bg-[var(--danger-soft)] text-danger border border-danger/20 text-[13px] font-medium mb-4"
          >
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

        <div className="mb-3">
          <label className={ui.label} htmlFor="login-password">
            Password
          </label>
          <div className="relative">
            <input
              id="login-password"
              className={`${ui.input} !pr-12`}
              type={showPassword ? 'text' : 'password'}
              placeholder="Your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
            <button
              type="button"
              onClick={() => setShowPassword((p) => !p)}
              className="absolute right-0 top-0 bottom-0 w-11 flex items-center justify-center text-muted-foreground hover:text-foreground rounded-r-[12px] cursor-pointer"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        <Link
          to="/forgot-password"
          className="text-[13px] text-primary font-semibold mb-5 self-end hover:underline min-h-[36px] inline-flex items-center"
        >
          Forgot password?
        </Link>

        <Button type="submit" size="lg" className="w-full" disabled={loading}>
          {loading ? 'Signing in...' : 'Sign in'}
        </Button>
      </form>
    </AuthLayout>
  );
}
