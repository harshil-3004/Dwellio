import { Router } from 'express';
import auth from '../middleware/auth.js';
import * as ctrl from '../controllers/activity.controller.js';

const router = Router();
router.use(auth);

router.get('/', ctrl.getAll);

export default router;
