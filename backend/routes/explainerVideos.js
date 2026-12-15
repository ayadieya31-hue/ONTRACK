import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimit.js';
import { getVideoStatus, generateExplainerVideo } from '../controllers/explainerVideosController.js';

const router = Router();

router.get('/status', requireUser, getVideoStatus);
router.post('/generate', requireUser, aiLimiter, generateExplainerVideo);

export default router;
