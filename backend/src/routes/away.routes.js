import { Router } from 'express';
import { body } from 'express-validator';
import auth from '../middleware/auth.js';
import validate, { validateObjectId } from '../middleware/validate.js';
import * as ctrl from '../controllers/away.controller.js';

const router = Router();
router.use(auth);

router.get('/', ctrl.getAll);

router.post(
  '/',
  [
    body('startDate').isString().matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('startDate must be YYYY-MM-DD'),
    body('endDate').isString().matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('endDate must be YYYY-MM-DD'),
    body('note').optional().isString().isLength({ max: 200 }).withMessage('Note cannot exceed 200 characters'),
  ],
  validate,
  ctrl.create
);

router.put(
  '/:id',
  validateObjectId('id'),
  [
    body('startDate').optional().isString().matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('startDate must be YYYY-MM-DD'),
    body('endDate').optional().isString().matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('endDate must be YYYY-MM-DD'),
    body('note').optional().isString().isLength({ max: 200 }).withMessage('Note cannot exceed 200 characters'),
  ],
  validate,
  ctrl.update
);

router.delete('/:id', validateObjectId('id'), ctrl.cancel);

export default router;
