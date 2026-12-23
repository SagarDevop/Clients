import { Router } from 'express';
import { requireAuth, requireAdmin } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import {
  createClientSchema,
  updateClientSchema,
  updateClientStatusSchema,
  resetClientPasswordSchema,
} from '../../validators/clientValidators.js';
import { createPackageSchema, updatePackageSchema } from '../../validators/packageValidators.js';
import {
  createSubscriptionSchema,
  updateSubscriptionSchema,
  updatePaymentSchema,
} from '../../validators/subscriptionValidators.js';
import {
  createDeliverableSchema,
  updateDeliverableSchema,
  publishDeliverableSchema,
  quickDeliverSchema,
} from '../../validators/deliverableValidators.js';
import {
  submitStoriesSchema,
  approveStoriesSchema,
  correctStoriesSchema,
  storySlotActionSchema,
} from '../../validators/storyValidators.js';

import { getAdminDashboard } from '../../controllers/adminDashboardController.js';
import {
  createClient,
  listClients,
  getClientById,
  updateClient,
  updateClientStatus,
  resetClientPassword,
  deleteClient,
} from '../../controllers/adminClientController.js';
import {
  createPackage,
  listPackages,
  updatePackage,
  deactivatePackage,
} from '../../controllers/adminPackageController.js';
import {
  createSubscription,
  listSubscriptions,
  getSubscriptionById,
  updateSubscription,
  reconcileSubscriptions,
  updateSubscriptionPayment,
} from '../../controllers/adminSubscriptionController.js';
import {
  createDeliverable,
  listDeliverables,
  updateDeliverable,
  publishDeliverable,
  approveDeliverable,
  revertDeliverableApproval,
  deleteDeliverable,
  quickDeliver,
} from '../../controllers/adminDeliverableController.js';
import {
  submitStoryCount,
  approveStoryCount,
  correctStoryCount,
  updateStorySlot,
} from '../../controllers/adminStoryController.js';
import { listActivityLogs } from '../../controllers/adminActivityController.js';
import { listFeedback, markFeedbackReviewed } from '../../controllers/adminFeedbackController.js';
import { getDailyPlanner, chatDailyPlanner } from '../../controllers/adminPlannerController.js';

const router = Router();

router.use(requireAuth, requireAdmin);

// Dashboard
router.get('/dashboard', getAdminDashboard);

// Clients
router.post('/clients', validateBody(createClientSchema), createClient);
router.get('/clients', listClients);
router.get('/clients/:id', getClientById);
router.patch('/clients/:id', validateBody(updateClientSchema), updateClient);
router.patch('/clients/:id/status', validateBody(updateClientStatusSchema), updateClientStatus);
router.post('/clients/:id/reset-password', validateBody(resetClientPasswordSchema), resetClientPassword);
router.delete('/clients/:id', deleteClient);

// Packages
router.post('/packages', validateBody(createPackageSchema), createPackage);
router.get('/packages', listPackages);
router.patch('/packages/:id', validateBody(updatePackageSchema), updatePackage);
router.delete('/packages/:id', deactivatePackage);

// Monthly Subscriptions
router.post('/subscriptions', validateBody(createSubscriptionSchema), createSubscription);
router.post('/subscriptions/reconcile', reconcileSubscriptions);
router.get('/subscriptions', listSubscriptions);
router.get('/subscriptions/:id', getSubscriptionById);
router.patch('/subscriptions/:id', validateBody(updateSubscriptionSchema), updateSubscription);
router.patch('/subscriptions/:id/payment', validateBody(updatePaymentSchema), updateSubscriptionPayment);

// Stories (attached to subscription)
router.patch('/subscriptions/:id/stories/slot', validateBody(storySlotActionSchema), updateStorySlot);
router.patch('/subscriptions/:id/stories/submit', validateBody(submitStoriesSchema), submitStoryCount);
router.patch('/subscriptions/:id/stories/approve', validateBody(approveStoriesSchema), approveStoryCount);
router.patch('/subscriptions/:id/stories/correct', validateBody(correctStoriesSchema), correctStoryCount);

// Deliverables
router.post('/deliverables', validateBody(createDeliverableSchema), createDeliverable);
router.post('/deliverables/quick-deliver', validateBody(quickDeliverSchema), quickDeliver);
router.get('/deliverables', listDeliverables);
router.patch('/deliverables/:id', validateBody(updateDeliverableSchema), updateDeliverable);
router.patch('/deliverables/:id/publish', validateBody(publishDeliverableSchema), publishDeliverable);
router.patch('/deliverables/:id/approve', approveDeliverable);
router.patch('/deliverables/:id/revert-approval', revertDeliverableApproval);
router.delete('/deliverables/:id', deleteDeliverable);

// Activity Logs
router.get('/activity-logs', listActivityLogs);

// Client Feedback
router.get('/feedback', listFeedback);
router.patch('/feedback/:id/review', markFeedbackReviewed);

// Daily Planner & AI Assistant
router.get('/daily-planner', getDailyPlanner);
router.post('/daily-planner/chat', chatDailyPlanner);

export default router;
