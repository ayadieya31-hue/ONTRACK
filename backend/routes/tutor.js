import { Router } from 'express';
import { requirePlan, requireUser } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimit.js';
import { createStudyPlan, chatWithTutor } from '../controllers/tutorController.js';

const router = Router();

router.post('/plan', requireUser, aiLimiter, requirePlan('premium', 'Guided Study Plan'), createStudyPlan);
router.post('/chat', requireUser, aiLimiter, chatWithTutor);

export default router;
