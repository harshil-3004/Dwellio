import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AuthLayout from '../components/ds/AuthLayout';
import Button from '../components/ds/Button';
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
    <AuthLayout
      title="Create your account"
      subtitle="Join Dwellio to manage your shared home."
      footer={
        <p className="text-[13.5px] text-muted-foreground">
          Already have an account?{' '}
          <Link
            to={codeParam ? `/login?code=${encodeURIComponent(codeParam)}` : '/login'}
            className="text-primary font-semibold hover:underline"
          >
            Sign in
          </Link>
        </p>
      }
    >
      {serverError && (
        <div
          role="alert"
          className="px-3.5 py-2.5 rounded-[12px] bg-[var(--danger-soft)] text-danger border border-danger/20 text-[13px] font-medium mb-4"
        >
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col" noValidate>
        <div className={ui.formGroup}>
          <label className={ui.label} htmlFor="signup-name">
            Full name *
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
          {errors.name && <p className={ui.errorText}>{errors.name}</p>}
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
          {errors.email && <p className={ui.errorText}>{errors.email}</p>}
        </div>

        <div className={ui.formGroup}>
          <label className={ui.label} htmlFor="signup-password">
            Password *
          </label>
          <div className="relative">
            <input
              id="signup-password"
              type={showPassword ? 'text' : 'password'}
              className={`${ui.input} !pr-12 ${errors.password ? ui.inputErrorBorder : ''}`}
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
              className="absolute right-0 top-0 bottom-0 w-11 flex items-center justify-center text-muted-foreground hover:text-foreground rounded-r-[12px] cursor-pointer"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {errors.password && <p className={ui.errorText}>{errors.password}</p>}
        </div>

        <div className="mb-5">
          <label className={ui.label} htmlFor="signup-confirm-password">
            Confirm password *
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
          {errors.confirmPassword && <p className={ui.errorText}>{errors.confirmPassword}</p>}
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={loading}>
          {loading ? 'Creating account...' : 'Create account'}
        </Button>
      </form>
    </AuthLayout>
  );
}
