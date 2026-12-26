import { Router } from 'express';
import { body } from 'express-validator';
import validate, { validateObjectId } from '../middleware/validate.js';
import auth from '../middleware/auth.js';
import * as ctrl from '../controllers/chore.controller.js';

const router = Router();
router.use(auth);

router.get('/', ctrl.getAll);

router.post(
  '/',
  [
    body('label').isString().trim().notEmpty().withMessage('Chore label is required').isLength({ max: 120 }),
    body('assigneeId').optional().isMongoId().withMessage('Invalid assignee ID'),
    body('section').optional().isIn(['today', 'mine', 'house']).withMessage('Invalid chore section'),
    body('dueDate').optional().isString(),
    body('frequency').optional().isIn(['none', 'daily', 'weekly', 'biweekly']).withMessage('Invalid frequency'),
    body('rotate').optional().isBoolean(),
    body('rotationPool').optional().isArray(),
  ],
  validate,
  ctrl.create
);

router.put(
  '/:id',
  validateObjectId('id'),
  [
    body('label').optional().isString().trim().notEmpty().withMessage('Chore label cannot be empty').isLength({ max: 120 }),
    body('assigneeId').optional().isMongoId().withMessage('Invalid assignee ID'),
    body('section').optional().isIn(['today', 'mine', 'house']).withMessage('Invalid chore section'),
    body('dueDate').optional().isString(),
    body('frequency').optional().isIn(['none', 'daily', 'weekly', 'biweekly']).withMessage('Invalid frequency'),
    body('rotate').optional().isBoolean(),
    body('rotationPool').optional().isArray(),
  ],
  validate,
  ctrl.update
);

router.patch('/:id/toggle', validateObjectId('id'), ctrl.toggle);
router.delete('/:id', validateObjectId('id'), ctrl.remove);

export default router;
