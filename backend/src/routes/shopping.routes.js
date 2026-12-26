import { Router } from 'express';
import { body } from 'express-validator';
import validate, { validateObjectId } from '../middleware/validate.js';
import auth from '../middleware/auth.js';
import * as ctrl from '../controllers/shopping.controller.js';

const SHOPPING_CATEGORIES = ['Dairy', 'Bakery', 'Cleaning', 'Produce', 'Personal', 'Grains', 'Beverages', 'Other'];

const router = Router();
router.use(auth);

router.get('/', ctrl.getAll);
router.get('/frequent', ctrl.getFrequent);

router.post(
  '/',
  [
    body('label').isString().trim().notEmpty().withMessage('Item name is required').isLength({ max: 100 }),
    body('quantity').optional().isString().isLength({ max: 40 }),
    body('category').optional().isIn(SHOPPING_CATEGORIES).withMessage('Invalid shopping category'),
  ],
  validate,
  ctrl.create
);

router.put(
  '/:id',
  validateObjectId('id'),
  [
    body('label').optional().isString().trim().notEmpty().withMessage('Item name cannot be empty').isLength({ max: 100 }),
    body('quantity').optional().isString().isLength({ max: 40 }),
    body('category').optional().isIn(SHOPPING_CATEGORIES).withMessage('Invalid shopping category'),
  ],
  validate,
  ctrl.update
);

router.patch('/:id/claim', validateObjectId('id'), ctrl.claim);
router.patch('/:id/release', validateObjectId('id'), ctrl.release);
router.patch('/:id/toggle', validateObjectId('id'), ctrl.toggle);
router.delete('/:id', validateObjectId('id'), ctrl.remove);

export default router;
