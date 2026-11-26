import { Router } from 'express';
import { body } from 'express-validator';
import validate from '../middleware/validate.js';
import auth from '../middleware/auth.js';
import * as ctrl from '../controllers/announcement.controller.js';

const router = Router();
router.use(auth);

router.get('/', ctrl.getAll);

router.post(
  '/',
  [body('text').isString().trim().notEmpty().withMessage('Announcement text is required').isLength({ max: 500 }).withMessage('Announcement too long')],
  validate,
  ctrl.create
);

export default router;
