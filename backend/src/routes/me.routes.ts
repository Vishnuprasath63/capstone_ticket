import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import {
  getMe,
  updateMe,
  changePassword,
  getMeSessions,
  revokeMeSession,
  updateProfileValidation,
  changePasswordValidation,
} from '../controllers/me.controller';

const router = Router();

// All /me routes require authentication
router.use(authenticate);

// GET /api/me — get own profile
router.get('/', getMe);

// PATCH /api/me — update own profile fields
router.patch('/', updateProfileValidation, updateMe);

// POST /api/me/change-password
router.post('/change-password', changePasswordValidation, changePassword);

// GET /api/me/sessions — list active Keycloak sessions
router.get('/sessions', getMeSessions);

// DELETE /api/me/sessions/:sessionId — revoke a specific session
router.delete('/sessions/:sessionId', revokeMeSession);

export default router;
