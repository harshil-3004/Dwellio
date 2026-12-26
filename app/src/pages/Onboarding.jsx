import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import QRCode from 'qrcode';
import { Home, KeyRound, ArrowRight, ArrowLeft, Check, Copy, Sparkles, Share2, LogOut } from 'lucide-react';
import { useHousehold } from '../context/HouseholdContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../utils/api';
import { ui } from '../utils/styles';

export default function Onboarding() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const storedPending =
    typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('dwellio_pending_invite') || '' : '';
  const codeParam = searchParams.get('code') || storedPending;

  const { user, logout } = useAuth();
  const { createHousehold, joinHousehold, hasHousehold } = useHousehold();
  const toast = useToast();

  const [mode, setMode] = useState(codeParam ? 'join' : 'choose');
  const [flatName, setFlatName] = useState('');
  const [locationName, setLocationName] = useState('');
  const [address, setAddress] = useState('');
  const [inviteCodeInput, setInviteCodeInput] = useState(codeParam);
  const [invitePreview, setInvitePreview] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!codeParam) return;
    let active = true;
    api
      .get(`/households/invite-preview?code=${encodeURIComponent(codeParam)}`)
      .then((res) => {
        if (active && res) setInvitePreview(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [codeParam]);

  const [createdResult, setCreatedResult] = useState(null);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (hasHousehold && mode !== 'created_success') {
      navigate('/');
    }
  }, [hasHousehold, mode, navigate]);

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

      const inviteCode = res.inviteCode || `${shortName}-1000`;
      const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
      const shareUrl = `${origin}/join?code=${inviteCode}`;

      try {
        const qrData = await QRCode.toDataURL(shareUrl, {
          width: 220,
          margin: 1,
          color: { dark: '#243B36', light: '#F7F4EE' },
        });
        setQrCodeDataUrl(qrData);
      } catch (qrErr) {
        console.warn('Failed to generate QR code:', qrErr);
      }

      setCreatedResult({ ...res, inviteCode, shareUrl });
      setMode('created_success');
      toast.success(`Created "${flatName}"!`);
    } catch (err) {
      setFormError(err.message || 'Failed to create household. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleJoin(e) {
    e.preventDefault();
    setFormError('');

    const cleanCode = inviteCodeInput.trim();
    if (!cleanCode) {
      setFormError('Please enter your invite code');
      return;
    }

    setSubmitting(true);
    try {
      await joinHousehold(cleanCode);
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.removeItem('dwellio_pending_invite');
      }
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
    <div className="min-h-screen min-h-dvh bg-background flex flex-col px-4 pt-4 pb-10">
      <div className="flex items-center justify-between max-w-[480px] mx-auto w-full px-1 pt-2 pb-4">
        <div className="text-[24px] font-bold text-forest tracking-[-0.5px]">dwellio</div>
        <button
          type="button"
          className="text-sage-gray text-[12px] font-medium flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-forest/5 hover:text-charcoal transition-all duration-200"
          onClick={() => {
            logout();
            navigate('/login');
          }}
          title="Sign out"
        >
          <LogOut size={14} />
          <span>Sign out</span>
        </button>
      </div>

      <div className="max-w-[480px] w-full m-auto">
        <AnimatePresence mode="wait">
          {mode === 'choose' && (
            <motion.div
              key="choose"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.25 }}
              className="bg-card border border-border rounded-[20px] px-6 py-7 shadow-[0_4px_20px_rgba(36,59,54,0.04)]"
            >
              <div className="mb-6">
                <div className="inline-flex items-center gap-1.5 bg-terracotta/10 text-terracotta px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-[0.5px] mb-3">
                  <Sparkles size={13} className="text-terracotta" />
                  <span>Welcome to Dwellio</span>
                </div>
                <h1 className="text-[22px] font-bold text-charcoal tracking-[-0.4px] leading-[1.25] mb-2">
                  Let's get your household set up
                </h1>
                <p className="text-[13px] text-sage-gray leading-normal m-0">
                  Hello {userName}, choose how you'd like to get started today:
                </p>
              </div>

              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  className="group flex items-center gap-4 px-4 py-[18px] bg-card border-[1.5px] border-forest/20 rounded-2xl text-left w-full hover:-translate-y-0.5 hover:border-forest hover:shadow-[0_6px_16px_rgba(36,59,54,0.08)] transition-all duration-200"
                  onClick={() => {
                    setFormError('');
                    setMode('create');
                  }}
                >
                  <div className="w-[50px] h-[50px] rounded-[14px] bg-forest text-ivory flex items-center justify-center shrink-0">
                    <Home size={28} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h2 className="text-[15px] font-bold text-charcoal m-0">Create a Household</h2>
                      <span className="text-[10px] font-bold uppercase bg-forest/10 text-forest px-1.5 py-0.5 rounded">
                        Admin
                      </span>
                    </div>
                    <p className="text-[12px] text-sage-gray leading-[1.4] m-0">
                      Start a new home for your flat. You'll get an invite code and QR code to add your flatmates.
                    </p>
                  </div>
                  <div className="text-sage-gray shrink-0 group-hover:translate-x-[3px] group-hover:text-forest transition-all duration-200">
                    <ArrowRight size={18} />
                  </div>
                </button>

                <button
                  type="button"
                  className="group flex items-center gap-4 px-4 py-[18px] bg-card border-[1.5px] border-border rounded-2xl text-left w-full hover:-translate-y-0.5 hover:border-forest hover:shadow-[0_6px_16px_rgba(36,59,54,0.08)] transition-all duration-200"
                  onClick={() => {
                    setFormError('');
                    setMode('join');
                  }}
                >
                  <div className="w-[50px] h-[50px] rounded-[14px] bg-secondary text-forest flex items-center justify-center shrink-0">
                    <KeyRound size={26} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h2 className="text-[15px] font-bold text-charcoal m-0">Join a Household</h2>
                      <span className="text-[10px] font-bold uppercase bg-sage-gray/12 text-sage-gray px-1.5 py-0.5 rounded">
                        Member
                      </span>
                    </div>
                    <p className="text-[12px] text-sage-gray leading-[1.4] m-0">
                      Your flatmate already set up Dwellio? Enter their invite code to join the flat.
                    </p>
                  </div>
                  <div className="text-sage-gray shrink-0 group-hover:translate-x-[3px] group-hover:text-forest transition-all duration-200">
                    <ArrowRight size={18} />
                  </div>
                </button>
              </div>
            </motion.div>
          )}

          {mode === 'create' && (
            <motion.div
              key="create"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.25 }}
              className="bg-card border border-border rounded-[20px] px-6 py-7 shadow-[0_4px_20px_rgba(36,59,54,0.04)]"
            >
              <button
                type="button"
                className="text-sage-gray text-[12px] font-semibold inline-flex items-center gap-1 px-2 py-1 -ml-2 mb-3 rounded-md hover:text-charcoal hover:bg-secondary transition-colors"
                onClick={() => {
                  setFormError('');
                  setMode('choose');
                }}
              >
                <ArrowLeft size={14} /> Back
              </button>

              <div className="mb-6">
                <div className="w-12 h-12 rounded-[14px] bg-forest/10 text-forest flex items-center justify-center mb-4">
                  <Home size={24} />
                </div>
                <h1 className="text-[22px] font-bold text-charcoal tracking-[-0.4px] leading-[1.25] mb-2">
                  Name your household
                </h1>
                <p className="text-[13px] text-sage-gray leading-normal m-0">
                  Give your flat a name. You can invite flatmates right after this.
                </p>
              </div>

              {invitePreview?.status === 'expired' && (
                <div className="px-3.5 py-2.5 rounded-[10px] bg-warning/15 text-warning text-[13px] font-medium mb-4">
                  {invitePreview.message}
                </div>
              )}

              {invitePreview?.status === 'invalid' && (
                <div className="px-3.5 py-2.5 rounded-[10px] bg-danger/10 text-danger text-[13px] font-medium mb-4">
                  {invitePreview.message}
                </div>
              )}

              {invitePreview?.status === 'valid' && (
                <div className="px-3.5 py-2.5 rounded-[10px] bg-success/12 text-success text-[13px] font-medium mb-4">
                  You&apos;re invited to join <strong>{invitePreview.householdName}</strong>!
                </div>
              )}

              {formError && (
                <div className="px-3.5 py-2.5 rounded-[10px] bg-danger/10 text-danger text-[13px] font-medium mb-4">
                  {formError}
                </div>
              )}

              <form onSubmit={handleCreate} className="flex flex-col gap-4">
                <div>
                  <label className={ui.label} htmlFor="create-flat-name">
                    Household / Flat Name *
                  </label>
                  <input
                    id="create-flat-name"
                    className={ui.input}
                    placeholder="e.g. The Green House, Flat 402, Sunset Heights"
                    value={flatName}
                    onChange={(e) => setFlatName(e.target.value)}
                    autoFocus
                    required
                  />
                  <p className="text-[11px] text-sage-gray mt-1">
                    This is how your flat will be identified by roommates.
                  </p>
                </div>

                <div>
                  <label className={ui.label} htmlFor="create-location">
                    City / Neighborhood <span className="font-normal text-sage-gray">(optional)</span>
                  </label>
                  <input
                    id="create-location"
                    className={ui.input}
                    placeholder="e.g. Bandra West, Mumbai"
                    value={locationName}
                    onChange={(e) => setLocationName(e.target.value)}
                  />
                </div>

                <div>
                  <label className={ui.label} htmlFor="create-address">
                    Full Address <span className="font-normal text-sage-gray">(optional)</span>
                  </label>
                  <input
                    id="create-address"
                    className={ui.input}
                    placeholder="e.g. Block C, Green View Apartments"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>

                <button
                  type="submit"
                  className={`${ui.btnPrimary} w-full !p-3.5 !text-[14px] !font-bold !rounded-xl gap-2`}
                  disabled={submitting || !flatName.trim()}
                >
                  {submitting ? 'Creating household...' : 'Create Household'}
                </button>
              </form>
            </motion.div>
          )}

          {mode === 'join' && (
            <motion.div
              key="join"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.25 }}
              className="bg-card border border-border rounded-[20px] px-6 py-7 shadow-[0_4px_20px_rgba(36,59,54,0.04)]"
            >
              <button
                type="button"
                className="text-sage-gray text-[12px] font-semibold inline-flex items-center gap-1 px-2 py-1 -ml-2 mb-3 rounded-md hover:text-charcoal hover:bg-secondary transition-colors"
                onClick={() => {
                  setFormError('');
                  setMode('choose');
                }}
              >
                <ArrowLeft size={14} /> Back
              </button>

              <div className="mb-6">
                <div className="w-12 h-12 rounded-[14px] bg-terracotta/10 text-terracotta flex items-center justify-center mb-4">
                  <KeyRound size={24} />
                </div>
                <h1 className="text-[22px] font-bold text-charcoal tracking-[-0.4px] leading-[1.25] mb-2">
                  Enter flat invite code
                </h1>
                <p className="text-[13px] text-sage-gray leading-normal m-0">
                  Ask your flatmate for their flat's invite code or link.
                </p>
              </div>

              {invitePreview?.status === 'expired' && (
                <div className="px-3.5 py-2.5 rounded-[10px] bg-warning/15 text-warning text-[13px] font-medium mb-4">
                  {invitePreview.message}
                </div>
              )}

              {invitePreview?.status === 'invalid' && (
                <div className="px-3.5 py-2.5 rounded-[10px] bg-danger/10 text-danger text-[13px] font-medium mb-4">
                  {invitePreview.message}
                </div>
              )}

              {invitePreview?.status === 'valid' && (
                <div className="px-3.5 py-2.5 rounded-[10px] bg-success/12 text-success text-[13px] font-medium mb-4">
                  You&apos;re invited to join <strong>{invitePreview.householdName}</strong>!
                </div>
              )}

              {formError && (
                <div className="px-3.5 py-2.5 rounded-[10px] bg-danger/10 text-danger text-[13px] font-medium mb-4">
                  {formError}
                </div>
              )}

              <form onSubmit={handleJoin} className="flex flex-col gap-4">
                <div>
                  <label className={ui.label} htmlFor="join-code">
                    Invite Code *
                  </label>
                  <input
                    id="join-code"
                    className={`${ui.input} !text-[20px] font-extrabold tracking-[4px] text-center !p-3.5`}
                    placeholder="e.g. GH-4821"
                    value={inviteCodeInput}
                    onChange={(e) => setInviteCodeInput(e.target.value)}
                    autoFocus
                    required
                  />
                  <p className="text-[11px] text-sage-gray mt-1 text-center">
                    Codes look like <strong>GH-4821</strong> or a 32-character link token.
                  </p>
                </div>

                <button
                  type="submit"
                  className={`${ui.btnPrimary} w-full !p-3.5 !text-[14px] !font-bold !rounded-xl gap-2`}
                  disabled={submitting || !inviteCodeInput.trim()}
                >
                  {submitting ? 'Joining flat...' : 'Join Household'}
                </button>
              </form>
            </motion.div>
          )}

          {mode === 'created_success' && createdResult && (
            <motion.div
              key="created_success"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3 }}
              className="bg-card border border-border rounded-[20px] px-6 py-7 shadow-[0_4px_20px_rgba(36,59,54,0.04)] text-center"
            >
              <div className="mb-6">
                <div className="w-14 h-14 rounded-full bg-success text-white flex items-center justify-center mx-auto mb-4 shadow-[0_4px_12px_rgba(111,143,114,0.3)]">
                  <Check size={28} />
                </div>
                <h1 className="text-[22px] font-bold text-charcoal tracking-[-0.4px] leading-[1.25] mb-2">
                  {createdResult.name} is ready!
                </h1>
                <p className="text-[13px] text-sage-gray leading-normal m-0">
                  You are the household Admin. Invite your flatmates using the code or QR below:
                </p>
              </div>

              <div className="bg-ivory border border-border rounded-2xl px-4 py-5 flex flex-col gap-4 items-center">
                <div className="w-full">
                  <span className="text-[11px] font-bold uppercase text-sage-gray tracking-[0.5px] block mb-1.5">
                    Short Invite Code
                  </span>
                  <div className="flex items-center justify-between bg-card border border-border rounded-[10px] px-3 py-2 gap-2">
                    <span className="text-[18px] font-extrabold tracking-[3px] text-charcoal flex-1 text-center">
                      {createdResult.inviteCode}
                    </span>
                    <button
                      type="button"
                      className={`${ui.btnSecondary} ${ui.btnSm}`}
                      onClick={() => handleCopyCode(createdResult.inviteCode)}
                    >
                      {copiedCode ? <Check size={13} /> : <Copy size={13} />}
                      <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>

                {qrCodeDataUrl && (
                  <div className="flex flex-col items-center bg-white p-3 rounded-[14px] border border-border shadow-[0_2px_8px_rgba(36,59,54,0.04)]">
                    <img
                      src={qrCodeDataUrl}
                      alt="Household Invite QR Code"
                      className="w-[180px] h-[180px] block rounded-lg"
                    />
                    <p className="text-[11px] font-semibold text-sage-gray mt-1.5 m-0">
                      Scan with phone camera to join
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  className={`${ui.btnSecondary} w-full !p-2.5 !text-[13px] !font-semibold`}
                  onClick={() => handleCopyLink(createdResult.shareUrl)}
                >
                  <Share2 size={14} />
                  <span>{copiedLink ? 'Invite Link Copied!' : 'Copy Shareable Link'}</span>
                </button>
              </div>

              <div className="mt-6">
                <button
                  type="button"
                  className={`${ui.btnPrimary} w-full !p-3.5 !text-[14px] !font-bold !rounded-xl gap-2`}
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
