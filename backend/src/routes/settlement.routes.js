import { Router } from 'express';
import { body } from 'express-validator';
import validate from '../middleware/validate.js';
import auth from '../middleware/auth.js';
import * as ctrl from '../controllers/settlement.controller.js';

const router = Router();
router.use(auth);

router.get('/', ctrl.getAll);

router.post(
  '/',
  [
    body('toId').notEmpty().withMessage('Recipient is required'),
    body('amount').optional().isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
    body('amountPaise').optional().isInt({ gt: 0 }).withMessage('amountPaise must be greater than 0'),
  ],
  validate,
  ctrl.create
);

router.delete('/:id', ctrl.remove);

export default router;
