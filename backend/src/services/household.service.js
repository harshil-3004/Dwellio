import Household from '../models/Household.js';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import { createActivity } from './activity.service.js';
import { fanOutNotification } from './notification.service.js';
import { joinUserHouseholdRoom, leaveUserHouseholdRoom } from '../socket/index.js';
import { getHouseholdDebtGraph } from './balance.service.js';

function sanitizeShortName(rawShort, fallbackName) {
  const source = (rawShort || fallbackName || 'FL').toString().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return source.slice(0, 5) || 'FL';
}

/**
 * Create a new household and set the creator as Admin.
 */
export async function createHousehold(userId, data) {
  const user = await User.findById(userId);
  if (!user) throw new AppError('User not found.', 404);
  if (user.household) {
    throw new AppError('You are already a member of a household. Leave it first.', 400);
  }

  const trimmedName = (data.name || '').trim();
  const shortName = sanitizeShortName(data.shortName, trimmedName.substring(0, 3));

  const household = new Household({
    name: trimmedName,
    shortName,
    location: typeof data.location === 'string' ? data.location.trim() : '',
    address: typeof data.address === 'string' ? data.address.trim() : '',
    wifi: data.wifi && typeof data.wifi === 'object'
      ? { name: String(data.wifi.name || ''), password: String(data.wifi.password || '') }
      : {},
    security: data.security && typeof data.security === 'object'
      ? { gateCode: String(data.security.gateCode || ''), note: String(data.security.note || '') }
      : {},
    houseRules: Array.isArray(data.houseRules)
      ? data.houseRules.map((r) => String(r).trim()).filter(Boolean)
      : [],
    members: [userId],
  });

  household.generateInviteCode();
  await household.save();

  user.household = household._id;
  user.role = 'Admin';
  await user.save();

  joinUserHouseholdRoom(userId, household._id);

  const populated = await Household.findById(household._id).populate(
    'members',
    'name email role color avatar joined upiId moveInDate moveOutDate'
  );
  return populated.toJSON();
}

/**
 * Get the current user's household with populated members.
 */
export async function getCurrentHousehold(userId) {
  const user = await User.findById(userId);
  if (!user?.household) {
    throw new AppError('You are not a member of any household.', 404);
  }

  const household = await Household.findById(user.household).populate(
    'members',
    'name email role color avatar joined upiId moveInDate moveOutDate'
  );
  if (!household) {
    throw new AppError('Household not found.', 404);
  }

  return household.toJSON();
}

/**
 * Update household details (Admin only).
 */
export async function updateHousehold(householdId, userId, data, emitSocket) {
  const user = await User.findById(userId);
  if (!user?.household?.equals(householdId)) {
    throw new AppError('You are not a member of this household.', 403);
  }
  if (user.role !== 'Admin') {
    throw new AppError('Only admins can update household details.', 403);
  }

  const updates = {};
  if (typeof data.name === 'string' && data.name.trim()) {
    updates.name = data.name.trim();
  }
  if (typeof data.shortName === 'string' && data.shortName.trim()) {
    updates.shortName = sanitizeShortName(data.shortName, updates.name);
  }
  if (typeof data.location === 'string') {
    updates.location = data.location.trim();
  }
  if (typeof data.address === 'string') {
    updates.address = data.address.trim();
  }
  if (data.wifi && typeof data.wifi === 'object') {
    updates.wifi = {
      name: typeof data.wifi.name === 'string' ? data.wifi.name.trim() : '',
      password: typeof data.wifi.password === 'string' ? data.wifi.password : '',
    };
  }
  if (data.security && typeof data.security === 'object') {
    updates.security = {
      gateCode: typeof data.security.gateCode === 'string' ? data.security.gateCode.trim() : '',
      note: typeof data.security.note === 'string' ? data.security.note.trim() : '',
    };
  }
  if (Array.isArray(data.houseRules)) {
    updates.houseRules = data.houseRules.map((r) => String(r).trim()).filter(Boolean);
  }

  const household = await Household.findByIdAndUpdate(householdId, updates, {
    new: true,
    runValidators: true,
  }).populate('members', 'name email role color avatar joined upiId');

  if (!household) {
    throw new AppError('Household not found.', 404);
  }

  const formatted = household.toJSON();

  if (emitSocket) {
    emitSocket(householdId.toString(), 'household:updated', formatted, { room: true });
  }

  return formatted;
}

/**
 * Generate or refresh an invite code (Admin only).
 */
export async function generateInviteCode(householdId, userId) {
  const user = await User.findById(userId);
  if (!user?.household?.equals(householdId)) {
    throw new AppError('You are not a member of this household.', 403);
  }
  if (user.role !== 'Admin') {
    throw new AppError('Only admins can generate invite codes.', 403);
  }

  const household = await Household.findById(householdId);
  if (!household) throw new AppError('Household not found.', 404);

  const result = household.generateInviteCode();
  await household.save();

  return result;
}

/**
 * Public invite preview (checks whether an invite code or link token is valid, expired, or invalid).
 */
export async function previewInviteCode(inviteCode) {
  const clean = (inviteCode || '').trim();
  if (!clean) {
    return { status: 'invalid', message: 'No invite code provided.' };
  }

  const household = await Household.findOne({
    $or: [
      { inviteCode: clean.toUpperCase() },
      { inviteToken: clean.toLowerCase() },
    ],
  }).select('name shortName inviteExpiresAt');

  if (!household) {
    return { status: 'invalid', message: 'This invite link or code is not valid.' };
  }

  const expired = !household.inviteExpiresAt || new Date(household.inviteExpiresAt).getTime() <= Date.now();
  if (expired) {
    return {
      status: 'expired',
      householdName: household.name,
      message: `This invite link for "${household.name}" has expired. Ask a flatmate to generate a new invite code.`,
    };
  }

  return {
    status: 'valid',
    householdName: household.name,
    shortName: household.shortName,
    expiresAt: household.inviteExpiresAt,
  };
}

/**
 * Join a household via invite code or token.
 */
export async function joinHousehold(userId, inviteCode, emitSocket) {
  const user = await User.findById(userId);
  if (!user) throw new AppError('User not found.', 404);
  if (user.household) {
    throw new AppError('You are already a member of a household. Leave it first.', 400);
  }

  const clean = (inviteCode || '').trim();
  if (!clean) {
    throw new AppError('Invite code is required.', 400);
  }

  const household = await Household.findOne({
    $or: [
      { inviteCode: clean.toUpperCase() },
      { inviteToken: clean.toLowerCase() },
    ],
    inviteExpiresAt: { $gt: new Date() },
  });

  if (!household) {
    throw new AppError('Invalid or expired invite code.', 400);
  }

  if (!household.members.some((m) => m.equals(userId))) {
    household.members.push(userId);
    await household.save();
  }

  user.household = household._id;
  user.role = 'Member';
  await user.save();

  joinUserHouseholdRoom(userId, household._id);

  await createActivity({
    text: `${user.name} joined the flat`,
    actorId: userId,
    type: 'household',
    householdId: household._id,
  });

  await fanOutNotification({
    actorId: userId,
    actorName: user.name,
    householdId: household._id,
    type: 'announcement',
    title: `👋 ${user.name} joined the flat`,
    message: `Welcome ${user.name} to ${household.name}!`,
    actionUrl: '/people',
    emitSocket,
  });

  const populated = await Household.findById(household._id).populate(
    'members',
    'name email role color avatar joined upiId moveInDate moveOutDate'
  );
  const formatted = populated.toJSON();

  if (emitSocket) {
    emitSocket(
      household._id.toString(),
      'household:member_joined',
      { members: formatted.members, memberName: user.name },
      { room: true }
    );
  }

  return formatted;
}

/**
 * Remove a member or leave household (handles Admin succession).
 */
export async function removeMember(householdId, targetUserId, requestingUserId, emitSocket) {
  const requester = await User.findById(requestingUserId);
  if (!requester?.household?.equals(householdId)) {
    throw new AppError('You are not a member of this household.', 403);
  }

  const isSelf = targetUserId.toString() === requestingUserId.toString();
  if (!isSelf && requester.role !== 'Admin') {
    throw new AppError('Only admins can remove other members.', 403);
  }

  const household = await Household.findById(householdId);
  if (!household) {
    throw new AppError('Household not found.', 404);
  }

  const isMember = household.members.some((m) => m.toString() === targetUserId.toString());
  if (!isMember) {
    throw new AppError('User is not a member of this household.', 404);
  }

  const targetUser = await User.findById(targetUserId);
  const targetWasAdmin = targetUser?.role === 'Admin';

  // Block leaving or removing a member while their net household balance is non-zero
  const { memberNetBalances } = await getHouseholdDebtGraph(householdId);
  const netPaise = memberNetBalances.get(targetUserId.toString()) || 0;
  if (netPaise !== 0) {
    const formattedAmount = `₹${(Math.abs(netPaise) / 100).toLocaleString('en-IN', {
      minimumFractionDigits: Math.abs(netPaise) % 100 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    })}`;
    const direction = isSelf
      ? netPaise < 0
        ? 'you owe flatmates'
        : 'you are owed by flatmates'
      : netPaise < 0
      ? 'owes flatmates'
      : 'is owed by flatmates';
    const subject = isSelf ? 'leave the household' : `remove ${targetUser?.name || 'this member'}`;
    throw new AppError(
      `Cannot ${subject} while there is an unsettled balance of ${formattedAmount} (${direction}). Please settle all balances first.`,
      400
    );
  }

  household.members = household.members.filter((m) => m.toString() !== targetUserId.toString());
  await household.save();

  if (targetUser) {
    targetUser.household = null;
    targetUser.role = 'Member';
    await targetUser.save();
  }

  // Promote longest-standing remaining member if the only Admin left
  if (targetWasAdmin && household.members.length > 0) {
    const remainingAdmins = await User.countDocuments({
      _id: { $in: household.members },
      role: 'Admin',
    });
    if (remainingAdmins === 0) {
      await User.findByIdAndUpdate(household.members[0], { role: 'Admin' });
    }
  }

  leaveUserHouseholdRoom(targetUserId, householdId);

  const actorName = targetUser?.name || 'Member';
  await createActivity({
    text: isSelf ? `${actorName} left the flat` : `${requester.name} removed ${actorName} from the flat`,
    actorId: requestingUserId,
    type: 'household',
    householdId,
  });

  if (emitSocket) {
    const updatedHousehold = await Household.findById(householdId).populate(
      'members',
      'name email role color avatar joined upiId moveInDate moveOutDate'
    );
    emitSocket(
      householdId.toString(),
      'household:member_removed',
      { userId: targetUserId.toString(), members: updatedHousehold?.toJSON()?.members || [] },
      { room: true }
    );
  }

  return { removed: true };
}

/**
 * Promote or demote a household member's role (Admin only, prevents zero admins).
 */
export async function updateMemberRole(householdId, targetUserId, nextRole, requestingUserId, emitSocket) {
  if (!['Admin', 'Member'].includes(nextRole)) {
    throw new AppError('Role must be Admin or Member.', 400);
  }

  const requester = await User.findById(requestingUserId);
  if (!requester?.household?.equals(householdId)) {
    throw new AppError('You are not a member of this household.', 403);
  }
  if (requester.role !== 'Admin') {
    throw new AppError('Only household admins can change member roles.', 403);
  }

  const household = await Household.findById(householdId);
  if (!household) throw new AppError('Household not found.', 404);

  const isMember = household.members.some((m) => m.toString() === targetUserId.toString());
  if (!isMember) throw new AppError('Target user is not a member of this household.', 404);

  const targetUser = await User.findById(targetUserId);
  if (!targetUser) throw new AppError('User not found.', 404);

  if (targetUser.role === 'Admin' && nextRole === 'Member') {
    const adminCount = await User.countDocuments({
      _id: { $in: household.members },
      role: 'Admin',
    });
    if (adminCount <= 1) {
      throw new AppError('At least one Admin must remain in the household.', 400);
    }
  }

  targetUser.role = nextRole;
  await targetUser.save();

  const updatedHousehold = await Household.findById(householdId).populate(
    'members',
    'name email role color avatar joined upiId moveInDate moveOutDate'
  );
  const formatted = updatedHousehold.toJSON();

  if (emitSocket) {
    emitSocket(
      householdId.toString(),
      'household:updated',
      { members: formatted.members },
      { room: true }
    );
  }

  return formatted.members;
}

/**
 * Update a member's move-in and move-out dates (Admin only).
 */
export async function updateMemberMoveDates(
  householdId,
  targetUserId,
  { moveInDate, moveOutDate },
  requestingUserId,
  emitSocket
) {
  const requester = await User.findById(requestingUserId);
  if (!requester?.household?.equals(householdId)) {
    throw new AppError('You are not a member of this household.', 403);
  }
  if (requester.role !== 'Admin') {
    throw new AppError('Only household admins can update move-in/move-out dates.', 403);
  }

  const household = await Household.findById(householdId);
  if (!household || !household.members.some((m) => m.toString() === targetUserId.toString())) {
    throw new AppError('Target user is not a member of this household.', 404);
  }

  const targetUser = await User.findById(targetUserId);
  if (!targetUser) throw new AppError('User not found.', 404);

  const cleanIn = moveInDate ? String(moveInDate).trim() : null;
  const cleanOut = moveOutDate ? String(moveOutDate).trim() : null;
  if (cleanIn && !/^\d{4}-\d{2}-\d{2}$/.test(cleanIn)) {
    throw new AppError('moveInDate must be YYYY-MM-DD.', 400);
  }
  if (cleanOut && !/^\d{4}-\d{2}-\d{2}$/.test(cleanOut)) {
    throw new AppError('moveOutDate must be YYYY-MM-DD.', 400);
  }
  if (cleanIn && cleanOut && cleanOut < cleanIn) {
    throw new AppError('moveOutDate cannot be earlier than moveInDate.', 400);
  }

  if (moveInDate !== undefined) targetUser.moveInDate = cleanIn;
  if (moveOutDate !== undefined) targetUser.moveOutDate = cleanOut;
  await targetUser.save();

  const updatedHousehold = await Household.findById(householdId).populate(
    'members',
    'name email role color avatar joined upiId moveInDate moveOutDate'
  );
  const formatted = updatedHousehold.toJSON();

  if (emitSocket) {
    emitSocket(
      householdId.toString(),
      'household:updated',
      { members: formatted.members },
      { room: true }
    );
  }

  return formatted.members;
}
