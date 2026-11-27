import { Router } from 'express';
import { body } from 'express-validator';
import validate, { validateObjectId } from '../middleware/validate.js';
import auth from '../middleware/auth.js';
import * as ctrl from '../controllers/announcement.controller.js';

const router = Router();
router.use(auth);

router.get('/', ctrl.getAll);

router.post(
  '/',
  [
    body('text').isString().trim().notEmpty().withMessage('Announcement text is required').isLength({ max: 500 }).withMessage('Announcement too long'),
    body('pinned').optional().isBoolean(),
    body('poll').optional({ nullable: true }).isObject(),
  ],
  validate,
  ctrl.create
);

router.patch('/:id/pin', validateObjectId('id'), ctrl.togglePin);

router.post(
  '/:id/vote',
  validateObjectId('id'),
  [body('optionId').isString().notEmpty().withMessage('Poll optionId is required')],
  validate,
  ctrl.vote
);

router.delete('/:id', validateObjectId('id'), ctrl.remove);

export default router;
