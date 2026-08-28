import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import {
  listRoles,
  getRole,
  createRole,
  updateRole,
  setRoleStatus,
  createRoleValidation,
  updateRoleValidation,
} from '../controllers/roles.controller';

const router = Router();

// All roles routes require authentication
router.use(authenticate);

// GET /api/roles — list all roles for this tenant (requires roles:READ)
router.get('/', requirePermission('roles', 'READ'), listRoles);

// GET /api/roles/:id — get single role (requires roles:READ)
router.get('/:id', requirePermission('roles', 'READ'), getRole);

// POST /api/roles — create role (requires roles:CREATE)
router.post('/', requirePermission('roles', 'CREATE'), createRoleValidation, createRole);

// PATCH /api/roles/:id — update role name/description/permissions (requires roles:UPDATE)
router.patch('/:id', requirePermission('roles', 'UPDATE'), updateRoleValidation, updateRole);

// PATCH /api/roles/:id/status — activate or deactivate role (requires roles:UPDATE)
router.patch('/:id/status', requirePermission('roles', 'UPDATE'), setRoleStatus);

export default router;
