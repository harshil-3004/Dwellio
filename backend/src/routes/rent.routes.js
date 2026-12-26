import { Router } from 'express';
import { body } from 'express-validator';
import auth from '../middleware/auth.js';
import validate, { validateObjectId } from '../middleware/validate.js';
import * as ctrl from '../controllers/rent.controller.js';

const router = Router();
router.use(auth);

router.get('/config', ctrl.getConfig);
router.put(
  '/config',
  [
    body('monthlyRentPaise').isInt({ gt: 0 }).withMessage('monthlyRentPaise must be a positive integer'),
    body('dueDay').optional().isInt({ min: 1, max: 31 }),
    body('payerId').optional().isMongoId(),
    body('splitMode').optional().isIn(['equal', 'custom']),
    body('memberShares').optional().isArray(),
    body('vacantHandling').optional().isIn(['split', 'unallocated']),
  ],
  validate,
  ctrl.upsertConfig
);

router.get('/cycles', ctrl.getCycles);
router.post(
  '/cycles/preview',
  [
    body('month').isString().matches(/^\d{4}-\d{2}$/).withMessage('month must be YYYY-MM'),
    body('vacantHandling').optional().isIn(['split', 'unallocated']),
  ],
  validate,
  ctrl.previewCycle
);
router.post(
  '/cycles/confirm',
  [
    body('month').isString().matches(/^\d{4}-\d{2}$/).withMessage('month must be YYYY-MM'),
    body('vacantHandling').optional().isIn(['split', 'unallocated']),
  ],
  validate,
  ctrl.confirmCycle
);
router.patch(
  '/cycles/:id/entries/:userId/pay',
  validateObjectId('id'),
  validateObjectId('userId'),
  [body('status').optional().isIn(['paid', 'pending'])],
  validate,
  ctrl.toggleEntryStatus
);

router.get('/move-out-summary/:userId', validateObjectId('userId'), ctrl.getMoveOutSummary);

router.get('/deposits', ctrl.getDeposits);
router.post(
  '/deposits',
  [
    body('memberId').isMongoId().withMessage('Valid memberId is required'),
    body('amountPaise').isInt({ gt: 0 }).withMessage('amountPaise must be a positive integer'),
    body('paidDate').isString().matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('paidDate must be YYYY-MM-DD'),
    body('heldBy').optional().isString().isLength({ max: 100 }),
    body('notes').optional().isString().isLength({ max: 300 }),
  ],
  validate,
  ctrl.createDeposit
);
router.post(
  '/deposits/:id/deductions',
  validateObjectId('id'),
  [
    body('reason').isString().trim().notEmpty().isLength({ max: 200 }),
    body('amountPaise').isInt({ gt: 0 }),
  ],
  validate,
  ctrl.addDeduction
);
router.patch(
  '/deposits/:id/refund',
  validateObjectId('id'),
  [
    body('refundStatus').isIn(['held', 'partially_refunded', 'refunded']),
    body('refundedAmountPaise').optional().isInt({ min: 0 }),
  ],
  validate,
  ctrl.updateRefund
);

export default router;
