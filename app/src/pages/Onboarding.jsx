import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import QRCode from 'qrcode';
import { 
  Home, KeyRound, ArrowRight, ArrowLeft, Plus, Check, Copy, 
  Sparkles, Shield, QrCode, Share2, LogOut 
} from 'lucide-react';
import { useHousehold } from '../context/HouseholdContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import './Onboarding.css';

export default function Onboarding() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const codeParam = searchParams.get('code') || '';

  const { user, logout } = useAuth();
  const { createHousehold, joinHousehold, hasHousehold } = useHousehold();
  const toast = useToast();

  // Mode: 'choose' | 'create' | 'join' | 'created_success'
  const [mode, setMode] = useState(codeParam ? 'join' : 'choose');

  // Form states
  const [flatName, setFlatName] = useState('');
  const [locationName, setLocationName] = useState('');
  const [address, setAddress] = useState('');
  const [inviteCodeInput, setInviteCodeInput] = useState(codeParam.toUpperCase());
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Created household details for invitation display
  const [createdResult, setCreatedResult] = useState(null);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // If user already has a household, go to dashboard
  useEffect(() => {
    if (hasHousehold && mode !== 'created_success') {
      navigate('/');
    }
  }, [hasHousehold, mode, navigate]);

  // Handle Create Household
  async function handleCreate(e) {
    e.preventDefault();
    setFormError('');

    if (!flatName.trim()) {
      setFormError('Please enter your household / flat name');
      return;
    }

    setSubmitting(true);
    try {
      const shortName = flatName.trim().substring(0, 3).toUpperCase();
      const res = await createHousehold({
        name: flatName.trim(),
        shortName,
        location: locationName.trim(),
        address: address.trim(),
      });

      // Generate QR Code data URL using the invite link
      const inviteCode = res.inviteCode || `${shortName}-1000`;
      const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
      const shareUrl = `${origin}/join?code=${inviteCode}`;

      try {
        const qrData = await QRCode.toDataURL(shareUrl, {
          width: 220,
          margin: 1,
          color: {
            dark: '#243B36',
            light: '#F7F4EE',
          },
        });
        setQrCodeDataUrl(qrData);
      } catch (qrErr) {
        console.warn('Failed to generate QR code:', qrErr);
      }

      setCreatedResult({
        ...res,
        inviteCode,
        shareUrl,
      });

      setMode('created_success');
      toast.success(`Created "${flatName}"!`);
    } catch (err) {
      setFormError(err.message || 'Failed to create household. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  // Handle Join Household
  async function handleJoin(e) {
    e.preventDefault();
    setFormError('');

    const cleanCode = inviteCodeInput.trim().toUpperCase();
    if (!cleanCode) {
      setFormError('Please enter your invite code');
      return;
    }

    setSubmitting(true);
    try {
      await joinHousehold(cleanCode);
      toast.success('Successfully joined your household!');
      navigate('/');
    } catch (err) {
      setFormError(err.message || 'Invalid or expired invite code. Please verify with your flatmate.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleCopyCode(code) {
    if (!code) return;
    navigator.clipboard?.writeText(code);
    setCopiedCode(true);
    toast.success('Invite code copied to clipboard!');
    setTimeout(() => setCopiedCode(false), 2000);
  }

  function handleCopyLink(link) {
    if (!link) return;
    navigator.clipboard?.writeText(link);
    setCopiedLink(true);
    toast.success('Invite link copied to clipboard!');
    setTimeout(() => setCopiedLink(false), 2000);
  }

  const userName = user?.name || 'there';

  return (
    <div className="onboarding-page">
      <div className="onboarding-topbar">
        <div className="onboarding-logo">dwellio</div>
        <button 
          className="onboarding-logout-btn"
          onClick={() => { logout(); navigate('/login'); }}
          title="Sign out"
        >
          <LogOut size={14} />
          <span>Sign out</span>
        </button>
      </div>

      <div className="onboarding-container">
        <AnimatePresence mode="wait">
          {/* ────────────────── STEP 1: CHOOSE ────────────────── */}
          {mode === 'choose' && (
            <motion.div
              key="choose"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.25 }}
              className="onboarding-card"
            >
              <div className="onboarding-header">
                <div className="onboarding-badge">
                  <Sparkles size={13} style={{ color: 'var(--terracotta)' }} />
                  <span>Welcome to Dwellio</span>
                </div>
                <h1 className="onboarding-title">Let's get your household set up</h1>
                <p className="onboarding-subtitle">
                  Hello {userName}, choose how you'd like to get started today:
                </p>
              </div>

              <div className="onboarding-choices">
                {/* Choice 1: Create Household */}
                <button
                  className="onboarding-choice-card onboarding-choice-card--primary"
                  onClick={() => { setFormError(''); setMode('create'); }}
                >
                  <div className="onboarding-choice-icon onboarding-choice-icon--house">
                    <Home size={28} />
                  </div>
                  <div className="onboarding-choice-body">
                    <div className="onboarding-choice-title-wrap">
                      <h2 className="onboarding-choice-title">Create a Household</h2>
                      <span className="onboarding-tag">Admin</span>
                    </div>
                    <p className="onboarding-choice-desc">
                      Start a new home for your flat. You'll get an invite code and QR code to add your flatmates.
                    </p>
                  </div>
                  <div className="onboarding-choice-arrow">
                    <ArrowRight size={18} />
                  </div>
                </button>

                {/* Choice 2: Join Household */}
                <button
                  className="onboarding-choice-card"
                  onClick={() => { setFormError(''); setMode('join'); }}
                >
                  <div className="onboarding-choice-icon onboarding-choice-icon--join">
                    <KeyRound size={26} />
                  </div>
                  <div className="onboarding-choice-body">
                    <div className="onboarding-choice-title-wrap">
                      <h2 className="onboarding-choice-title">Join a Household</h2>
                      <span className="onboarding-tag onboarding-tag--member">Member</span>
                    </div>
                    <p className="onboarding-choice-desc">
                      Your flatmate already set up Dwellio? Enter their invite code to join the flat.
                    </p>
                  </div>
                  <div className="onboarding-choice-arrow">
                    <ArrowRight size={18} />
                  </div>
                </button>
              </div>
            </motion.div>
          )}

          {/* ────────────────── STEP 2A: CREATE FORM ────────────────── */}
          {mode === 'create' && (
            <motion.div
              key="create"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.25 }}
              className="onboarding-card"
            >
              <button 
                className="onboarding-back-btn" 
                onClick={() => { setFormError(''); setMode('choose'); }}
              >
                <ArrowLeft size={14} /> Back
              </button>

              <div className="onboarding-header">
                <div className="onboarding-icon-circle">
                  <Home size={24} />
                </div>
                <h1 className="onboarding-title">Name your household</h1>
                <p className="onboarding-subtitle">
                  Give your flat a name. You can invite flatmates right after this.
                </p>
              </div>

              {formError && (
                <div className="auth-error" style={{ marginBottom: 16 }}>
                  {formError}
                </div>
              )}

              <form onSubmit={handleCreate} className="onboarding-form">
                <div className="form-group">
                  <label className="input-label" htmlFor="create-flat-name">
                    Household / Flat Name *
                  </label>
                  <input
                    id="create-flat-name"
                    className="input"
                    placeholder="e.g. The Green House, Flat 402, Sunset Heights"
                    value={flatName}
                    onChange={e => setFlatName(e.target.value)}
                    autoFocus
                    required
                  />
                  <p className="input-hint">This is how your flat will be identified by roommates.</p>
                </div>

                <div className="form-group">
                  <label className="input-label" htmlFor="create-location">
                    City / Neighborhood <span className="input-optional">(optional)</span>
                  </label>
                  <input
                    id="create-location"
                    className="input"
                    placeholder="e.g. Bandra West, Mumbai"
                    value={locationName}
                    onChange={e => setLocationName(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="input-label" htmlFor="create-address">
                    Full Address <span className="input-optional">(optional)</span>
                  </label>
                  <input
                    id="create-address"
                    className="input"
                    placeholder="e.g. Block C, Green View Apartments"
                    value={address}
                    onChange={e => setAddress(e.target.value)}
                  />
                </div>

                <div className="onboarding-actions">
                  <button
                    type="submit"
                    className="btn btn--primary onboarding-submit-btn"
                    disabled={submitting || !flatName.trim()}
                  >
                    {submitting ? 'Creating household...' : 'Create Household'}
                  </button>
                </div>
              </form>
            </motion.div>
          )}

          {/* ────────────────── STEP 2B: JOIN FORM ────────────────── */}
          {mode === 'join' && (
            <motion.div
              key="join"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.25 }}
              className="onboarding-card"
            >
              <button 
                className="onboarding-back-btn" 
                onClick={() => { setFormError(''); setMode('choose'); }}
              >
                <ArrowLeft size={14} /> Back
              </button>

              <div className="onboarding-header">
                <div className="onboarding-icon-circle onboarding-icon-circle--join">
                  <KeyRound size={24} />
                </div>
                <h1 className="onboarding-title">Enter flat invite code</h1>
                <p className="onboarding-subtitle">
                  Ask your flatmate for their flat's invite code or link.
                </p>
              </div>

              {formError && (
                <div className="auth-error" style={{ marginBottom: 16 }}>
                  {formError}
                </div>
              )}

              <form onSubmit={handleJoin} className="onboarding-form">
                <div className="form-group">
                  <label className="input-label" htmlFor="join-code">
                    Invite Code *
                  </label>
                  <input
                    id="join-code"
                    className="input onboarding-code-input"
                    placeholder="e.g. GH-4821"
                    value={inviteCodeInput}
                    onChange={e => setInviteCodeInput(e.target.value.toUpperCase())}
                    autoFocus
                    required
                  />
                  <p className="input-hint" style={{ textAlign: 'center' }}>
                    Codes look like <strong>GH-4821</strong> or a 32-character link token.
                  </p>
                </div>

                <div className="onboarding-actions">
                  <button
                    type="submit"
                    className="btn btn--primary onboarding-submit-btn"
                    disabled={submitting || !inviteCodeInput.trim()}
                  >
                    {submitting ? 'Joining flat...' : 'Join Household'}
                  </button>
                </div>
              </form>
            </motion.div>
          )}

          {/* ────────────────── STEP 3: CREATED SUCCESS / INVITE FLATMATES ────────────────── */}
          {mode === 'created_success' && createdResult && (
            <motion.div
              key="created_success"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3 }}
              className="onboarding-card onboarding-card--success"
            >
              <div className="onboarding-header">
                <div className="onboarding-success-icon">
                  <Check size={28} />
                </div>
                <h1 className="onboarding-title">{createdResult.name} is ready!</h1>
                <p className="onboarding-subtitle">
                  You are the household Admin. Invite your flatmates using the code or QR below:
                </p>
              </div>

              {/* Invite Code & Share Box */}
              <div className="onboarding-invite-box">
                <div className="onboarding-code-badge">
                  <span className="onboarding-code-label">Short Invite Code</span>
                  <div className="onboarding-code-display">
                    <span className="onboarding-code-value">{createdResult.inviteCode}</span>
                    <button
                      className="btn btn--secondary btn--sm"
                      onClick={() => handleCopyCode(createdResult.inviteCode)}
                    >
                      {copiedCode ? <Check size={13} /> : <Copy size={13} />}
                      <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>

                {/* QR Code */}
                {qrCodeDataUrl && (
                  <div className="onboarding-qr-wrap">
                    <img 
                      src={qrCodeDataUrl} 
                      alt="Household Invite QR Code" 
                      className="onboarding-qr-image" 
                    />
                    <p className="onboarding-qr-hint">Scan with phone camera to join</p>
                  </div>
                )}

                {/* Copy Link Button */}
                <button
                  className="btn btn--secondary onboarding-copy-link-btn"
                  onClick={() => handleCopyLink(createdResult.shareUrl)}
                >
                  <Share2 size={14} />
                  <span>{copiedLink ? 'Invite Link Copied!' : 'Copy Shareable Link'}</span>
                </button>
              </div>

              <div className="onboarding-actions" style={{ marginTop: 24 }}>
                <button
                  className="btn btn--primary onboarding-submit-btn"
                  onClick={() => navigate('/')}
                >
                  Go to Dashboard <ArrowRight size={16} />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
