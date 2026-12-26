import { Router } from 'express';
import { body } from 'express-validator';
import validate, { validateObjectId } from '../middleware/validate.js';
import auth from '../middleware/auth.js';
import * as ctrl from '../controllers/bill.controller.js';

const router = Router();
router.use(auth);

router.get('/', ctrl.getAll);
router.get('/trends', ctrl.getTrends);

router.post(
  '/',
  [
    body('name').isString().trim().notEmpty().withMessage('Bill name is required').isLength({ max: 80 }),
    body('amount').optional({ nullable: true }).isFloat({ min: 0 }).withMessage('Amount cannot be negative'),
    body('amountPaise').optional({ nullable: true }).isInt({ gt: 0 }),
    body('billingType').optional().isIn(['fixed', 'variable']),
    body('needsAmount').optional().isBoolean(),
    body('payerId').optional().isMongoId().withMessage('Invalid payer ID'),
    body('participantIds').optional().isArray(),
    body('status').optional().isIn(['upcoming', 'due-soon', 'overdue', 'paid']),
    body('recurringFrequency').optional().isIn(['none', 'weekly', 'monthly', 'quarterly', 'yearly']),
  ],
  validate,
  ctrl.create
);

router.put(
  '/:id',
  validateObjectId('id'),
  [
    body('name').optional().isString().trim().notEmpty().withMessage('Bill name cannot be empty').isLength({ max: 80 }),
    body('amount').optional().isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
    body('amountPaise').optional().isInt({ gt: 0 }),
    body('billingType').optional().isIn(['fixed', 'variable']),
    body('payerId').optional().isMongoId().withMessage('Invalid payer ID'),
    body('participantIds').optional().isArray(),
    body('status').optional().isIn(['upcoming', 'due-soon', 'overdue', 'paid']),
    body('recurringFrequency').optional().isIn(['none', 'weekly', 'monthly', 'quarterly', 'yearly']),
  ],
  validate,
  ctrl.update
);

router.patch(
  '/:id/amount',
  validateObjectId('id'),
  [
    body('amount').optional().isFloat({ gt: 0 }),
    body('amountPaise').optional().isInt({ gt: 0 }),
  ],
  validate,
  ctrl.setAmount
);
router.get('/:id/history', validateObjectId('id'), ctrl.getHistory);
router.patch('/:id/toggle-paid', validateObjectId('id'), ctrl.togglePaid);
router.delete('/:id', validateObjectId('id'), ctrl.remove);

export default router;
