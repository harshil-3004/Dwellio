import { Router } from 'express';
import { body, param, query } from 'express-validator';
import validate, { validateObjectId } from '../middleware/validate.js';
import auth from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import * as ctrl from '../controllers/household.controller.js';

const router = Router();

const inviteLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: 'Too many invite attempts. Please wait a few minutes and try again.',
});

const validateHouseholdParam = [
  param('id')
    .custom((val) => val === 'current' || /^[0-9a-fA-F]{24}$/.test(val))
    .withMessage('Invalid household identifier.'),
  validate,
];

// Public invite preview endpoint (for clear expired/invalid link messages before login)
router.get('/invite-preview', inviteLimiter, ctrl.previewInvite);

// All household routes below require authentication
router.use(auth);

router.post(
  '/',
  [
    body('name').isString().trim().notEmpty().withMessage('Household name is required').isLength({ max: 80 }).withMessage('Name too long'),
    body('shortName').optional().isString().trim().isLength({ max: 5 }).withMessage('Short name max 5 characters'),
    body('location').optional().isString().trim().isLength({ max: 120 }),
    body('address').optional().isString().trim().isLength({ max: 250 }),
  ],
  validate,
  ctrl.create
);

router.get('/current', ctrl.getCurrent);

router.put(
  '/:id',
  validateHouseholdParam,
  [
    body('name').optional().isString().trim().notEmpty().withMessage('Household name cannot be empty').isLength({ max: 80 }),
    body('shortName').optional().isString().trim().isLength({ max: 5 }),
    body('location').optional().isString().trim().isLength({ max: 120 }),
    body('address').optional().isString().trim().isLength({ max: 250 }),
    body('houseRules').optional().isArray(),
  ],
  validate,
  ctrl.update
);

router.post('/:id/invite', validateHouseholdParam, ctrl.generateInvite);

router.post(
  '/join',
  inviteLimiter,
  [body('inviteCode').isString().trim().notEmpty().withMessage('Invite code is required')],
  validate,
  ctrl.join
);

router.delete('/:id/members/:userId', validateHouseholdParam, validateObjectId('userId'), ctrl.removeMember);
router.patch(
  '/:id/members/:userId/role',
  validateHouseholdParam,
  validateObjectId('userId'),
  [body('role').isIn(['Admin', 'Member']).withMessage('Role must be Admin or Member')],
  validate,
  ctrl.updateMemberRole
);
router.patch(
  '/:id/members/:userId/move-dates',
  validateHouseholdParam,
  validateObjectId('userId'),
  [
    body('moveInDate').optional({ nullable: true }).isString(),
    body('moveOutDate').optional({ nullable: true }).isString(),
  ],
  validate,
  ctrl.updateMemberMoveDates
);

// Balance & Settlement routes
router.get('/:id/balances', validateHouseholdParam, ctrl.getBalances);
router.get(
  '/:id/balances/explain',
  validateHouseholdParam,
  [query('counterpartyId').isMongoId().withMessage('Valid counterpartyId is required.')],
  validate,
  ctrl.explainBalance
);
router.get('/:id/settlement-plan', validateHouseholdParam, ctrl.getSettlementPlan);
router.post('/:id/smart-settle', validateHouseholdParam, ctrl.executeSmartSettle);
router.patch('/:id/smart-settlement-toggle', validateHouseholdParam, ctrl.toggleSmartSettlement);
router.patch(
  '/:id/away-settings',
  validateHouseholdParam,
  [body('categorySkipAway').isObject().withMessage('categorySkipAway object is required')],
  validate,
  ctrl.updateAwaySettings
);

export default router;
