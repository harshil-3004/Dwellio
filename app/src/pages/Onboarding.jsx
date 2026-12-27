import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import QRCode from 'qrcode';
import { Home, KeyRound, ArrowRight, ArrowLeft, Check, Copy, Sparkles, Share2, LogOut } from 'lucide-react';
import { useHousehold } from '../context/HouseholdContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import LogoMark from '../components/ds/LogoMark';
import ThemeToggle from '../components/ds/ThemeToggle';
import Button from '../components/ds/Button';
import Badge from '../components/ds/Badge';
import AmbientHouseScene from '../components/ds/AmbientHouseScene';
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
          color: { dark: '#0F4C45', light: '#FFFFFF' },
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

  const inviteBanner = (
    <>
      {invitePreview?.status === 'expired' && (
        <div className="px-3.5 py-2.5 rounded-[12px] bg-[var(--warning-soft)] text-warning text-[13px] font-medium mb-4">
          {invitePreview.message}
        </div>
      )}

      {invitePreview?.status === 'invalid' && (
        <div className="px-3.5 py-2.5 rounded-[12px] bg-[var(--danger-soft)] text-danger text-[13px] font-medium mb-4">
          {invitePreview.message}
        </div>
      )}

      {invitePreview?.status === 'valid' && (
        <div className="px-3.5 py-2.5 rounded-[12px] bg-[var(--success-soft)] text-success text-[13px] font-medium mb-4">
          You&apos;re invited to join <strong>{invitePreview.householdName}</strong>!
        </div>
      )}
    </>
  );

  return (
    <div className="min-h-screen min-h-dvh bg-background text-foreground flex flex-col px-4 pt-[calc(16px+env(safe-area-inset-top,0px))] pb-[calc(32px+env(safe-area-inset-bottom,0px))]">
      <div className="flex items-center justify-between max-w-[560px] mx-auto w-full pb-4">
        <LogoMark size={30} />
        <div className="flex items-center gap-1">
          <ThemeToggle compact />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              logout();
              navigate('/login');
            }}
            title="Sign out"
          >
            <LogOut size={15} />
            <span>Sign out</span>
          </Button>
        </div>
      </div>

      <div className="max-w-[520px] w-full m-auto">
        <AnimatePresence mode="wait">
          {mode === 'choose' && (
            <motion.div
              key="choose"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.22 }}
              className="bg-card border border-border rounded-[24px] p-6 sm:p-7"
            >
              <div className="flex items-start justify-between gap-4 mb-6">
                <div className="min-w-0">
                  <Badge tone="accent" className="mb-3">
                    <Sparkles size={12} />
                    Welcome to Dwellio
                  </Badge>
                  <h1 className="font-display text-[25px] sm:text-[28px] font-extrabold text-foreground tracking-[-0.03em] leading-[1.15] mb-2">
                    Let&apos;s set up your household
                  </h1>
                  <p className="text-[14px] text-muted-foreground leading-relaxed m-0">
                    Hello {userName}, choose how you&apos;d like to get started:
                  </p>
                </div>
                <div className="hidden sm:block w-[96px] h-[96px] shrink-0">
                  <AmbientHouseScene tone="surface" className="w-full h-full" />
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  className="group flex items-center gap-4 p-4 sm:p-5 bg-card border border-primary/25 rounded-[18px] text-left w-full hover:border-primary transition-colors cursor-pointer"
                  onClick={() => {
                    setFormError('');
                    setMode('create');
                  }}
                >
                  <div className="w-12 h-12 rounded-[14px] bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                    <Home size={23} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <h2 className="font-display text-[16px] font-bold text-foreground m-0">
                        Create a household
                      </h2>
                      <Badge tone="brand">Admin</Badge>
                    </div>
                    <p className="text-[12.5px] text-muted-foreground leading-relaxed m-0">
                      Start a new home for your flat. Get an invite code and QR code to add flatmates.
                    </p>
                  </div>
                  <ArrowRight size={18} className="text-muted-foreground group-hover:text-primary shrink-0 transition-colors" />
                </button>

                <button
                  type="button"
                  className="group flex items-center gap-4 p-4 sm:p-5 bg-card border border-border rounded-[18px] text-left w-full hover:border-primary transition-colors cursor-pointer"
                  onClick={() => {
                    setFormError('');
                    setMode('join');
                  }}
                >
                  <div className="w-12 h-12 rounded-[14px] bg-secondary text-primary flex items-center justify-center shrink-0">
                    <KeyRound size={22} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <h2 className="font-display text-[16px] font-bold text-foreground m-0">
                        Join a household
                      </h2>
                      <Badge tone="neutral">Member</Badge>
                    </div>
                    <p className="text-[12.5px] text-muted-foreground leading-relaxed m-0">
                      Your flatmate already set up Dwellio? Enter their invite code to join.
                    </p>
                  </div>
                  <ArrowRight size={18} className="text-muted-foreground group-hover:text-primary shrink-0 transition-colors" />
                </button>
              </div>
            </motion.div>
          )}

          {mode === 'create' && (
            <motion.div
              key="create"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.22 }}
              className="bg-card border border-border rounded-[24px] p-6 sm:p-7"
            >
              <Button
                variant="ghost"
                size="sm"
                className="-ml-2 mb-4"
                onClick={() => {
                  setFormError('');
                  setMode('choose');
                }}
              >
                <ArrowLeft size={15} /> Back
              </Button>

              <div className="mb-5">
                <div className="w-12 h-12 rounded-[14px] bg-[var(--brand-soft)] text-primary flex items-center justify-center mb-4">
                  <Home size={22} />
                </div>
                <h1 className="font-display text-[24px] font-extrabold text-foreground tracking-[-0.03em] leading-[1.15] mb-1.5">
                  Name your household
                </h1>
                <p className="text-[13.5px] text-muted-foreground leading-relaxed m-0">
                  Give your flat a name. You can invite flatmates right after this.
                </p>
              </div>

              {inviteBanner}

              {formError && (
                <div role="alert" className="px-3.5 py-2.5 rounded-[12px] bg-[var(--danger-soft)] text-danger text-[13px] font-medium mb-4">
                  {formError}
                </div>
              )}

              <form onSubmit={handleCreate} className="flex flex-col gap-4">
                <div>
                  <label className={ui.label} htmlFor="create-flat-name">
                    Household or flat name *
                  </label>
                  <input
                    id="create-flat-name"
                    className={ui.input}
                    placeholder="e.g. The Green House, Flat 402"
                    value={flatName}
                    onChange={(e) => setFlatName(e.target.value)}
                    autoFocus
                    required
                  />
                  <p className="text-[12px] text-muted-foreground mt-1">
                    This is how your flat will be identified by roommates.
                  </p>
                </div>

                <div>
                  <label className={ui.label} htmlFor="create-location">
                    City or neighborhood <span className="font-normal text-muted-foreground">(optional)</span>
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
                    Full address <span className="font-normal text-muted-foreground">(optional)</span>
                  </label>
                  <input
                    id="create-address"
                    className={ui.input}
                    placeholder="e.g. Block C, Green View Apartments"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>

                <Button type="submit" size="lg" className="w-full mt-1" disabled={submitting || !flatName.trim()}>
                  {submitting ? 'Creating household...' : 'Create household'}
                </Button>
              </form>
            </motion.div>
          )}

          {mode === 'join' && (
            <motion.div
              key="join"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.22 }}
              className="bg-card border border-border rounded-[24px] p-6 sm:p-7"
            >
              <Button
                variant="ghost"
                size="sm"
                className="-ml-2 mb-4"
                onClick={() => {
                  setFormError('');
                  setMode('choose');
                }}
              >
                <ArrowLeft size={15} /> Back
              </Button>

              <div className="mb-5">
                <div className="w-12 h-12 rounded-[14px] bg-[var(--accent-soft)] text-accent flex items-center justify-center mb-4">
                  <KeyRound size={22} />
                </div>
                <h1 className="font-display text-[24px] font-extrabold text-foreground tracking-[-0.03em] leading-[1.15] mb-1.5">
                  Enter flat invite code
                </h1>
                <p className="text-[13.5px] text-muted-foreground leading-relaxed m-0">
                  Ask your flatmate for their flat&apos;s invite code or link.
                </p>
              </div>

              {inviteBanner}

              {formError && (
                <div role="alert" className="px-3.5 py-2.5 rounded-[12px] bg-[var(--danger-soft)] text-danger text-[13px] font-medium mb-4">
                  {formError}
                </div>
              )}

              <form onSubmit={handleJoin} className="flex flex-col gap-4">
                <div>
                  <label className={ui.label} htmlFor="join-code">
                    Invite code *
                  </label>
                  <input
                    id="join-code"
                    className={`${ui.input} !text-[20px] font-extrabold tracking-[4px] text-center !py-3.5 tabular-nums`}
                    placeholder="GH-4821"
                    value={inviteCodeInput}
                    onChange={(e) => setInviteCodeInput(e.target.value)}
                    autoFocus
                    required
                  />
                  <p className="text-[12px] text-muted-foreground mt-1.5 text-center">
                    Codes look like <strong>GH-4821</strong> or a 32-character link token.
                  </p>
                </div>

                <Button type="submit" size="lg" className="w-full mt-1" disabled={submitting || !inviteCodeInput.trim()}>
                  {submitting ? 'Joining flat...' : 'Join household'}
                </Button>
              </form>
            </motion.div>
          )}

          {mode === 'created_success' && createdResult && (
            <motion.div
              key="created_success"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.25 }}
              className="bg-card border border-border rounded-[24px] p-6 sm:p-7 text-center"
            >
              <div className="mb-6">
                <div className="w-14 h-14 rounded-full bg-success text-white flex items-center justify-center mx-auto mb-4">
                  <Check size={28} strokeWidth={2.6} />
                </div>
                <h1 className="font-display text-[24px] font-extrabold text-foreground tracking-[-0.03em] leading-[1.15] mb-2">
                  {createdResult.name} is ready
                </h1>
                <p className="text-[13.5px] text-muted-foreground leading-relaxed m-0">
                  You are the household Admin. Invite flatmates using the code or QR below.
                </p>
              </div>

              <div className="bg-background border border-border rounded-[18px] p-4 sm:p-5 flex flex-col gap-4 items-center">
                <div className="w-full">
                  <span className="text-[12px] font-semibold text-muted-foreground block mb-1.5">
                    Short invite code
                  </span>
                  <div className="flex items-center justify-between bg-card border border-border rounded-[12px] px-3 py-2 gap-2">
                    <span className="font-display text-[19px] font-extrabold tracking-[3px] text-foreground flex-1 text-center tabular-nums">
                      {createdResult.inviteCode}
                    </span>
                    <Button variant="secondary" size="sm" onClick={() => handleCopyCode(createdResult.inviteCode)}>
                      {copiedCode ? <Check size={14} /> : <Copy size={14} />}
                      <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                    </Button>
                  </div>
                </div>

                {qrCodeDataUrl && (
                  <div className="flex flex-col items-center bg-white p-3.5 rounded-[16px] border border-border">
                    <img
                      src={qrCodeDataUrl}
                      alt="Household Invite QR Code"
                      className="w-[180px] h-[180px] block rounded-lg"
                    />
                    <p className="text-[11.5px] font-semibold text-[#4E605B] mt-2 m-0">
                      Scan with phone camera to join
                    </p>
                  </div>
                )}

                <Button variant="secondary" className="w-full" onClick={() => handleCopyLink(createdResult.shareUrl)}>
                  <Share2 size={15} />
                  <span>{copiedLink ? 'Invite link copied!' : 'Copy shareable link'}</span>
                </Button>
              </div>

              <Button size="lg" className="w-full mt-6" onClick={() => navigate('/')}>
                Go to dashboard <ArrowRight size={16} />
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
