import Household from '../models/Household.js';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import { createActivity } from './activity.service.js';
import { fanOutNotification } from './notification.service.js';

/**
 * Create a new household and set the creator as Admin.
 */
export async function createHousehold(userId, data) {
  const user = await User.findById(userId);
  if (user.household) {
    throw new AppError('You are already a member of a household. Leave it first.', 400);
  }

  const household = new Household({
    name: data.name,
    shortName: data.shortName?.toUpperCase() || data.name.substring(0, 2).toUpperCase(),
    location: data.location || '',
    address: data.address || '',
    wifi: data.wifi || {},
    security: data.security || {},
    houseRules: data.houseRules || [],
    members: [userId],
  });

  household.generateInviteCode();
  await household.save();

  // Set user as Admin and link to household
  user.household = household._id;
  user.role = 'Admin';
  await user.save();

  return household.toJSON();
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
    'name email role color avatar joined'
  );
  if (!household) {
    throw new AppError('Household not found.', 404);
  }

  return household.toJSON();
}

/**
 * Update household details (Admin only).
 */
export async function updateHousehold(householdId, userId, data) {
  const user = await User.findById(userId);
  if (!user?.household?.equals(householdId)) {
    throw new AppError('You are not a member of this household.', 403);
  }
  if (user.role !== 'Admin') {
    throw new AppError('Only admins can update household details.', 403);
  }

  const allowed = ['name', 'shortName', 'location', 'address', 'wifi', 'security', 'houseRules'];
  const updates = {};
  for (const key of allowed) {
    if (data[key] !== undefined) updates[key] = data[key];
  }

  const household = await Household.findByIdAndUpdate(householdId, updates, {
    new: true,
    runValidators: true,
  }).populate('members', 'name email role color avatar joined');

  return household.toJSON();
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
  const result = household.generateInviteCode();
  await household.save();

  return result;
}

/**
 * Join a household via invite code or token.
 */
export async function joinHousehold(userId, inviteCode) {
  const user = await User.findById(userId);
  if (user.household) {
    throw new AppError('You are already a member of a household. Leave it first.', 400);
  }

  const clean = (inviteCode || '').trim();
  const household = await Household.findOne({
    $or: [
      { inviteCode: clean.toUpperCase() },
      { inviteToken: clean }
    ],
    inviteExpiresAt: { $gt: new Date() },
  });

  if (!household) {
    throw new AppError('Invalid or expired invite code.', 400);
  }

  // Add user to household if not already present
  if (!household.members.some((m) => m.equals(userId))) {
    household.members.push(userId);
    await household.save();
  }

  user.household = household._id;
  user.role = 'Member';
  await user.save();

  // Create activity and fan out notification to other members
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
  });

  const populated = await Household.findById(household._id).populate(
    'members',
    'name email role color avatar joined'
  );

  return populated.toJSON();
}

/**
 * Remove a member or leave household.
 */
export async function removeMember(householdId, targetUserId, requestingUserId) {
  const requester = await User.findById(requestingUserId);
  const isSelf = targetUserId === requestingUserId;

  if (!requester?.household?.equals(householdId)) {
    throw new AppError('You are not a member of this household.', 403);
  }

  if (!isSelf && requester.role !== 'Admin') {
    throw new AppError('Only admins can remove other members.', 403);
  }

  // Remove from household
  await Household.findByIdAndUpdate(householdId, {
    $pull: { members: targetUserId },
  });

  const targetUser = await User.findById(targetUserId);
  if (targetUser) {
    targetUser.household = null;
    targetUser.role = 'Member';
    await targetUser.save();
  }

  return { removed: true };
}
