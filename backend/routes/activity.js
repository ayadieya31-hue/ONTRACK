import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import {
  getUserStats,
  listStudyActivity,
  logStudyActivity,
  saveArcadeScore
} from '../controllers/activityController.js';

// Mounted at /api: study statistics, study activity log and arcade scores
const router = Router();

router.get('/user/stats', requireUser, getUserStats);
router.get('/study-activity', requireUser, listStudyActivity);
router.post('/study-activity', requireUser, logStudyActivity);
router.post('/arcade/score', requireUser, saveArcadeScore);

export default router;
