import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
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
    <div className="min-h-screen min-h-dvh flex items-center justify-center p-6 bg-background">
      <motion.div
        className="w-full max-w-[380px]"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <div className="text-[24px] font-extrabold text-forest tracking-[-0.5px] mb-7">dwellio</div>
        <h1 className="text-[22px] font-extrabold text-charcoal mb-1.5">Set new password</h1>
        <p className="text-[14px] text-sage-gray mb-7">Enter your reset token and choose a new password</p>

        <form onSubmit={handleSubmit} className="flex flex-col">
          {localError && (
            <div className="px-3.5 py-2.5 rounded-[10px] bg-danger/10 text-danger text-[13px] font-medium mb-3.5">
              {localError}
            </div>
          )}
          <div className={ui.formGroup}>
            <label className={ui.label} htmlFor="reset-token">
              Reset Token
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
              New Password
            </label>
            <div className="relative">
              <input
                id="reset-password"
                className={`${ui.input} !pr-10`}
                type={showPassword ? 'text' : 'password'}
                placeholder="At least 8 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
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
          <div className={ui.formGroup}>
            <label className={ui.label} htmlFor="reset-confirm">
              Confirm New Password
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
          <button
            type="submit"
            className={`${ui.btnPrimary} w-full !py-3 !text-[14px] mt-1`}
            disabled={loading}
          >
            {loading ? 'Resetting...' : 'Reset password'}
          </button>
        </form>

        <p className="text-[13px] text-sage-gray text-center mt-6">
          <Link to="/login" className="text-forest font-semibold hover:underline">
            Back to sign in
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
