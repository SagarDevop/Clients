import { Router } from 'express';
import { login, logout, getMe, changePassword } from '../../controllers/authController.js';
import { requireAuth } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { loginSchema, changePasswordSchema } from '../../validators/authValidators.js';

const router = Router();

router.post('/login', validateBody(loginSchema), login);
router.post('/logout', logout);
router.get('/me', requireAuth, getMe);
router.patch('/change-password', requireAuth, validateBody(changePasswordSchema), changePassword);

export default router;
