import { Router } from 'express';
import { body } from 'express-validator';
import validate, { validateObjectId } from '../middleware/validate.js';
import auth from '../middleware/auth.js';
import * as ctrl from '../controllers/expense.controller.js';

const router = Router();
router.use(auth);

router.get('/', ctrl.getAll);

router.post(
  '/',
  [
    body('title').isString().trim().notEmpty().withMessage('Description is required').isLength({ max: 100 }).withMessage('Title cannot exceed 100 characters'),
    body('amount').optional().isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
    body('amountPaise').optional().isInt({ gt: 0 }).withMessage('amountPaise must be greater than 0'),
    body('category').optional().isIn(['Food', 'Groceries', 'Utilities', 'Rent', 'Household', 'Transport', 'Entertainment', 'Other']).withMessage('Invalid category'),
    body('splitType').optional().isIn(['equal', 'custom', 'exact', 'percentage', 'shares']).withMessage('Invalid split type'),
    body('receipt').optional({ nullable: true }).isString(),
  ],
  validate,
  ctrl.create
);

router.put(
  '/:id',
  validateObjectId('id'),
  [
    body('title').optional().isString().trim().notEmpty().withMessage('Description cannot be empty').isLength({ max: 100 }).withMessage('Title cannot exceed 100 characters'),
    body('amount').optional().isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
    body('amountPaise').optional().isInt({ gt: 0 }).withMessage('amountPaise must be greater than 0'),
    body('category').optional().isIn(['Food', 'Groceries', 'Utilities', 'Rent', 'Household', 'Transport', 'Entertainment', 'Other']).withMessage('Invalid category'),
    body('splitType').optional().isIn(['equal', 'custom', 'exact', 'percentage', 'shares']).withMessage('Invalid split type'),
    body('receipt').optional({ nullable: true }).isString(),
  ],
  validate,
  ctrl.update
);

router.delete('/:id', validateObjectId('id'), ctrl.remove);
router.patch('/:id/settle', validateObjectId('id'), ctrl.settle);

export default router;
