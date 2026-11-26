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
  ],
  validate,
  ctrl.create
);

router.patch('/:id/toggle', validateObjectId('id'), ctrl.toggle);
router.delete('/:id', validateObjectId('id'), ctrl.remove);

export default router;
