import { Router } from 'express';
import { body } from 'express-validator';
import validate, { validateObjectId } from '../middleware/validate.js';
import auth from '../middleware/auth.js';
import * as ctrl from '../controllers/recurringExpense.controller.js';

const router = Router();
router.use(auth);

router.get('/', ctrl.getAll);

router.post(
  '/',
  [
    body('title').isString().trim().notEmpty().withMessage('Title is required').isLength({ max: 100 }),
    body('amount').optional().isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
    body('amountPaise').optional().isInt({ gt: 0 }).withMessage('amountPaise must be greater than 0'),
    body('category').optional().isIn(['Food', 'Groceries', 'Utilities', 'Rent', 'Household', 'Transport', 'Entertainment', 'Other']),
    body('splitType').optional().isIn(['equal', 'custom', 'exact', 'percentage', 'shares']).withMessage('Invalid split type'),
    body('shares').optional({ nullable: true }).isArray(),
    body('frequency').optional().isIn(['daily', 'weekly', 'monthly', 'yearly']).withMessage('Invalid frequency'),
    body('payerId').optional().isMongoId().withMessage('Invalid payer ID'),
    body('participantIds').optional().isArray(),
  ],
  validate,
  ctrl.create
);

router.patch('/:id/toggle', validateObjectId('id'), ctrl.toggle);
router.post('/:id/trigger', validateObjectId('id'), ctrl.trigger);
router.delete('/:id', validateObjectId('id'), ctrl.remove);

export default router;
