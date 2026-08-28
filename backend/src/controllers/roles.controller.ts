import { Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { Types } from 'mongoose';
import { RoleModel } from '../models/role.model';
import { sendSuccess, sendCreated, sendError } from '../utils/api-response';
import { AppError } from '../utils/error-handler';
import logger from '../utils/logger';
import { UserDocument } from '../models/user.model';

// ── Validation rules ───────────────────────────────────────────────────────

export const createRoleValidation = [
  body('name').trim().notEmpty().withMessage('Role name is required.'),
  body('code')
    .trim()
    .notEmpty()
    .matches(/^[A-Z0-9_]+$/)
    .withMessage('Code must be uppercase letters, numbers or underscores.'),
  body('permissions').optional().isArray(),
];

export const updateRoleValidation = [
  body('name').optional().trim().notEmpty().withMessage('Role name cannot be empty.'),
  body('description').optional().trim(),
  body('permissions').optional().isArray(),
];

function extractValidationError(req: Request): string | null {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return errors.array()[0].msg as string;
  return null;
}

// ── GET /api/roles ─────────────────────────────────────────────────────────
export async function listRoles(req: Request, res: Response): Promise<void> {
  const tenantId = req.tenantId!;

  const roles = await RoleModel.find({ tenantId, isDeleted: false })
    .select('-__v')
    .sort({ isSystemRole: -1, name: 1 })
    .lean();

  sendSuccess(res, roles);
}

// ── GET /api/roles/:id ─────────────────────────────────────────────────────
export async function getRole(req: Request, res: Response): Promise<void> {
  const tenantId = req.tenantId!;
  const { id } = req.params;

  if (!Types.ObjectId.isValid(id as string)) throw new AppError('Invalid role ID.', 400, 'INVALID_ID');

  const role = await RoleModel.findOne({ _id: id as string, tenantId, isDeleted: false }).lean();
  if (!role) throw new AppError('Role not found.', 404, 'NOT_FOUND');

  sendSuccess(res, role);
}

// ── POST /api/roles ────────────────────────────────────────────────────────
export async function createRole(req: Request, res: Response): Promise<void> {
  const validationErr = extractValidationError(req);
  if (validationErr) { sendError(res, 422, validationErr, 'VALIDATION_ERROR'); return; }

  const tenantId = req.tenantId!;
  const { name, code, description, permissions } = req.body as {
    name: string;
    code: string;
    description?: string;
    permissions?: unknown[];
  };

  const codeUpper = code.trim().toUpperCase();

  // Uniqueness check within tenant
  const existing = await RoleModel.findOne({ tenantId, code: codeUpper, isDeleted: false });
  if (existing) {
    sendError(res, 409, `A role with code "${codeUpper}" already exists.`, 'DUPLICATE_CODE');
    return;
  }

  const role = await RoleModel.create({
    tenantId,
    name: name.trim(),
    code: codeUpper,
    description: description?.trim(),
    permissions: permissions ?? [],
    isSystemRole: false,
    status: 'ACTIVE',
    createdBy: (req.user as unknown as UserDocument)?._id,
  });

  logger.info('Role created', { roleId: role._id, code: role.code, tenantId });
  sendCreated(res, role, 'Role created successfully');
}

// ── PATCH /api/roles/:id ───────────────────────────────────────────────────
export async function updateRole(req: Request, res: Response): Promise<void> {
  const validationErr = extractValidationError(req);
  if (validationErr) { sendError(res, 422, validationErr, 'VALIDATION_ERROR'); return; }

  const tenantId = req.tenantId!;
  const { id } = req.params;

  if (!Types.ObjectId.isValid(id as string)) throw new AppError('Invalid role ID.', 400, 'INVALID_ID');

  const role = await RoleModel.findOne({ _id: id as string, tenantId, isDeleted: false });
  if (!role) throw new AppError('Role not found.', 404, 'NOT_FOUND');

  const { name, description, permissions } = req.body as Partial<{
    name: string;
    description: string;
    permissions: unknown[];
  }>;

  if (name)        role.name        = name.trim();
  if (description !== undefined) role.description = description.trim();
  if (permissions) role.permissions = permissions as typeof role.permissions;

  (role as unknown as Record<string, unknown>)['updatedBy'] = (req.user as unknown as UserDocument)?._id;
  await role.save();

  logger.info('Role updated', { roleId: id, tenantId });
  sendSuccess(res, role, 'Role updated successfully');
}

// ── PATCH /api/roles/:id/status ────────────────────────────────────────────
export async function setRoleStatus(req: Request, res: Response): Promise<void> {
  const tenantId = req.tenantId!;
  const { id } = req.params;
  const { status } = req.body as { status?: string };

  if (!Types.ObjectId.isValid(id as string)) throw new AppError('Invalid role ID.', 400, 'INVALID_ID');
  if (!['ACTIVE', 'INACTIVE'].includes(status ?? '')) {
    sendError(res, 422, 'Status must be ACTIVE or INACTIVE.', 'VALIDATION_ERROR');
    return;
  }

  const role = await RoleModel.findOne({ _id: id as string, tenantId, isDeleted: false });
  if (!role) throw new AppError('Role not found.', 404, 'NOT_FOUND');

  if (role.isSystemRole) {
    sendError(res, 403, 'System roles cannot be deactivated.', 'SYSTEM_ROLE_PROTECTED');
    return;
  }

  role.status = status as 'ACTIVE' | 'INACTIVE';
  (role as unknown as Record<string, unknown>)['updatedBy'] = (req.user as unknown as UserDocument)?._id;
  await role.save();

  logger.info('Role status updated', { roleId: id, status, tenantId });
  sendSuccess(res, role, `Role ${status === 'ACTIVE' ? 'activated' : 'deactivated'} successfully`);
}
