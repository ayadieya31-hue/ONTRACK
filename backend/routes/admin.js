import { Router } from 'express';
import { requireAdmin, requireUser } from '../middleware/auth.js';
import {
  getOverview,
  getSystemStatus,
  listSupportTickets,
  listUsers,
  updateUserAccount
} from '../controllers/adminController.js';

const router = Router();

router.use(requireUser, requireAdmin);

router.get('/overview', getOverview);
router.get('/system', getSystemStatus);
router.get('/support', listSupportTickets);
router.get('/users', listUsers);
router.patch('/users/:id', updateUserAccount);

export default router;
