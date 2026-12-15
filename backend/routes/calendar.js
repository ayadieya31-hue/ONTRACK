import { Router } from 'express';
import { requirePlan, requireUser } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimit.js';
import {
  getGoogleStatus,
  connectGoogleCalendar,
  handleGoogleCallback,
  disconnectGoogle,
  previewSyllabus,
  importSyllabus,
  listEvents,
  createEvent,
  updateEvent,
  deleteEvent,
  toggleGoogleSync,
  syncAllEvents,
  exportIcs
} from '../controllers/calendarController.js';

const router = Router();

router.get('/google/status', requireUser, getGoogleStatus);
router.get('/google/connect', requireUser, connectGoogleCalendar);
router.get('/google/callback', handleGoogleCallback);
router.post('/google/disconnect', requireUser, disconnectGoogle);
router.post(
  '/syllabus/preview',
  requireUser,
  aiLimiter,
  requirePlan('premium', 'Syllabus Exam Extractor'),
  previewSyllabus
);
router.post('/syllabus', requireUser, aiLimiter, requirePlan('premium', 'Syllabus Exam Extractor'), importSyllabus);
router.get('/events', requireUser, listEvents);
router.post('/events', requireUser, createEvent);
router.put('/events/:id', requireUser, updateEvent);
router.delete('/events/:id', requireUser, deleteEvent);
router.post('/toggle-google-sync', requireUser, toggleGoogleSync);
router.post('/sync-all', requireUser, syncAllEvents);
router.get('/export.ics', requireUser, exportIcs);

export default router;
