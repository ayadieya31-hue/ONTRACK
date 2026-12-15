import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import {
  getUsage,
  updatePreferences,
  listDeletedItems,
  restoreDeletedItem,
  purgeDeletedItem,
  deleteAccount,
  listMyTickets,
  createTicket
} from '../controllers/settingsController.js';

const router = Router();

router.get('/usage', requireUser, getUsage);
router.patch('/preferences', requireUser, updatePreferences);
router.get('/deleted', requireUser, listDeletedItems);
router.post('/deleted/:id/restore', requireUser, restoreDeletedItem);
router.delete('/deleted/:id', requireUser, purgeDeletedItem);
router.delete('/account', requireUser, deleteAccount);
router.get('/support', requireUser, listMyTickets);
router.post('/support', requireUser, createTicket);

export default router;
