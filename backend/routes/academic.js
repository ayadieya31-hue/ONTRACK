import { Router } from 'express';
import { requirePlan, requireUser } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimit.js';
import {
  getAcademicSummary,
  updateAvailability,
  createTask,
  updateTask,
  completeTask,
  deleteTask,
  adaptSchedule,
  listAcademicCourses
} from '../controllers/academicController.js';

const router = Router();

router.get('/summary', requireUser, getAcademicSummary);
router.put('/availability', requireUser, updateAvailability);
router.post('/tasks', requireUser, createTask);
router.put('/tasks/:id', requireUser, updateTask);
router.post('/tasks/:id/complete', requireUser, completeTask);
router.delete('/tasks/:id', requireUser, deleteTask);
router.post('/schedule/adapt', requireUser, aiLimiter, requirePlan('premium', 'Adaptive AI Schedule'), adaptSchedule);
router.get('/courses', requireUser, listAcademicCourses);

export default router;
