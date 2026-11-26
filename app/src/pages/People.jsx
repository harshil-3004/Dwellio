import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import QRCode from 'qrcode';
import {
  Bell,
  MapPin,
  Wifi,
  Shield,
  Check,
  Copy,
  RefreshCw,
  Plus,
  KeyRound,
  Share2,
  Edit3,
  UserMinus,
  LogOut,
} from 'lucide-react';
import { useHousehold } from '../context/HouseholdContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/ui/Avatar';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import './People.css';

const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } };
const fadeUp = { hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0, transition: { duration: 0.25 } } };

export default function People() {
  const { user } = useAuth();
  const {
    household,
    houseRules,
    members,
    announcements,
    addAnnouncement,
    generateInviteCode,
    joinHousehold,
    createHousehold,
    updateHousehold,
    removeMember,
    hasHousehold,
  } = useHousehold();
  const toast = useToast();

  const [showAnnouncement, setShowAnnouncement] = useState(false);
  const [newAnnouncement, setNewAnnouncement] = useState('');
  const [showInvite, setShowInvite] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditHousehold, setShowEditHousehold] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState(null);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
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

  // Edit household inputs
  const [editName, setEditName] = useState('');
  const [editShortName, setEditShortName] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editWifiName, setEditWifiName] = useState('');
  const [editWifiPass, setEditWifiPass] = useState('');
  const [editGateCode, setEditGateCode] = useState('');
  const [editSecurityNote, setEditSecurityNote] = useState('');
  const [editRulesText, setEditRulesText] = useState('');

  const isAdmin = user?.role === 'Admin';
  const currentUserId = (user?.id || user?._id || '').toString();
  const currentUserName = user?.name || 'You';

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
        .catch((err) => console.warn('QR code gen error:', err));
    }
  }, [household?.inviteCode, showInvite]);

  function openEditHouseholdModal() {
    if (!household) return;
    setEditName(household.name || '');
    setEditShortName(household.shortName || '');
    setEditLocation(household.location || '');
    setEditAddress(household.address || '');
    setEditWifiName(household.wifi?.name || '');
    setEditWifiPass(household.wifi?.password || '');
    setEditGateCode(household.security?.gateCode || '');
    setEditSecurityNote(household.security?.note || '');
    setEditRulesText((houseRules || []).join('\n'));
    setShowEditHousehold(true);
  }

  async function handleSaveHousehold(e) {
    e.preventDefault();
    if (!editName.trim()) {
      toast.error('Household name is required');
      return;
    }
    setSubmitting(true);
    try {
      await updateHousehold({
        id: household.id,
        name: editName.trim(),
        shortName: editShortName.trim().toUpperCase(),
        location: editLocation.trim(),
        address: editAddress.trim(),
        wifi: { name: editWifiName.trim(), password: editWifiPass },
        security: { gateCode: editGateCode.trim(), note: editSecurityNote.trim() },
        houseRules: editRulesText
          .split('\n')
          .map((r) => r.trim())
          .filter(Boolean),
      });
      toast.success('Household details updated');
      setShowEditHousehold(false);
    } catch (err) {
      toast.error(err.message || 'Failed to update household');
    } finally {
      setSubmitting(false);
    }
  }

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
      await joinHousehold(inviteCodeInput.trim());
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

  async function handleRemoveMemberConfirm() {
    if (!memberToRemove) return;
    const targetId = memberToRemove.id || memberToRemove._id;
    try {
      await removeMember(household.id, targetId);
      toast.success(`Removed ${memberToRemove.name}`);
      setMemberToRemove(null);
    } catch (err) {
      toast.error(err.message || 'Failed to remove member');
    }
  }

  async function handleLeaveHousehold() {
    if (!currentUserId || !household?.id) return;
    try {
      await removeMember(household.id, currentUserId);
      toast.info('You left the household');
      setShowLeaveConfirm(false);
    } catch (err) {
      toast.error(err.message || 'Failed to leave household');
    }
  }

  if (!hasHousehold || !household) {
    return (
      <div className="page" style={{ textAlign: 'center', padding: '60px 20px' }}>
        <p style={{ fontSize: 44, marginBottom: 12 }}>🏠</p>
        <h2 style={{ fontSize: 20, fontWeight: 700, color: 'var(--charcoal)', marginBottom: 8 }}>
          No Household Connected
        </h2>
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

        <Modal isOpen={showCreateModal} onClose={() => setShowCreateModal(false)} title="Create a New Flat">
          <form onSubmit={handleCreateFlat} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="form-group">
              <label className="input-label">Flat Name *</label>
              <input
                className="input"
                placeholder="e.g. The Green House"
                value={flatName}
                onChange={(e) => setFlatName(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label className="input-label">Short Code (2–5 letters)</label>
              <input
                className="input"
                placeholder="e.g. GH"
                maxLength={5}
                value={shortName}
                onChange={(e) => setShortName(e.target.value.toUpperCase())}
              />
            </div>
            <div className="form-group">
              <label className="input-label">Location</label>
              <input
                className="input"
                placeholder="e.g. Mumbai, Maharashtra"
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn--primary" style={{ padding: 12, marginTop: 8 }} disabled={submitting}>
              {submitting ? 'Creating...' : 'Create Household'}
            </button>
          </form>
        </Modal>

        <Modal isOpen={showJoinModal} onClose={() => setShowJoinModal(false)} title="Join Existing Flat">
          <form onSubmit={handleJoinFlat} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="form-group">
              <label className="input-label">Invite Code *</label>
              <input
                className="input"
                placeholder="e.g. GH-1234"
                value={inviteCodeInput}
                onChange={(e) => setInviteCodeInput(e.target.value)}
                required
                style={{ letterSpacing: 2, textAlign: 'center', fontWeight: 700 }}
              />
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
    {
      icon: Wifi,
      label: 'Wi-Fi',
      value: household.wifi?.name ? `${household.wifi.name} · Pass: ${household.wifi.password}` : 'Not configured',
    },
    {
      icon: Shield,
      label: 'Security',
      value: household.security?.gateCode
        ? `Gate code: ${household.security.gateCode}${household.security.note ? ` · ${household.security.note}` : ''}`
        : 'No gate code set',
    },
  ];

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

        <motion.div variants={fadeUp} className="card people-identity">
          <div className="people-identity__icon">{household.shortName || 'FL'}</div>
          <div style={{ flex: 1 }}>
            <p style={{ fontSize: 15, fontWeight: 700, color: 'var(--charcoal)' }}>{household.name}</p>
            <p style={{ fontSize: 12, color: 'var(--sage-gray)', marginTop: 2 }}>
              {household.location ? `${household.location} · ` : ''}Est. {household.established || '2025'}
            </p>
            <div className="avatar-stack" style={{ marginTop: 8 }}>
              {(members || []).map((m) => (
                <Avatar key={m.id || m._id} name={m.name} size="sm" />
              ))}
            </div>
          </div>
          {isAdmin && (
            <button
              className="btn btn--secondary btn--sm"
              onClick={openEditHouseholdModal}
              title="Edit household info"
            >
              <Edit3 size={13} /> Edit
            </button>
          )}
        </motion.div>

        <motion.div variants={fadeUp} className="card">
          <div className="card__header">
            <span className="card__header-title">Members ({(members || []).length})</span>
            <button className="card__header-action" onClick={() => setShowInvite(true)}>
              Invite Flatmate
            </button>
          </div>
          {(members || []).map((m) => {
            const mId = (m.id || m._id || '').toString();
            const isMe = (currentUserId && mId === currentUserId) || m.name === currentUserName;
            const joinedText = m.joined
              ? typeof m.joined === 'string' && m.joined.includes('-')
                ? new Date(m.joined).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
                : m.joined
              : 'Recent';

            return (
              <div key={mId || m.name} className="card__row">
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
                {isAdmin && !isMe && (
                  <button
                    className="btn btn--ghost btn--sm"
                    style={{ padding: 4 }}
                    onClick={() => setMemberToRemove(m)}
                    title={`Remove ${m.name}`}
                  >
                    <UserMinus size={14} style={{ color: 'var(--danger)' }} />
                  </button>
                )}
              </div>
            );
          })}
        </motion.div>

        <motion.div variants={fadeUp} className="card">
          <div className="card__header">
            <span className="card__header-title">Announcements</span>
          </div>
          {(announcements || []).length === 0 ? (
            <div style={{ padding: '20px 16px', textAlign: 'center' }}>
              <p style={{ fontSize: 13, color: 'var(--sage-gray)' }}>
                No announcements yet. Post a notice to your flatmates.
              </p>
            </div>
          ) : (
            announcements.map((a) => (
              <div key={a.id || a._id} style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <Avatar name={a.author} size="sm" />
                  <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--charcoal)' }}>{a.author}</p>
                  <span style={{ fontSize: 11, color: 'var(--sage-gray)', marginLeft: 'auto' }}>
                    {a.time || 'Recent'}
                  </span>
                </div>
                <p style={{ fontSize: 13, color: 'var(--charcoal)', lineHeight: 1.5, paddingLeft: 40 }}>{a.text}</p>
              </div>
            ))
          )}
        </motion.div>

        <motion.div variants={fadeUp} className="card">
          <div className="card__header">
            <span className="card__header-title">Household info</span>
            {isAdmin && (
              <button className="card__header-action" onClick={openEditHouseholdModal}>
                Edit
              </button>
            )}
          </div>
          {houseInfo.map((info) => {
            const Icon = info.icon;
            return (
              <div key={info.label} className="card__row">
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 8,
                    background: 'var(--secondary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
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

        {(houseRules || []).length > 0 && (
          <motion.div variants={fadeUp} className="card">
            <div className="card__header">
              <span className="card__header-title">House rules</span>
            </div>
            {houseRules.map((rule, i) => (
              <div key={i} className="card__row">
                <span style={{ width: 16, fontSize: 12, fontWeight: 700, color: 'var(--sage-gray)', flexShrink: 0 }}>
                  {i + 1}.
                </span>
                <p style={{ fontSize: 13, color: 'var(--charcoal)' }}>{rule}</p>
              </div>
            ))}
          </motion.div>
        )}

        <motion.div variants={fadeUp} style={{ marginTop: 14 }}>
          <button
            className="btn btn--secondary"
            style={{ width: '100%', padding: 12, color: 'var(--danger)' }}
            onClick={() => setShowLeaveConfirm(true)}
          >
            <LogOut size={14} /> Leave Household
          </button>
        </motion.div>
      </motion.div>

      <Modal isOpen={showAnnouncement} onClose={() => setShowAnnouncement(false)} title="Post announcement">
        <textarea
          autoFocus
          rows={4}
          className="input"
          style={{ resize: 'none', marginBottom: 14 }}
          placeholder="What's the announcement?"
          value={newAnnouncement}
          onChange={(e) => setNewAnnouncement(e.target.value)}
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

      <Modal isOpen={showEditHousehold} onClose={() => setShowEditHousehold(false)} title="Edit household details">
        <form onSubmit={handleSaveHousehold} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 8 }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="input-label">Flat Name</label>
              <input className="input" value={editName} onChange={(e) => setEditName(e.target.value)} required />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="input-label">Short Code</label>
              <input
                className="input"
                maxLength={5}
                value={editShortName}
                onChange={(e) => setEditShortName(e.target.value.toUpperCase())}
              />
            </div>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="input-label">Location</label>
            <input className="input" value={editLocation} onChange={(e) => setEditLocation(e.target.value)} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="input-label">Full Address</label>
            <input className="input" value={editAddress} onChange={(e) => setEditAddress(e.target.value)} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="input-label">Wi-Fi Name</label>
              <input className="input" value={editWifiName} onChange={(e) => setEditWifiName(e.target.value)} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="input-label">Wi-Fi Password</label>
              <input className="input" value={editWifiPass} onChange={(e) => setEditWifiPass(e.target.value)} />
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: 8 }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="input-label">Gate Code</label>
              <input className="input" value={editGateCode} onChange={(e) => setEditGateCode(e.target.value)} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="input-label">Security Note</label>
              <input className="input" value={editSecurityNote} onChange={(e) => setEditSecurityNote(e.target.value)} />
            </div>
          </div>
          <div className="form-group" style={{ marginBottom: 4 }}>
            <label className="input-label">House Rules (one per line)</label>
            <textarea
              rows={4}
              className="input"
              value={editRulesText}
              onChange={(e) => setEditRulesText(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn--primary" style={{ padding: 12 }} disabled={submitting}>
            {submitting ? 'Saving...' : 'Save changes'}
          </button>
        </form>
      </Modal>

      <Modal isOpen={showInvite} onClose={() => setShowInvite(false)} title="Invite a Flatmate">
        <p style={{ fontSize: 13, color: 'var(--sage-gray)', marginBottom: 16, lineHeight: 1.45 }}>
          Share this unique invitation with your flatmate to add them to <strong>{household.name}</strong>:
        </p>

        <div style={{ marginBottom: 16 }}>
          <label
            className="input-label"
            style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 }}
          >
            Short Invite Code
          </label>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '10px 14px',
              borderRadius: 10,
              background: 'var(--secondary)',
            }}
          >
            <span
              style={{
                flex: 1,
                fontSize: 18,
                fontWeight: 800,
                letterSpacing: 3,
                color: 'var(--charcoal)',
                textAlign: 'center',
              }}
            >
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

        {qrCodeDataUrl && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              padding: 14,
              background: 'var(--card)',
              border: '1px solid var(--border)',
              borderRadius: 14,
              marginBottom: 16,
            }}
          >
            <img src={qrCodeDataUrl} alt="Invite QR Code" style={{ width: 170, height: 170, borderRadius: 8, display: 'block' }} />
            <p style={{ fontSize: 11, fontWeight: 600, color: 'var(--sage-gray)', margin: '8px 0 0 0' }}>
              Scan with phone camera to join
            </p>
          </div>
        )}

        <div style={{ marginBottom: isAdmin ? 20 : 4 }}>
          <button
            className="btn btn--secondary"
            style={{
              width: '100%',
              padding: '10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              fontSize: 13,
            }}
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

        {isAdmin && (
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
            <button
              className="btn btn--ghost"
              style={{
                width: '100%',
                padding: '8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                fontSize: 12,
                color: 'var(--sage-gray)',
              }}
              onClick={handleGenerateCode}
              disabled={generatingCode}
            >
              <RefreshCw size={12} className={generatingCode ? 'rotating' : ''} />
              {generatingCode ? 'Generating...' : 'Generate New 24-Hour Code'}
            </button>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={!!memberToRemove}
        onClose={() => setMemberToRemove(null)}
        onConfirm={handleRemoveMemberConfirm}
        title={`Remove ${memberToRemove?.name}?`}
        message="They will lose access to this household, though existing ledger history will remain intact."
        confirmText="Remove"
        variant="danger"
      />

      <ConfirmDialog
        isOpen={showLeaveConfirm}
        onClose={() => setShowLeaveConfirm(false)}
        onConfirm={handleLeaveHousehold}
        title="Leave household?"
        message="You will no longer see expenses, bills, or chores for this flat unless invited back."
        confirmText="Leave"
        variant="danger"
      />
    </div>
  );
}
