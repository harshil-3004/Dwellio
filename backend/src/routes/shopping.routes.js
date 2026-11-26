import { Router } from 'express';
import { body } from 'express-validator';
import validate from '../middleware/validate.js';
import auth from '../middleware/auth.js';
import * as ctrl from '../controllers/shopping.controller.js';

const router = Router();
router.use(auth);

router.get('/', ctrl.getAll);

router.post(
  '/',
  [body('label').trim().notEmpty().withMessage('Item name is required')],
  validate,
  ctrl.create
);

router.patch('/:id/toggle', ctrl.toggle);
router.delete('/:id', ctrl.remove);

export default router;
