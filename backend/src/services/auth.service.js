import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Household from '../models/Household.js';
import Notification from '../models/Notification.js';
import PushSubscription from '../models/PushSubscription.js';
import AppError from '../utils/AppError.js';
import env from '../config/env.js';
import { leaveUserHouseholdRoom } from '../socket/index.js';
import { isEmailConfigured, sendPasswordResetEmail } from './email.service.js';

/**
 * Register a new user.
 */
export async function register({ name, email, password, avatar }) {
  const normalizedEmail = (email || '').trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const user = await User.create({
    name: (name || '').trim(),
    email: normalizedEmail,
    password,
    avatar: avatar || null,
  });

  const token = signToken(user._id);
  const userData = user.toJSON();

  return { token, user: userData };
}

/**
 * Login with email and password.
 */
export async function login({ email, password }) {
  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
    throw new AppError('Email and password are required.', 400);
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+password');
  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new AppError('Invalid email or password.', 401);
  }

  const token = signToken(user._id);
  const userData = user.toJSON();

  return { token, user: userData };
}

/**
 * Get the current user's profile (with populated household).
 */
export async function getMe(userId) {
  const user = await User.findById(userId).populate('household');
  if (!user) {
    throw new AppError('User not found.', 404);
  }
  return user.toJSON();
}

/**
 * Update the authenticated user's profile, theme, or notification preferences.
 */
export async function updateProfile(userId, { name, avatar, upiId, color, theme, notificationPreferences }, emitSocket) {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User not found.', 404);
  }

  let nameChanged = false;
  if (typeof name === 'string') {
    const trimmed = name.trim();
    if (trimmed.length < 2 || trimmed.length > 50) {
      throw new AppError('Name must be between 2 and 50 characters.', 400);
    }
    if (trimmed !== user.name) {
      user.name = trimmed;
      nameChanged = true;
    }
  }

  if (avatar !== undefined) {
    user.avatar = avatar ? String(avatar) : null;
  }

  if (upiId !== undefined) {
    const cleanedUpi = String(upiId || '').trim();
    if (cleanedUpi && !/^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,}$/.test(cleanedUpi)) {
      throw new AppError('Enter a valid UPI ID (e.g. name@upi).', 400);
    }
    user.upiId = cleanedUpi;
  }

  if (typeof color === 'string' && /^#[0-9a-fA-F]{6}$/.test(color.trim())) {
    user.color = color.trim();
  }

  if (theme === 'light' || theme === 'dark') {
    user.theme = theme;
  }

  if (notificationPreferences && typeof notificationPreferences === 'object') {
    const allowedPrefs = ['expense', 'bill', 'chore', 'announcement', 'shopping', 'meal'];
    if (!user.notificationPreferences) {
      user.notificationPreferences = {};
    }
    for (const key of allowedPrefs) {
      if (typeof notificationPreferences[key] === 'boolean') {
        user.notificationPreferences[key] = notificationPreferences[key];
      }
    }
  }

  await user.save();

  if (nameChanged && user.household && emitSocket) {
    emitSocket(
      user.household.toString(),
      'household:member_updated',
      { userId: user._id.toString(), name: user.name, color: user.color },
      { room: true }
    );
  }

  const populated = await User.findById(user._id).populate('household');
  return populated.toJSON();
}

/**
 * Change password for authenticated user.
 */
export async function changePassword(userId, { currentPassword, newPassword }) {
  if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
    throw new AppError('Current password and new password are required.', 400);
  }
  if (newPassword.length < 8) {
    throw new AppError('New password must be at least 8 characters.', 400);
  }

  const user = await User.findById(userId).select('+password');
  if (!user) {
    throw new AppError('User not found.', 404);
  }

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    throw new AppError('Current password is incorrect.', 401);
  }

  user.password = newPassword;
  await user.save();

  return { updated: true };
}

/**
 * Generate a time-limited password reset token.
 * Note: Actual email delivery requires an external SMTP provider configuration.
 */
export async function forgotPassword({ email }) {
  if (typeof email !== 'string' || !email.trim()) {
    throw new AppError('Email is required.', 400);
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });

  const emailConfigured = isEmailConfigured();

  if (user) {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes
    await user.save({ validateBeforeSave: false });

    const resetUrl = `${env.CLIENT_URL}/reset-password?token=${rawToken}`;
    if (emailConfigured) {
      await sendPasswordResetEmail({
        to: normalizedEmail,
        name: user.name,
        resetUrl,
      });
    } else if (env.isDev) {
      console.log(`[Dwellio Auth] Password reset URL for ${normalizedEmail}: ${resetUrl}`);
    }
  }

  return {
    emailConfigured,
    message: emailConfigured
      ? 'If an account exists for that email, a password reset link has been sent.'
      : 'Password reset token generated, but email delivery (SMTP) is not configured on this server.',
  };
}

/**
 * Complete password reset using a valid reset token.
 */
export async function resetPassword({ token, newPassword }) {
  if (typeof token !== 'string' || !token.trim()) {
    throw new AppError('Reset token is required.', 400);
  }
  if (typeof newPassword !== 'string' || newPassword.length < 8) {
    throw new AppError('New password must be at least 8 characters.', 400);
  }

  const hashedToken = crypto.createHash('sha256').update(token.trim()).digest('hex');

  const user = await User.findOne({
    resetPasswordToken: hashedToken,
    resetPasswordExpires: { $gt: new Date() },
  }).select('+password +resetPasswordToken +resetPasswordExpires');

  if (!user) {
    throw new AppError('Reset token is invalid or has expired.', 400);
  }

  user.password = newPassword;
  user.resetPasswordToken = null;
  user.resetPasswordExpires = null;
  await user.save();

  return { reset: true };
}

/**
 * Delete authenticated user account cleanly.
 */
export async function deleteAccount(userId, { password }, emitSocket) {
  if (typeof password !== 'string' || !password) {
    throw new AppError('Password confirmation is required to delete your account.', 400);
  }

  const user = await User.findById(userId).select('+password');
  if (!user) {
    throw new AppError('User not found.', 404);
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new AppError('Incorrect password.', 401);
  }

  const householdId = user.household;
  if (householdId) {
    const household = await Household.findById(householdId);
    if (household) {
      household.members = household.members.filter((m) => !m.equals(userId));
      await household.save();

      // Promote another member to Admin if departing user was Admin and members remain
      if (user.role === 'Admin' && household.members.length > 0) {
        const remainingAdmins = await User.countDocuments({
          _id: { $in: household.members },
          role: 'Admin',
        });
        if (remainingAdmins === 0) {
          await User.findByIdAndUpdate(household.members[0], { role: 'Admin' });
        }
      }

      leaveUserHouseholdRoom(userId, householdId);
      if (emitSocket) {
        emitSocket(
          householdId.toString(),
          'household:member_removed',
          { userId: userId.toString(), userName: user.name },
          { room: true }
        );
      }
    }
  }

  await Notification.deleteMany({ recipient: userId });
  await PushSubscription.deleteMany({ user: userId });
  await User.findByIdAndDelete(userId);

  return { deleted: true };
}

/**
 * Sign a JWT token for a user.
 */
function signToken(userId) {
  return jwt.sign({ id: userId }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}
