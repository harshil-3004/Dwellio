import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { ui } from '../utils/styles';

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
    <div className="min-h-screen min-h-dvh flex items-center justify-center p-6 bg-background">
      <motion.div
        className="w-full max-w-[380px]"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <div className="text-[24px] font-extrabold text-forest tracking-[-0.5px] mb-7">dwellio</div>
        <h1 className="text-[22px] font-extrabold text-charcoal mb-1.5">Reset password</h1>
        <p className="text-[14px] text-sage-gray mb-7">We'll send you a link to reset your password</p>

        {result ? (
          <div className="text-center py-6">
            <p className="text-[32px] mb-3">{result.emailConfigured ? '📬' : '🔐'}</p>
            <p className="text-[14px] font-semibold text-charcoal mb-1.5">
              {result.emailConfigured ? 'Check your email' : 'Reset Token Generated'}
            </p>
            <p className="text-[13px] text-sage-gray mb-5 leading-normal">
              {result.emailConfigured
                ? `If an account exists for ${email}, a reset link has been sent.`
                : 'Email delivery (SMTP) is not configured on this server. Ask your administrator or check server development logs for the reset token, then continue below.'}
            </p>
            <div className="flex flex-col gap-2 items-center">
              {!result.emailConfigured && (
                <Link to="/reset-password" className={ui.btnPrimary}>
                  Enter Reset Token
                </Link>
              )}
              <Link to="/login" className={ui.btnSecondary}>
                Back to sign in
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col">
            {localError && (
              <div className="px-3.5 py-2.5 rounded-[10px] bg-danger/10 text-danger text-[13px] font-medium mb-3.5">
                {localError}
              </div>
            )}
            <div className={ui.formGroup}>
              <label className={ui.label} htmlFor="forgot-email">
                Email
              </label>
              <input
                id="forgot-email"
                className={ui.input}
                type="email"
                placeholder="you@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoFocus
              />
            </div>
            <button
              type="submit"
              className={`${ui.btnPrimary} w-full !py-3 !text-[14px] mt-1`}
              disabled={loading}
            >
              {loading ? 'Requesting...' : 'Send reset link'}
            </button>
          </form>
        )}

        <p className="text-[13px] text-sage-gray text-center mt-6">
          <Link to="/login" className="text-forest font-semibold hover:underline">
            Back to sign in
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
