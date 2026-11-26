import { Router } from 'express';
import auth from '../middleware/auth.js';
import * as ctrl from '../controllers/notification.controller.js';

const router = Router();
router.use(auth);

router.get('/', ctrl.getAll);
// Static paths MUST come before /:id to avoid param conflicts
router.patch('/read-all', ctrl.markAllRead);
router.delete('/clear-all', ctrl.clearAll);
router.patch('/:id/read', ctrl.markRead);
router.delete('/:id', ctrl.remove);

export default router;
