import { Router } from 'express';
import { requireAuth, requireClient } from '../../middleware/auth.js';
import {
  getClientDashboard,
  getClientSubscription,
  getClientDeliverables,
  getClientActivity,
  getClientProfile,
  createClientFeedback,
  listClientFeedback,
} from '../../controllers/clientController.js';

const router = Router();

router.use(requireAuth, requireClient);

router.get('/dashboard', getClientDashboard);
router.get('/subscription', getClientSubscription);
router.get('/deliverables', getClientDeliverables);
router.get('/activity', getClientActivity);
router.get('/profile', getClientProfile);
router.post('/feedback', createClientFeedback);
router.get('/feedback', listClientFeedback);

export default router;
