import { Router } from 'express';
import { body } from 'express-validator';
import validate from '../middleware/validate.js';
import auth from '../middleware/auth.js';
import * as ctrl from '../controllers/household.controller.js';

const router = Router();

// All household routes require authentication
router.use(auth);

router.post(
  '/',
  [body('name').trim().notEmpty().withMessage('Household name is required')],
  validate,
  ctrl.create
);

router.get('/current', ctrl.getCurrent);

router.put('/:id', ctrl.update);

router.post('/:id/invite', ctrl.generateInvite);

router.post(
  '/join',
  [body('inviteCode').trim().notEmpty().withMessage('Invite code is required')],
  validate,
  ctrl.join
);

router.delete('/:id/members/:userId', ctrl.removeMember);

// Balance & Settlement routes
router.get('/:id/balances', ctrl.getBalances);
router.get('/:id/settlement-plan', ctrl.getSettlementPlan);
router.post('/:id/smart-settle', ctrl.executeSmartSettle);
router.patch('/:id/smart-settlement-toggle', ctrl.toggleSmartSettlement);

export default router;
