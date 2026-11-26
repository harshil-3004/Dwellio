import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import env from '../config/env.js';

/**
 * Register a new user.
 */
export async function register({ name, email, password, avatar }) {
  const normalizedEmail = (email || '').trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const user = await User.create({ name: (name || '').trim(), email: normalizedEmail, password, avatar: avatar || null });

  const token = signToken(user._id);
  const userData = user.toJSON();

  return { token, user: userData };
}

/**
 * Login with email and password.
 */
export async function login({ email, password }) {
  if (!email || !password) {
    throw new AppError('Email and password are required.', 400);
  }

  const normalizedEmail = (email || '').trim().toLowerCase();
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
 * Sign a JWT token for a user.
 */
function signToken(userId) {
  return jwt.sign({ id: userId }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}
