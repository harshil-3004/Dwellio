import { Router } from 'express';
import { body } from 'express-validator';
import validate from '../middleware/validate.js';
import auth from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import * as ctrl from '../controllers/auth.controller.js';

const router = Router();

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: 'Too many authentication attempts. Please try again in a few minutes.',
});

router.post(
  '/register',
  authLimiter,
  [
    body('name').isString().trim().isLength({ min: 2, max: 50 }).withMessage('Please enter your name (2-50 characters)'),
    body('email').isString().trim().isEmail().withMessage('Please enter a valid email address'),
    body('password').isString().isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
    body('avatar').optional({ nullable: true, checkFalsy: true }).isString(),
  ],
  validate,
  ctrl.register
);

router.post(
  '/login',
  authLimiter,
  [
    body('email').isString().trim().isEmail().withMessage('Please enter a valid email address'),
    body('password').isString().notEmpty().withMessage('Password is required'),
  ],
  validate,
  ctrl.login
);

router.post(
  '/forgot-password',
  authLimiter,
  [body('email').isString().trim().isEmail().withMessage('Please enter a valid email address')],
  validate,
  ctrl.forgotPassword
);

router.post(
  '/reset-password',
  authLimiter,
  [
    body('token').isString().trim().notEmpty().withMessage('Reset token is required'),
    body('newPassword').isString().isLength({ min: 8 }).withMessage('New password must be at least 8 characters'),
  ],
  validate,
  ctrl.resetPassword
);

router.get('/me', auth, ctrl.getMe);

router.put(
  '/profile',
  auth,
  [
    body('name').optional().isString().trim().isLength({ min: 2, max: 50 }).withMessage('Name must be 2-50 characters'),
    body('avatar').optional({ nullable: true, checkFalsy: true }).isString().isLength({ max: 250 }),
    body('upiId').optional({ nullable: true, checkFalsy: true }).isString().trim().isLength({ max: 80 }),
    body('theme').optional().isIn(['light', 'dark']).withMessage('Theme must be light or dark'),
    body('color').optional().isString().matches(/^#[0-9a-fA-F]{6}$/).withMessage('Invalid color format'),
    body('notificationPreferences').optional().isObject().withMessage('notificationPreferences must be an object'),
    body('notificationPreferences.expense').optional().isBoolean(),
    body('notificationPreferences.bill').optional().isBoolean(),
    body('notificationPreferences.chore').optional().isBoolean(),
    body('notificationPreferences.announcement').optional().isBoolean(),
    body('notificationPreferences.shopping').optional().isBoolean(),
    body('notificationPreferences.meal').optional().isBoolean(),
  ],
  validate,
  ctrl.updateProfile
);

router.put(
  '/password',
  auth,
  [
    body('currentPassword').isString().notEmpty().withMessage('Current password is required'),
    body('newPassword').isString().isLength({ min: 8 }).withMessage('New password must be at least 8 characters'),
  ],
  validate,
  ctrl.changePassword
);

router.delete(
  '/account',
  auth,
  [body('password').isString().notEmpty().withMessage('Password confirmation is required')],
  validate,
  ctrl.deleteAccount
);

export default router;
