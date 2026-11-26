import { Router } from 'express';
import { body } from 'express-validator';
import validate from '../middleware/validate.js';
import auth from '../middleware/auth.js';
import * as ctrl from '../controllers/expense.controller.js';

const router = Router();
router.use(auth);

router.get('/', ctrl.getAll);

router.post(
  '/',
  [
    body('title').trim().notEmpty().withMessage('Description is required'),
    body('amount').isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
  ],
  validate,
  ctrl.create
);

router.put('/:id', ctrl.update);
router.delete('/:id', ctrl.remove);
router.patch('/:id/settle', ctrl.settle);

export default router;
