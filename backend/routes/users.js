import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import { getCurrentUser, updateCurrentUser } from '../controllers/authController.js';
import { cancelSubscription } from '../controllers/billingController.js';

// Mounted at /api/users: the signed-in user's profile and subscription.
// Plans are bought through the checkout at /api/billing; there is no free self-upgrade.
const router = Router();

router.use(requireUser);

router.get('/me', getCurrentUser);
router.patch('/me', updateCurrentUser);
router.delete('/me/subscription', cancelSubscription);

export default router;
