import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimit.js';
import {
  listStudySets,
  getSharedStudySet,
  getStudySet,
  createStudySet,
  updateStudySet,
  generateQuiz,
  deleteStudySet,
  generateStudySet,
  enhanceLiveLecture,
  convertLiveLecture
} from '../controllers/studySetsController.js';

const router = Router();

router.get('/', requireUser, listStudySets);
router.get('/shared/:token', getSharedStudySet);
router.get('/:id', requireUser, getStudySet);
router.post('/', requireUser, createStudySet);
router.patch('/:id', requireUser, updateStudySet);
router.post('/:id/generate-quiz', requireUser, aiLimiter, generateQuiz);
router.delete('/:id', requireUser, deleteStudySet);
router.post('/generate', requireUser, aiLimiter, generateStudySet);
router.post('/:id/live-lectures/enhance', requireUser, aiLimiter, enhanceLiveLecture);
router.post('/:id/live-lectures/turn-into', requireUser, aiLimiter, convertLiveLecture);

export default router;
