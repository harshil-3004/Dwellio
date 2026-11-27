import { Router } from 'express';
import { body } from 'express-validator';
import auth from '../middleware/auth.js';
import validate, { validateObjectId } from '../middleware/validate.js';
import * as ctrl from '../controllers/notification.controller.js';

const router = Router();
router.use(auth);

router.get('/', ctrl.getAll);
router.get('/vapid-public-key', ctrl.getVapidKey);
router.post(
  '/subscribe',
  [
    body('subscription').isObject().withMessage('Push subscription object is required'),
    body('subscription.endpoint').isString().notEmpty().withMessage('Subscription endpoint is required'),
    body('subscription.keys').isObject().withMessage('Subscription keys are required'),
    body('subscription.keys.p256dh').isString().notEmpty(),
    body('subscription.keys.auth').isString().notEmpty(),
  ],
  validate,
  ctrl.subscribePush
);
router.delete('/subscribe', ctrl.unsubscribePush);

// Static paths MUST come before /:id to avoid param conflicts
router.patch('/read-all', ctrl.markAllRead);
router.delete('/clear-all', ctrl.clearAll);
router.patch('/:id/read', validateObjectId('id'), ctrl.markRead);
router.delete('/:id', validateObjectId('id'), ctrl.remove);

export default router;
