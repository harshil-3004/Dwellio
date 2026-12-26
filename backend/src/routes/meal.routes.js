import { Router } from 'express';
import { body } from 'express-validator';
import validate from '../middleware/validate.js';
import auth from '../middleware/auth.js';
import * as ctrl from '../controllers/meal.controller.js';

const router = Router();
router.use(auth);

router.get('/', ctrl.getMeals);
router.get('/summary', ctrl.getSummary);

router.put(
  '/slot',
  [
    body('date').isString().matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Valid date (YYYY-MM-DD) is required'),
    body('mealType').isIn(['breakfast', 'lunch', 'dinner']).withMessage('Invalid meal type'),
    body('status').optional().isIn(['in', 'out']).withMessage('Status must be in or out'),
    body('guestCount').optional().isInt({ min: 0, max: 10 }).withMessage('Guest count must be 0-10'),
    body('userId').optional().isMongoId().withMessage('Invalid userId'),
  ],
  validate,
  ctrl.upsertSlot
);

router.patch(
  '/menu',
  [
    body('date').isString().matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Valid date (YYYY-MM-DD) is required'),
    body('mealType').isIn(['breakfast', 'lunch', 'dinner']).withMessage('Invalid meal type'),
    body('menu').optional().isString().isLength({ max: 160 }).withMessage('Menu max 160 chars'),
    body('cookNote').optional().isString().isLength({ max: 200 }).withMessage('Cook note max 200 chars'),
  ],
  validate,
  ctrl.updateMenu
);

router.post(
  '/split-expense',
  [
    body('amount').isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
    body('title').optional().isString().trim().isLength({ max: 100 }),
    body('payerId').optional().isMongoId(),
    body('from').optional().isString().matches(/^\d{4}-\d{2}-\d{2}$/),
    body('to').optional().isString().matches(/^\d{4}-\d{2}-\d{2}$/),
  ],
  validate,
  ctrl.splitExpense
);

export default router;
