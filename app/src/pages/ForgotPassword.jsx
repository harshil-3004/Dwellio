import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MailCheck, KeyRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AuthLayout from '../components/ds/AuthLayout';
import Button from '../components/ds/Button';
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
    <AuthLayout
      title="Reset password"
      subtitle="We will send you a link or token to set a new password."
      footer={
        <p className="text-[13.5px] text-muted-foreground">
          <Link to="/login" className="text-primary font-semibold hover:underline">
            Back to sign in
          </Link>
        </p>
      }
    >
      {result ? (
        <div className="text-center py-3">
          <div className="w-12 h-12 rounded-[14px] bg-[var(--brand-soft)] text-primary flex items-center justify-center mx-auto mb-3.5">
            {result.emailConfigured ? <MailCheck size={22} /> : <KeyRound size={22} />}
          </div>
          <h2 className="font-display text-[19px] font-bold text-foreground mb-2">
            {result.emailConfigured ? 'Check your email' : 'Reset token generated'}
          </h2>
          <p className="text-[13.5px] text-muted-foreground mb-5 leading-relaxed">
            {result.emailConfigured
              ? `If an account exists for ${email}, a reset link has been sent.`
              : 'Email delivery (SMTP) is not configured on this server. Ask your administrator or check server development logs for the reset token, then continue below.'}
          </p>
          <div className="flex flex-col gap-2.5">
            {!result.emailConfigured && (
              <Link to="/reset-password" className={`${ui.btnPrimary} w-full`}>
                Enter reset token
              </Link>
            )}
            <Link to="/login" className={`${ui.btnSecondary} w-full`}>
              Back to sign in
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col">
          {localError && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-[12px] bg-[var(--danger-soft)] text-danger border border-danger/20 text-[13px] font-medium mb-4"
            >
              {localError}
            </div>
          )}
          <div className="mb-5">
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
          <Button type="submit" size="lg" className="w-full" disabled={loading}>
            {loading ? 'Requesting...' : 'Send reset link'}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
