import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import AuthLayout from '../components/ds/AuthLayout';
import Button from '../components/ds/Button';
import { ui } from '../utils/styles';

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { resetPassword, loading } = useAuth();
  const toast = useToast();

  const [token, setToken] = useState(searchParams.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setLocalError('');
    if (!token.trim()) {
      setLocalError('Reset token is required');
      return;
    }
    if (newPassword.length < 8) {
      setLocalError('Password must be at least 8 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      setLocalError('Passwords do not match');
      return;
    }

    try {
      await resetPassword(token.trim(), newPassword);
      toast.success('Password reset successfully! Please sign in.');
      navigate('/login');
    } catch (err) {
      setLocalError(err.message || 'Invalid or expired reset token');
    }
  }

  return (
    <AuthLayout
      title="Set new password"
      subtitle="Enter your reset token and choose a new password."
      footer={
        <p className="text-[13.5px] text-muted-foreground">
          <Link to="/login" className="text-primary font-semibold hover:underline">
            Back to sign in
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col">
        {localError && (
          <div
            role="alert"
            className="px-3.5 py-2.5 rounded-[12px] bg-[var(--danger-soft)] text-danger border border-danger/20 text-[13px] font-medium mb-4"
          >
            {localError}
          </div>
        )}

        <div className={ui.formGroup}>
          <label className={ui.label} htmlFor="reset-token">
            Reset token
          </label>
          <input
            id="reset-token"
            className={ui.input}
            placeholder="Paste your reset token"
            value={token}
            onChange={(e) => setToken(e.target.value)}
          />
        </div>

        <div className={ui.formGroup}>
          <label className={ui.label} htmlFor="reset-password">
            New password
          </label>
          <div className="relative">
            <input
              id="reset-password"
              className={`${ui.input} !pr-12`}
              type={showPassword ? 'text' : 'password'}
              placeholder="At least 8 characters"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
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

        <div className="mb-5">
          <label className={ui.label} htmlFor="reset-confirm">
            Confirm new password
          </label>
          <input
            id="reset-confirm"
            className={ui.input}
            type={showPassword ? 'text' : 'password'}
            placeholder="Re-enter new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={loading}>
          {loading ? 'Resetting...' : 'Reset password'}
        </Button>
      </form>
    </AuthLayout>
  );
}
