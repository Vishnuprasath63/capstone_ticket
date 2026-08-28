import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import {
  listUsers,
  getUser,
  createUser,
  updateUser,
  forceLogout,
  createUserValidation,
  updateUserValidation,
} from '../controllers/users.controller';

const router = Router();

// All users routes require authentication
router.use(authenticate);

// GET /api/users — list users (requires users:READ)
router.get('/', requirePermission('users', 'READ'), listUsers);

// GET /api/users/:id — get single user (requires users:READ)
router.get('/:id', requirePermission('users', 'READ'), getUser);

// POST /api/users — create user (requires users:CREATE)
router.post('/', requirePermission('users', 'CREATE'), createUserValidation, createUser);

// PATCH /api/users/:id — update user (requires users:UPDATE)
router.patch('/:id', requirePermission('users', 'UPDATE'), updateUserValidation, updateUser);

// POST /api/users/:id/force-logout — force logout (requires users:UPDATE)
router.post('/:id/force-logout', requirePermission('users', 'UPDATE'), forceLogout);

export default router;
