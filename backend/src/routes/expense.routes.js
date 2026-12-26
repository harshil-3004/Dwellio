import { Router } from 'express';
import { body } from 'express-validator';
import validate, { validateObjectId } from '../middleware/validate.js';
import auth from '../middleware/auth.js';
import * as ctrl from '../controllers/expense.controller.js';

const EXPENSE_CATEGORIES = ['Rent', 'Groceries', 'Utilities', 'Internet', 'Food', 'Household', 'Transport', 'Other'];

const router = Router();
router.use(auth);

router.get('/', ctrl.getAll);

router.post(
  '/',
  [
    body('title').isString().trim().notEmpty().withMessage('Description is required').isLength({ max: 100 }).withMessage('Title cannot exceed 100 characters'),
    body('amount').optional().isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
    body('amountPaise').optional().isInt({ gt: 0 }).withMessage('amountPaise must be greater than 0'),
    body('category').optional().isIn(EXPENSE_CATEGORIES).withMessage('Invalid category'),
    body('splitType').optional().isIn(['equal', 'custom', 'exact', 'percentage', 'shares']).withMessage('Invalid split type'),
    body('receipt').optional({ nullable: true }).isString(),
    body('date').optional({ nullable: true }).isString().matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Date must be YYYY-MM-DD'),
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
    body('category').optional().isIn(EXPENSE_CATEGORIES).withMessage('Invalid category'),
    body('splitType').optional().isIn(['equal', 'custom', 'exact', 'percentage', 'shares']).withMessage('Invalid split type'),
    body('receipt').optional({ nullable: true }).isString(),
    body('date').optional({ nullable: true }).isString().matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Date must be YYYY-MM-DD'),
  ],
  validate,
  ctrl.update
);

router.delete('/:id', validateObjectId('id'), ctrl.remove);

// Dispute flag / resolve
router.patch(
  '/:id/dispute',
  validateObjectId('id'),
  [
    body('disputed').isBoolean().withMessage('disputed must be a boolean'),
    body('reason').optional().isString().trim().isLength({ max: 300 }).withMessage('Reason cannot exceed 300 characters'),
  ],
  validate,
  ctrl.toggleDispute
);

// Comments thread
router.get('/:id/comments', validateObjectId('id'), ctrl.getComments);
router.post(
  '/:id/comments',
  validateObjectId('id'),
  [body('body').isString().trim().notEmpty().withMessage('Comment text is required').isLength({ max: 1000 }).withMessage('Comment cannot exceed 1000 characters')],
  validate,
  ctrl.addComment
);
router.put(
  '/:id/comments/:commentId',
  validateObjectId('id'),
  validateObjectId('commentId'),
  [body('body').isString().trim().notEmpty().withMessage('Comment text is required').isLength({ max: 1000 }).withMessage('Comment cannot exceed 1000 characters')],
  validate,
  ctrl.updateComment
);
router.delete(
  '/:id/comments/:commentId',
  validateObjectId('id'),
  validateObjectId('commentId'),
  ctrl.deleteComment
);

export default router;
