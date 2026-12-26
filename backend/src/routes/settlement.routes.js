import { Router } from 'express';
import { body } from 'express-validator';
import validate, { validateObjectId } from '../middleware/validate.js';
import auth from '../middleware/auth.js';
import * as ctrl from '../controllers/settlement.controller.js';

const router = Router();
router.use(auth);

router.get('/', ctrl.getAll);

router.post(
  '/',
  [
    body('toId').isMongoId().withMessage('Valid recipient ID is required'),
    body('fromId').optional().isMongoId().withMessage('Invalid payer ID'),
    body('amount').optional().isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
    body('amountPaise').optional().isInt({ gt: 0 }).withMessage('amountPaise must be greater than 0'),
    body('paymentMethod').optional().isIn(['UPI', 'Cash', 'Bank Transfer', 'Other']).withMessage('Invalid payment method'),
    body('note').optional().isString().isLength({ max: 200 }).withMessage('Note cannot exceed 200 characters'),
    body('proof').optional({ nullable: true }).isString(),
  ],
  validate,
  ctrl.create
);

router.delete('/:id', validateObjectId('id'), ctrl.remove);

export default router;
