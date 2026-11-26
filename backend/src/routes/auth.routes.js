import { Router } from 'express';
import { body } from 'express-validator';
import validate from '../middleware/validate.js';
import auth from '../middleware/auth.js';
import * as ctrl from '../controllers/auth.controller.js';

const router = Router();

router.post(
  '/register',
  [
    body('name').trim().isLength({ min: 2, max: 50 }).withMessage('Please enter your name (2-50 characters)'),
    body('email').trim().isEmail().withMessage('Please enter a valid email address'),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
    body('avatar').optional({ checkFalsy: true }).isString(),
  ],
  validate,
  ctrl.register
);

router.post('/login', ctrl.login);

router.get('/me', auth, ctrl.getMe);

export default router;
