import { Router } from 'express';
import { body } from 'express-validator';
import auth from '../middleware/auth.js';
import validate, { validateObjectId } from '../middleware/validate.js';
import * as ctrl from '../controllers/poll.controller.js';

const router = Router();
router.use(auth);

router.get('/', ctrl.getAll);

router.post(
  '/',
  [
    body('title').isString().trim().notEmpty().isLength({ max: 160 }),
    body('options').isArray({ min: 2, max: 6 }).withMessage('Poll must have 2 to 6 options'),
    body('multipleChoice').optional().isBoolean(),
    body('anonymous').optional().isBoolean(),
    body('deadline').optional({ nullable: true }).isString(),
  ],
  validate,
  ctrl.create
);

router.post(
  '/:id/vote',
  validateObjectId('id'),
  [
    body('optionId').optional().isString(),
    body('optionIds').optional().isArray(),
  ],
  validate,
  ctrl.vote
);

router.patch('/:id/close', validateObjectId('id'), ctrl.close);
router.delete('/:id', validateObjectId('id'), ctrl.remove);

export default router;
