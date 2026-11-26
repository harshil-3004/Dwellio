import { Router } from 'express';
import { body } from 'express-validator';
import validate, { validateObjectId } from '../middleware/validate.js';
import auth from '../middleware/auth.js';
import * as ctrl from '../controllers/shopping.controller.js';

const router = Router();
router.use(auth);

router.get('/', ctrl.getAll);

router.post(
  '/',
  [
    body('label').isString().trim().notEmpty().withMessage('Item name is required').isLength({ max: 100 }),
    body('quantity').optional().isString().isLength({ max: 40 }),
    body('category').optional().isString().isLength({ max: 40 }),
  ],
  validate,
  ctrl.create
);

router.patch('/:id/toggle', validateObjectId('id'), ctrl.toggle);
router.delete('/:id', validateObjectId('id'), ctrl.remove);

export default router;
