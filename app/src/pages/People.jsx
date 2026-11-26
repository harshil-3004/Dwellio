import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import QRCode from 'qrcode';
import { Bell, MapPin, Wifi, Shield, X, Check, Copy, RefreshCw, Plus, KeyRound, Share2, QrCode } from 'lucide-react';
import { useHousehold } from '../context/HouseholdContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/ui/Avatar';
import Modal from '../components/ui/Modal';
import './People.css';

const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } };
const fadeUp = { hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0, transition: { duration: 0.25 } } };

export default function People() {
  const { user } = useAuth();
  const { 
    household, houseRules, members, announcements, 
    addAnnouncement, generateInviteCode, joinHousehold, createHousehold, hasHousehold 
  } = useHousehold();
  const toast = useToast();

  const [showAnnouncement, setShowAnnouncement] = useState(false);
  const [newAnnouncement, setNewAnnouncement] = useState('');
  const [showInvite, setShowInvite] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [generatingCode, setGeneratingCode] = useState(false);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Setup inputs
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [flatName, setFlatName] = useState('');
  const [shortName, setShortName] = useState('');
  const [locationName, setLocationName] = useState('');

  // Generate QR code whenever invite modal opens or inviteCode changes
  useEffect(() => {
    if (household?.inviteCode && showInvite) {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
      const shareUrl = `${origin}/join?code=${household.inviteCode}`;
      QRCode.toDataURL(shareUrl, {
        width: 200,
        margin: 1,
        color: { dark: '#243B36', light: '#FFFFFF' },
      })
        .then(setQrCodeDataUrl)
        .catch(err => console.warn('QR code gen error:', err));
    }
  }, [household?.inviteCode, showInvite]);

  async function handlePost() {
    if (!newAnnouncement.trim()) return;
    setSubmitting(true);
    try {
      await addAnnouncement(newAnnouncement.trim());
      setNewAnnouncement('');
      setShowAnnouncement(false);
      toast.success('Announcement posted');
    } catch (err) {
      toast.error(err.message || 'Failed to post announcement');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGenerateCode() {
    setGeneratingCode(true);
    try {
      const res = await generateInviteCode(household?.id);
      toast.success(`New invite code: ${res.inviteCode}`);
    } catch (err) {
      toast.error(err.message || 'Failed to generate code (Admin only)');
    } finally {
      setGeneratingCode(false);
    }
  }

  async function handleJoinFlat(e) {
    e.preventDefault();
    if (!inviteCodeInput.trim()) return;
    setSubmitting(true);
    try {
      await joinHousehold(inviteCodeInput.trim().toUpperCase());
      toast.success('Joined flat successfully!');
      setShowJoinModal(false);
    } catch (err) {
      toast.error(err.message || 'Failed to join flat');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateFlat(e) {
    e.preventDefault();
    if (!flatName.trim()) return;
    setSubmitting(true);
    try {
      await createHousehold({
        name: flatName.trim(),
        shortName: (shortName.trim() || flatName.substring(0, 2)).toUpperCase(),
        location: locationName.trim() || 'Home',
      });
      toast.success(`Created "${flatName}"!`);
      setShowCreateModal(false);
    } catch (err) {
      toast.error(err.message || 'Failed to create flat');
    } finally {
      setSubmitting(false);
    }
  }

  if (!hasHousehold || !household) {
    return (
      <div className="page" style={{ textAlign: 'center', padding: '60px 20px' }}>
        <p style={{ fontSize: 44, marginBottom: 12 }}>🏠</p>
        <h2 style={{ fontSize: 20, fontWeight: 700, color: 'var(--charcoal)', marginBottom: 8 }}>No Household Connected</h2>
        <p style={{ fontSize: 13, color: 'var(--sage-gray)', maxWidth: 320, margin: '0 auto 24px auto' }}>
          You are currently not part of any shared household. Create a flat or enter an invite code to join your flatmates.
        </p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
          <button className="btn btn--primary" onClick={() => setShowCreateModal(true)}>
            <Plus size={14} /> Create Flat
          </button>
          <button className="btn btn--secondary" onClick={() => setShowJoinModal(true)}>
            <KeyRound size={14} /> Join with Code
          </button>
        </div>

        {/* Create Modal */}
        <Modal isOpen={showCreateModal} onClose={() => setShowCreateModal(false)} title="Create a New Flat">
          <form onSubmit={handleCreateFlat} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="form-group">
              <label className="input-label">Flat Name *</label>
              <input className="input" placeholder="e.g. The Green House" value={flatName} onChange={e => setFlatName(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="input-label">Short Code (2–5 letters)</label>
              <input className="input" placeholder="e.g. GH" maxLength={5} value={shortName} onChange={e => setShortName(e.target.value.toUpperCase())} />
            </div>
            <button type="submit" className="btn btn--primary" style={{ padding: 12, marginTop: 8 }} disabled={submitting}>
              {submitting ? 'Creating...' : 'Create Household'}
            </button>
          </form>
        </Modal>

        {/* Join Modal */}
        <Modal isOpen={showJoinModal} onClose={() => setShowJoinModal(false)} title="Join Existing Flat">
          <form onSubmit={handleJoinFlat} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="form-group">
              <label className="input-label">Invite Code *</label>
              <input className="input" placeholder="e.g. GH-1234" value={inviteCodeInput} onChange={e => setInviteCodeInput(e.target.value.toUpperCase())} required style={{ letterSpacing: 2, textAlign: 'center', fontWeight: 700 }} />
            </div>
            <button type="submit" className="btn btn--primary" style={{ padding: 12, marginTop: 8 }} disabled={submitting}>
              {submitting ? 'Joining...' : 'Join Household'}
            </button>
          </form>
        </Modal>
      </div>
    );
  }

  const houseInfo = [
    { icon: MapPin, label: 'Address', value: household.address || household.location || 'Not set' },
    { icon: Wifi, label: 'Wi-Fi', value: household.wifi?.name ? `${household.wifi.name} · Pass: ${household.wifi.password}` : 'Not configured' },
    { icon: Shield, label: 'Security', value: household.security?.gateCode ? `Gate code: ${household.security.gateCode} · ${household.security.note || ''}` : 'No gate code set' },
  ];

  const currentUserName = user?.name || 'You';
  const inviteCode = household.inviteCode || 'CODE EXPIRED';

  return (
    <div className="page">
      <motion.div variants={stagger} initial="hidden" animate="show">
        <motion.div variants={fadeUp} className="page-header">
          <div>
            <h1 className="page-header__title">People</h1>
            <p className="page-header__sub">{household.name}</p>
          </div>
          <button className="btn btn--primary" onClick={() => setShowAnnouncement(true)}>
            <Bell size={13} /> Post
          </button>
        </motion.div>

        {/* House identity */}
        <motion.div variants={fadeUp} className="card people-identity">
          <div className="people-identity__icon">{household.shortName || 'FL'}</div>
          <div>
            <p style={{ fontSize: 15, fontWeight: 700, color: 'var(--charcoal)' }}>{household.name}</p>
            <p style={{ fontSize: 12, color: 'var(--sage-gray)', marginTop: 2 }}>
              {household.location ? `${household.location} · ` : ''}Est. {household.established || '2025'}
            </p>
            <div className="avatar-stack" style={{ marginTop: 8 }}>
              {(members || []).map(m => (
                <Avatar key={m.id || m._id} name={m.name} size="sm" />
              ))}
            </div>
          </div>
        </motion.div>

        {/* Members */}
        <motion.div variants={fadeUp} className="card">
          <div className="card__header">
            <span className="card__header-title">Members ({(members || []).length})</span>
            <button className="card__header-action" onClick={() => setShowInvite(true)}>
              Invite Flatmate
            </button>
          </div>
          {(members || []).map(m => {
            const isMe = m.id === user?.id || m._id === user?._id || m.name === currentUserName;
            const joinedText = m.joined ? (typeof m.joined === 'string' && m.joined.includes('-') ? new Date(m.joined).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : m.joined) : 'Recent';

            return (
              <div key={m.id || m._id || m.name} className="card__row">
                <Avatar name={m.name} size="sm" />
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: 13, fontWeight: 500, color: 'var(--charcoal)' }}>
                    {m.name} {isMe && <span style={{ fontSize: 11, color: 'var(--sage-gray)' }}>(you)</span>}
                  </p>
                  <p style={{ fontSize: 11, color: 'var(--sage-gray)' }}>Joined {joinedText}</p>
                </div>
                <span className={`people-role ${m.role === 'Admin' ? 'people-role--admin' : ''}`}>
                  {m.role || 'Member'}
                </span>
              </div>
            );
          })}
        </motion.div>

        {/* Announcements */}
        <motion.div variants={fadeUp} className="card">
          <div className="card__header">
            <span className="card__header-title">Announcements</span>
          </div>
          {(announcements || []).length === 0 ? (
            <div style={{ padding: '20px 16px', textAlign: 'center' }}>
              <p style={{ fontSize: 13, color: 'var(--sage-gray)' }}>No announcements yet. Post a notice to your flatmates.</p>
            </div>
          ) : (
            announcements.map(a => (
              <div key={a.id || a._id} style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <Avatar name={a.author} size="sm" />
                  <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--charcoal)' }}>{a.author}</p>
                  <span style={{ fontSize: 11, color: 'var(--sage-gray)', marginLeft: 'auto' }}>{a.time || 'Recent'}</span>
                </div>
                <p style={{ fontSize: 13, color: 'var(--charcoal)', lineHeight: 1.5, paddingLeft: 40 }}>{a.text}</p>
              </div>
            ))
          )}
        </motion.div>

        {/* Household info */}
        <motion.div variants={fadeUp} className="card">
          <div className="card__header">
            <span className="card__header-title">Household info</span>
          </div>
          {houseInfo.map(info => {
            const Icon = info.icon;
            return (
              <div key={info.label} className="card__row">
                <div style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Icon size={14} style={{ color: 'var(--sage-gray)' }} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontSize: 11, color: 'var(--sage-gray)', marginBottom: 2 }}>{info.label}</p>
                  <p style={{ fontSize: 13, color: 'var(--charcoal)' }}>{info.value}</p>
                </div>
              </div>
            );
          })}
        </motion.div>

        {/* House rules */}
        {(houseRules || []).length > 0 && (
          <motion.div variants={fadeUp} className="card">
            <div className="card__header">
              <span className="card__header-title">House rules</span>
            </div>
            {houseRules.map((rule, i) => (
              <div key={i} className="card__row">
                <span style={{ width: 16, fontSize: 12, fontWeight: 700, color: 'var(--sage-gray)', flexShrink: 0 }}>{i + 1}.</span>
                <p style={{ fontSize: 13, color: 'var(--charcoal)' }}>{rule}</p>
              </div>
            ))}
          </motion.div>
        )}
      </motion.div>

      {/* Announcement modal */}
      <Modal isOpen={showAnnouncement} onClose={() => setShowAnnouncement(false)} title="Post announcement">
        <textarea
          autoFocus
          rows={4}
          className="input"
          style={{ resize: 'none', marginBottom: 14 }}
          placeholder="What's the announcement?"
          value={newAnnouncement}
          onChange={e => setNewAnnouncement(e.target.value)}
        />
        <button
          className="btn btn--primary"
          style={{ width: '100%', padding: 12 }}
          onClick={handlePost}
          disabled={!newAnnouncement.trim() || submitting}
        >
          {submitting ? 'Posting...' : 'Post to household'}
        </button>
      </Modal>

      {/* Invite modal */}
      <Modal isOpen={showInvite} onClose={() => setShowInvite(false)} title="Invite a Flatmate">
        <p style={{ fontSize: 13, color: 'var(--sage-gray)', marginBottom: 16, lineHeight: 1.45 }}>
          Share this unique invitation with your flatmate to add them to <strong>{household.name}</strong>:
        </p>

        {/* 1. Short Code */}
        <div style={{ marginBottom: 16 }}>
          <label className="input-label" style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 }}>
            Short Invite Code
          </label>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', borderRadius: 10, background: 'var(--secondary)' }}>
            <span style={{ flex: 1, fontSize: 18, fontWeight: 800, letterSpacing: 3, color: 'var(--charcoal)', textAlign: 'center' }}>
              {inviteCode}
            </span>
            <button
              className="btn btn--secondary btn--sm"
              onClick={() => { 
                if (household.inviteCode) {
                  navigator.clipboard?.writeText(household.inviteCode);
                  setCopiedCode(true);
                  toast.success('Invite code copied!'); 
                  setTimeout(() => setCopiedCode(false), 2000);
                }
              }}
            >
              {copiedCode ? <Check size={13} /> : <Copy size={13} />}
              <span>{copiedCode ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>

        {/* 2. QR Code Display */}
        {qrCodeDataUrl && (
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            padding: 14,
            background: 'var(--card)',
            border: '1px solid var(--border)',
            borderRadius: 14,
            marginBottom: 16,
          }}>
            <img src={qrCodeDataUrl} alt="Invite QR Code" style={{ width: 170, height: 170, borderRadius: 8, display: 'block' }} />
            <p style={{ fontSize: 11, fontWeight: 600, color: 'var(--sage-gray)', margin: '8px 0 0 0' }}>
              Scan with phone camera to join
            </p>
          </div>
        )}

        {/* 3. Shareable Invite Link */}
        <div style={{ marginBottom: 20 }}>
          <button
            className="btn btn--secondary"
            style={{ width: '100%', padding: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 13 }}
            onClick={() => {
              if (household.inviteCode) {
                const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
                const shareUrl = `${origin}/join?code=${household.inviteCode}`;
                navigator.clipboard?.writeText(shareUrl);
                setCopiedLink(true);
                toast.success('Shareable link copied!');
                setTimeout(() => setCopiedLink(false), 2000);
              }
            }}
          >
            <Share2 size={14} />
            <span>{copiedLink ? 'Link Copied to Clipboard!' : 'Copy Shareable Invite Link'}</span>
          </button>
        </div>

        {/* 4. Regenerate Code (Admin only) */}
        <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
          <button
            className="btn btn--ghost"
            style={{ width: '100%', padding: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 12, color: 'var(--sage-gray)' }}
            onClick={handleGenerateCode}
            disabled={generatingCode}
          >
            <RefreshCw size={12} className={generatingCode ? 'rotating' : ''} />
            {generatingCode ? 'Generating...' : 'Generate New 24-Hour Code'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
