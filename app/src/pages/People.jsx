import { useState, useEffect, useMemo } from 'react';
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
  Pin,
  Trash2,
  BarChart3,
  ShieldCheck,
} from 'lucide-react';
import { useHousehold } from '../context/HouseholdContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/ui/Avatar';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import AwayModePanel from '../components/ui/AwayModePanel';
import PollsPanel from '../components/ui/PollsPanel';
import { formatCurrency } from '../utils/formatCurrency';
import { ui } from '../utils/styles';

const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } };
const fadeUp = { hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0, transition: { duration: 0.25 } } };

export default function People() {
  const { user } = useAuth();
  const {
    household,
    houseRules,
    members,
    balances,
    announcements,
    addAnnouncement,
    pinAnnouncement,
    voteAnnouncement,
    deleteAnnouncement,
    generateInviteCode,
    joinHousehold,
    createHousehold,
    updateHousehold,
    updateMemberRole,
    removeMember,
    hasHousehold,
  } = useHousehold();
  const toast = useToast();

  const [showAnnouncement, setShowAnnouncement] = useState(false);
  const [newAnnouncement, setNewAnnouncement] = useState('');
  const [pinNewNotice, setPinNewNotice] = useState(false);
  const [includePoll, setIncludePoll] = useState(false);
  const [pollOptions, setPollOptions] = useState(['', '']);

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

  const memberNetWarning = useMemo(() => {
    const map = {};
    (balances?.memberSummaries || []).forEach((ms) => {
      const uid = (ms.user?.id || ms.user?._id || '').toString();
      if (uid) map[uid] = ms.netBalance || 0;
    });
    return map;
  }, [balances]);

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
    const validPollOpts = pollOptions.map((o) => o.trim()).filter(Boolean);
    if (includePoll && validPollOpts.length < 2) {
      toast.error('Enter at least 2 poll options');
      return;
    }
    setSubmitting(true);
    try {
      await addAnnouncement(
        newAnnouncement.trim(),
        pinNewNotice,
        includePoll ? { question: newAnnouncement.trim(), options: validPollOpts } : null
      );
      setNewAnnouncement('');
      setPinNewNotice(false);
      setIncludePoll(false);
      setPollOptions(['', '']);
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

  async function handleToggleMemberRole(member) {
    const targetId = (member.id || member._id).toString();
    const nextRole = member.role === 'Admin' ? 'Member' : 'Admin';
    try {
      await updateMemberRole(household.id, targetId, nextRole);
      toast.success(`${member.name} is now ${nextRole}`);
    } catch (err) {
      toast.error(err.message || 'Failed to change role');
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
      <div className={`${ui.page} text-center !py-[60px] !px-5`}>
        <p className="text-[44px] mb-3">🏠</p>
        <h2 className="text-[20px] font-bold text-charcoal mb-2">No Household Connected</h2>
        <p className="text-[13px] text-sage-gray max-w-[320px] mx-auto mb-6">
          You are currently not part of any shared household. Create a flat or enter an invite code to join your flatmates.
        </p>
        <div className="flex gap-2.5 justify-center flex-wrap">
          <button className={ui.btnPrimary} onClick={() => setShowCreateModal(true)}>
            <Plus size={14} /> Create Flat
          </button>
          <button className={ui.btnSecondary} onClick={() => setShowJoinModal(true)}>
            <KeyRound size={14} /> Join with Code
          </button>
        </div>

        <Modal isOpen={showCreateModal} onClose={() => setShowCreateModal(false)} title="Create a New Flat">
          <form onSubmit={handleCreateFlat} className="flex flex-col gap-3">
            <div>
              <label className={ui.label}>Flat Name *</label>
              <input
                className={ui.input}
                placeholder="e.g. The Green House"
                value={flatName}
                onChange={(e) => setFlatName(e.target.value)}
                required
              />
            </div>
            <div>
              <label className={ui.label}>Short Code (2–5 letters)</label>
              <input
                className={ui.input}
                placeholder="e.g. GH"
                maxLength={5}
                value={shortName}
                onChange={(e) => setShortName(e.target.value.toUpperCase())}
              />
            </div>
            <div>
              <label className={ui.label}>Location</label>
              <input
                className={ui.input}
                placeholder="e.g. Mumbai, Maharashtra"
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
              />
            </div>
            <button type="submit" className={`${ui.btnPrimary} !py-3 mt-2`} disabled={submitting}>
              {submitting ? 'Creating...' : 'Create Household'}
            </button>
          </form>
        </Modal>

        <Modal isOpen={showJoinModal} onClose={() => setShowJoinModal(false)} title="Join Existing Flat">
          <form onSubmit={handleJoinFlat} className="flex flex-col gap-3">
            <div>
              <label className={ui.label}>Invite Code *</label>
              <input
                className={`${ui.input} tracking-[2px] text-center font-bold`}
                placeholder="e.g. GH-1234"
                value={inviteCodeInput}
                onChange={(e) => setInviteCodeInput(e.target.value)}
                required
              />
            </div>
            <button type="submit" className={`${ui.btnPrimary} !py-3 mt-2`} disabled={submitting}>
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
  const myNet = memberNetWarning[currentUserId] || 0;
  const removeTargetNet = memberToRemove ? memberNetWarning[(memberToRemove.id || memberToRemove._id)?.toString()] || 0 : 0;

  return (
    <div className={ui.pageWide}>
      <motion.div variants={stagger} initial="hidden" animate="show">
        <motion.div variants={fadeUp} className={ui.pageHeader}>
          <div>
            <h1 className={ui.pageTitle}>People</h1>
            <p className={ui.pageSub}>{household.name}</p>
          </div>
          <button className={ui.btnPrimary} onClick={() => setShowAnnouncement(true)}>
            <Bell size={15} /> Post notice
          </button>
        </motion.div>

        <motion.div variants={fadeUp} className="rounded-[22px] bg-[var(--hero-bg)] text-[var(--hero-fg)] blueprint-grid border border-[var(--hero-border)] flex items-center gap-4 px-5 py-5 mb-5 flex-wrap sm:flex-nowrap">
          <div className="w-14 h-14 rounded-[16px] bg-white/15 border border-white/20 text-white flex items-center justify-center font-display text-[20px] font-extrabold shrink-0">
            {household.shortName || 'FL'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-display text-[20px] font-extrabold text-white truncate">{household.name}</p>
            <p className="text-[12.5px] text-[var(--hero-muted)] mt-0.5">
              {household.location ? `${household.location} · ` : ''}Est. {household.established || '2025'}
            </p>
            <div className={`${ui.avatarStack} mt-2.5`}>
              {(members || []).map((m) => (
                <Avatar key={m.id || m._id} name={m.name} size="sm" />
              ))}
            </div>
          </div>
          {isAdmin && (
            <button
              className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-[12px] bg-white text-[#0F4C45] hover:bg-[#F2F5F4] text-[13px] font-bold cursor-pointer transition-colors shrink-0"
              onClick={openEditHouseholdModal}
              title="Edit household info"
            >
              <Edit3 size={14} /> Edit
            </button>
          )}
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <div className="flex flex-col gap-3 min-w-0">

        <motion.div variants={fadeUp} className={`${ui.card} mb-2.5`}>
          <div className={ui.cardHeader}>
            <span className={ui.cardHeaderTitle}>Members ({(members || []).length})</span>
            <button className={ui.cardHeaderAction} onClick={() => setShowInvite(true)}>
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
              <div key={mId || m.name} className={ui.cardRow}>
                <Avatar name={m.name} size="sm" />
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-medium text-charcoal truncate">
                    {m.name} {isMe && <span className="text-[11px] text-sage-gray">(you)</span>}
                  </p>
                  <p className="text-[11px] text-sage-gray">Joined {joinedText}</p>
                </div>
                <span
                  className={`text-[11px] font-semibold px-2.5 py-[3px] rounded-full shrink-0 ${
                    m.role === 'Admin' ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground'
                  }`}
                >
                  {m.role || 'Member'}
                </span>
                {isAdmin && !isMe && (
                  <>
                    <button
                      className={`${ui.btnGhost} ${ui.btnSm} !p-1`}
                      onClick={() => handleToggleMemberRole(m)}
                      title={m.role === 'Admin' ? 'Demote to Member' : 'Promote to Admin'}
                    >
                      <ShieldCheck size={14} className={m.role === 'Admin' ? 'text-forest' : 'text-sage-gray'} />
                    </button>
                    <button
                      className={`${ui.btnGhost} ${ui.btnSm} !p-1`}
                      onClick={() => setMemberToRemove(m)}
                      title={`Remove ${m.name}`}
                    >
                      <UserMinus size={14} className="text-danger" />
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </motion.div>

        <motion.div variants={fadeUp}>
          <AwayModePanel />
        </motion.div>
        </div>

        {/* Right column: Decisions & Notices (keeps both PollsPanel & Announcement polls distinct and working) */}
        <div className="flex flex-col gap-3 min-w-0">
          <p className="text-[12.5px] font-semibold text-muted-foreground px-1 -mb-1">
            Decisions &amp; notices
          </p>
        <motion.div variants={fadeUp}>
          <PollsPanel />
        </motion.div>

        <motion.div variants={fadeUp} className={`${ui.card}`}>
          <div className={ui.cardHeader}>
            <span className={ui.cardHeaderTitle}>Announcements &amp; notice polls</span>
          </div>
          {(announcements || []).length === 0 ? (
            <div className="py-5 px-4 text-center">
              <p className="text-[13px] text-sage-gray">
                No announcements yet. Post a notice or poll to your flatmates.
              </p>
            </div>
          ) : (
            announcements.map((a) => {
              const aId = a.id || a._id;
              const isAuthor = currentUserId && a.authorId?.toString() === currentUserId;
              const canManageNotice = isAdmin || isAuthor;
              return (
                <div
                  key={aId}
                  className={`px-4 py-3.5 border-b border-border last:border-b-0 ${
                    a.pinned ? 'bg-forest/5' : ''
                  }`}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <Avatar name={a.author} size="sm" />
                    <p className="text-[12px] font-semibold text-charcoal">{a.author}</p>
                    {a.pinned && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-forest/15 text-forest text-[10px] font-bold">
                        <Pin size={9} /> Pinned
                      </span>
                    )}
                    <span className="text-[11px] text-sage-gray ml-auto">{a.time || 'Recent'}</span>
                    {canManageNotice && (
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => pinAnnouncement(aId).catch((e) => toast.error(e.message))}
                          className="p-1 rounded hover:bg-secondary text-sage-gray cursor-pointer"
                          title={a.pinned ? 'Unpin' : 'Pin to top'}
                        >
                          <Pin size={12} className={a.pinned ? 'text-forest' : ''} />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteAnnouncement(aId).catch((e) => toast.error(e.message))}
                          className="p-1 rounded hover:bg-secondary text-sage-gray hover:text-danger cursor-pointer"
                          title="Delete announcement"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    )}
                  </div>
                  <p className="text-[13px] text-charcoal leading-relaxed pl-10 break-words">{a.text}</p>

                  {a.poll && a.poll.options?.length > 0 && (
                    <div className="mt-2.5 pl-10 flex flex-col gap-1.5">
                      {a.poll.options.map((opt) => {
                        const voted = (opt.votes || []).includes(currentUserId);
                        const pct = a.poll.totalVotes > 0 ? Math.round((opt.count / a.poll.totalVotes) * 100) : 0;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => voteAnnouncement(aId, opt.id).catch((e) => toast.error(e.message))}
                            className={`relative overflow-hidden flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left text-[12px] cursor-pointer transition-colors ${
                              voted ? 'border-forest bg-forest/10 font-semibold' : 'border-border bg-secondary/50 hover:border-forest'
                            }`}
                          >
                            <div
                              className="absolute inset-y-0 left-0 bg-forest/10 pointer-events-none transition-all duration-300"
                              style={{ width: `${pct}%` }}
                            />
                            <span className="relative z-10 text-charcoal flex items-center gap-1.5">
                              {voted && <Check size={12} className="text-forest" />}
                              {opt.text}
                            </span>
                            <span className="relative z-10 text-[11px] font-bold text-sage-gray">
                              {opt.count} ({pct}%)
                            </span>
                          </button>
                        );
                      })}
                      <span className="text-[10.5px] text-sage-gray">
                        {a.poll.totalVotes} {a.poll.totalVotes === 1 ? 'vote' : 'votes'}
                      </span>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </motion.div>

        <motion.div variants={fadeUp} className={`${ui.card}`}>
          <div className={ui.cardHeader}>
            <span className={ui.cardHeaderTitle}>Household info</span>
            {isAdmin && (
              <button className={ui.cardHeaderAction} onClick={openEditHouseholdModal}>
                Edit
              </button>
            )}
          </div>
          {houseInfo.map((info) => {
            const Icon = info.icon;
            return (
              <div key={info.label} className={ui.cardRow}>
                <div className="w-9 h-9 rounded-[11px] bg-secondary flex items-center justify-center shrink-0">
                  <Icon size={15} className="text-muted-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11.5px] font-medium text-muted-foreground mb-0.5">{info.label}</p>
                  <p className="text-[13.5px] text-foreground break-words">{info.value}</p>
                </div>
              </div>
            );
          })}
        </motion.div>

        {(houseRules || []).length > 0 && (
          <motion.div variants={fadeUp} className={`${ui.card}`}>
            <div className={ui.cardHeader}>
              <span className={ui.cardHeaderTitle}>House rules</span>
            </div>
            {houseRules.map((rule, i) => (
              <div key={i} className={ui.cardRow}>
                <span className="w-5 text-[12.5px] font-bold text-primary shrink-0 tabular-nums">{i + 1}.</span>
                <p className="text-[13.5px] text-foreground break-words">{rule}</p>
              </div>
            ))}
          </motion.div>
        )}

        <motion.div variants={fadeUp}>
          <button
            className={`${ui.btnSecondary} w-full py-3 !text-danger hover:!border-danger/50`}
            onClick={() => setShowLeaveConfirm(true)}
          >
            <LogOut size={15} /> Leave household
          </button>
        </motion.div>
        </div>
        </div>
      </motion.div>

      <Modal isOpen={showAnnouncement} onClose={() => setShowAnnouncement(false)} title="Post announcement">
        <textarea
          autoFocus
          rows={3}
          className={`${ui.input} resize-none mb-2.5`}
          placeholder="What's the announcement or poll question?"
          value={newAnnouncement}
          onChange={(e) => setNewAnnouncement(e.target.value)}
        />
        <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
          <label className="flex items-center gap-1.5 text-[12px] text-charcoal cursor-pointer">
            <input type="checkbox" checked={pinNewNotice} onChange={(e) => setPinNewNotice(e.target.checked)} />
            <span>Pin to top</span>
          </label>
          <button
            type="button"
            className={`${ui.chipBase} !text-[11px] ${includePoll ? ui.chipActive : ui.chipInactive}`}
            onClick={() => setIncludePoll((p) => !p)}
          >
            <BarChart3 size={12} /> {includePoll ? 'Remove Poll' : 'Add Poll'}
          </button>
        </div>

        {includePoll && (
          <div className="p-3 rounded-xl bg-secondary/60 border border-border flex flex-col gap-2 mb-3">
            <span className="text-[11px] font-semibold text-sage-gray">Poll options</span>
            {pollOptions.map((opt, idx) => (
              <input
                key={idx}
                className={`${ui.input} !py-1.5 !text-[12px]`}
                placeholder={`Option ${idx + 1}`}
                value={opt}
                onChange={(e) =>
                  setPollOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                }
              />
            ))}
            {pollOptions.length < 5 && (
              <button
                type="button"
                className="text-[11px] font-semibold text-forest self-start hover:underline cursor-pointer"
                onClick={() => setPollOptions((prev) => [...prev, ''])}
              >
                + Add option
              </button>
            )}
          </div>
        )}

        <button
          className={`${ui.btnPrimary} w-full py-3`}
          onClick={handlePost}
          disabled={!newAnnouncement.trim() || submitting}
        >
          {submitting ? 'Posting...' : includePoll ? 'Post poll to household' : 'Post to household'}
        </button>
      </Modal>

      <Modal isOpen={showEditHousehold} onClose={() => setShowEditHousehold(false)} title="Edit household details">
        <form onSubmit={handleSaveHousehold} className="flex flex-col gap-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-[2fr_1fr] gap-2">
            <div>
              <label className={ui.label}>Flat Name</label>
              <input className={ui.input} value={editName} onChange={(e) => setEditName(e.target.value)} required />
            </div>
            <div>
              <label className={ui.label}>Short Code</label>
              <input
                className={ui.input}
                maxLength={5}
                value={editShortName}
                onChange={(e) => setEditShortName(e.target.value.toUpperCase())}
              />
            </div>
          </div>
          <div>
            <label className={ui.label}>Location</label>
            <input className={ui.input} value={editLocation} onChange={(e) => setEditLocation(e.target.value)} />
          </div>
          <div>
            <label className={ui.label}>Full Address</label>
            <input className={ui.input} value={editAddress} onChange={(e) => setEditAddress(e.target.value)} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className={ui.label}>Wi-Fi Name</label>
              <input className={ui.input} value={editWifiName} onChange={(e) => setEditWifiName(e.target.value)} />
            </div>
            <div>
              <label className={ui.label}>Wi-Fi Password</label>
              <input className={ui.input} value={editWifiPass} onChange={(e) => setEditWifiPass(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_1.5fr] gap-2">
            <div>
              <label className={ui.label}>Gate Code</label>
              <input className={ui.input} value={editGateCode} onChange={(e) => setEditGateCode(e.target.value)} />
            </div>
            <div>
              <label className={ui.label}>Security Note</label>
              <input className={ui.input} value={editSecurityNote} onChange={(e) => setEditSecurityNote(e.target.value)} />
            </div>
          </div>
          <div className="mb-1">
            <label className={ui.label}>House Rules (one per line)</label>
            <textarea
              rows={4}
              className={ui.input}
              value={editRulesText}
              onChange={(e) => setEditRulesText(e.target.value)}
            />
          </div>
          <button type="submit" className={`${ui.btnPrimary} py-3`} disabled={submitting}>
            {submitting ? 'Saving...' : 'Save changes'}
          </button>
        </form>
      </Modal>

      <Modal isOpen={showInvite} onClose={() => setShowInvite(false)} title="Invite a Flatmate">
        <p className="text-[13px] text-sage-gray mb-4 leading-snug">
          Share this unique invitation with your flatmate to add them to <strong>{household.name}</strong>:
        </p>

        <div className="mb-4">
          <label className={`${ui.label} !text-[11px] !font-bold uppercase tracking-[0.5px] mb-1.5`}>
            Short Invite Code
          </label>
          <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-[10px] bg-secondary">
            <span className="flex-1 text-[18px] font-extrabold tracking-[3px] text-charcoal text-center">
              {inviteCode}
            </span>
            <button
              className={`${ui.btnSecondary} ${ui.btnSm}`}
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
          <div className="flex flex-col items-center p-3.5 bg-card border border-border rounded-[14px] mb-4">
            <img src={qrCodeDataUrl} alt="Invite QR Code" className="w-[170px] h-[170px] rounded-lg block" />
            <p className="text-[11px] font-semibold text-sage-gray mt-2">Scan with phone camera to join</p>
          </div>
        )}

        <div className={isAdmin ? 'mb-5 flex flex-col gap-2' : 'mb-1 flex flex-col gap-2'}>
          <button
            className={`${ui.btnPrimary} w-full py-2.5 text-[13px]`}
            onClick={async () => {
              if (!household.inviteCode) return;
              const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
              const shareUrl = `${origin}/join?code=${household.inviteCode}`;
              const shareText = `Join "${household.name}" on Dwellio! Code: ${household.inviteCode}`;
              if (typeof navigator !== 'undefined' && navigator.share) {
                try {
                  await navigator.share({ title: `Join ${household.name}`, text: shareText, url: shareUrl });
                  return;
                } catch {
                  // user cancelled or fallback to copy
                }
              }
              navigator.clipboard?.writeText(shareUrl);
              setCopiedLink(true);
              toast.success('Invite link copied!');
              setTimeout(() => setCopiedLink(false), 2000);
            }}
          >
            <Share2 size={14} />
            <span>Share Invite</span>
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              className={`${ui.btnSecondary} py-2 text-[12px]`}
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
              {copiedLink ? <Check size={13} /> : <Copy size={13} />}
              <span>{copiedLink ? 'Copied!' : 'Copy Link'}</span>
            </button>
            <a
              className={`${ui.btnSecondary} py-2 text-[12px] text-center inline-flex items-center justify-center`}
              href={(() => {
                const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
                const shareUrl = `${origin}/join?code=${household.inviteCode || ''}`;
                const msg = `Join "${household.name}" on Dwellio!\nCode: ${household.inviteCode || ''}\n${shareUrl}`;
                return `https://wa.me/?text=${encodeURIComponent(msg)}`;
              })()}
              target="_blank"
              rel="noopener noreferrer"
            >
              WhatsApp
            </a>
          </div>
        </div>

        {isAdmin && (
          <div className="border-t border-border pt-3.5">
            <button
              className={`${ui.btnGhost} w-full py-2 !text-[12px] !text-sage-gray`}
              onClick={handleGenerateCode}
              disabled={generatingCode}
            >
              <RefreshCw size={12} className={generatingCode ? 'animate-spin' : ''} />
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
        message={
          Math.abs(removeTargetNet) > 0
            ? `Cannot remove ${memberToRemove?.name}: they have an unsettled net balance of ${formatCurrency(
                Math.abs(removeTargetNet)
              )} (${removeTargetNet < 0 ? 'owes flatmates' : 'is owed by flatmates'}). Settle all balances first.`
            : 'They will lose access to this household, though existing ledger history will remain intact.'
        }
        confirmText="Remove"
        variant="danger"
        confirmDisabled={Math.abs(removeTargetNet) > 0}
      />

      <ConfirmDialog
        isOpen={showLeaveConfirm}
        onClose={() => setShowLeaveConfirm(false)}
        onConfirm={handleLeaveHousehold}
        title="Leave household?"
        message={
          Math.abs(myNet) > 0
            ? `Cannot leave household: you have an unsettled net balance of ${formatCurrency(
                Math.abs(myNet)
              )} (${myNet < 0 ? 'you owe flatmates' : 'you are owed'}). Please settle all balances first.`
            : 'You will no longer see expenses, bills, or chores for this flat unless invited back.'
        }
        confirmText="Leave"
        variant="danger"
        confirmDisabled={Math.abs(myNet) > 0}
      />
    </div>
  );
}
