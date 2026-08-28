import { Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { Types } from 'mongoose';
import { UserModel, UserDocument } from '../models/user.model';
import { RoleModel } from '../models/role.model';
import { sendSuccess, sendCreated, sendError, sendPaginated } from '../utils/api-response';
import { AppError } from '../utils/error-handler';
import logger from '../utils/logger';
import { kcCreateUser, kcSetUserEnabled, kcLogoutUser } from '../config/keycloak';

// ── Validation rules (re-exported so routes can apply them) ───────────────

export const createUserValidation = [
  body('firstName').trim().notEmpty().withMessage('First name is required.'),
  body('lastName').trim().notEmpty().withMessage('Last name is required.'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required.'),
  body('roleIds').isArray({ min: 1 }).withMessage('At least one role is required.'),
  body('roleIds.*').isMongoId().withMessage('Invalid role ID.'),
];

export const updateUserValidation = [
  body('firstName').optional().trim().notEmpty().withMessage('First name cannot be empty.'),
  body('lastName').optional().trim().notEmpty().withMessage('Last name cannot be empty.'),
  body('phone').optional().trim(),
  body('status').optional().isIn(['ACTIVE', 'INACTIVE', 'LOCKED']).withMessage('Invalid status.'),
  body('roleIds').optional().isArray().withMessage('roleIds must be an array.'),
  body('roleIds.*').optional().isMongoId().withMessage('Invalid role ID.'),
  body('teamIds').optional().isArray(),
  body('teamIds.*').optional().isMongoId(),
];

// ── Helper: extract first validation error ────────────────────────────────
function extractValidationError(req: Request): string | null {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return errors.array()[0].msg as string;
  }
  return null;
}

// ── GET /api/users ─────────────────────────────────────────────────────────
export async function listUsers(req: Request, res: Response): Promise<void> {
  const tenantId = req.tenantId!;
  const page   = Math.max(1, parseInt(req.query['page']   as string) || 1);
  const limit  = Math.min(100, parseInt(req.query['limit'] as string) || 20);
  const search = (req.query['search'] as string | undefined)?.trim();
  const status = req.query['status'] as string | undefined;
  const skip   = (page - 1) * limit;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const filter: Record<string, any> = { tenantId, isDeleted: false };
  if (status) filter['status'] = status;
  if (search) {
    filter['$or'] = [
      { firstName: { $regex: search, $options: 'i' } },
      { lastName:  { $regex: search, $options: 'i' } },
      { email:     { $regex: search, $options: 'i' } },
    ];
  }

  const [users, total] = await Promise.all([
    UserModel.find(filter)
      .select('-passwordHash -mfa.secretEncrypted -mfa.recoveryCodes')
      .populate('roleIds', 'name code status')
      .populate('teamIds', 'name code status')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    UserModel.countDocuments(filter),
  ]);

  sendPaginated(res, users, total, page, limit);
}

// ── POST /api/users ────────────────────────────────────────────────────────
export async function createUser(req: Request, res: Response): Promise<void> {
  const validationErr = extractValidationError(req);
  if (validationErr) {
    sendError(res, 422, validationErr, 'VALIDATION_ERROR');
    return;
  }

  const tenantId = req.tenantId!;
  const { firstName, lastName, email, phone, roleIds, teamIds, timezone, locale } =
    req.body as {
      firstName: string;
      lastName: string;
      email: string;
      phone?: string;
      roleIds: string[];
      teamIds?: string[];
      timezone?: string;
      locale?: string;
    };

  // Check duplicate email within tenant
  const existing = await UserModel.findOne({
    tenantId,
    email: email.toLowerCase(),
    isDeleted: false,
  });
  if (existing) {
    sendError(res, 409, 'A user with this email already exists.', 'DUPLICATE_EMAIL');
    return;
  }

  // Validate roles exist in this tenant
  const roles = await RoleModel.find({
    _id: { $in: roleIds.map((id) => new Types.ObjectId(id)) },
    tenantId,
    status: 'ACTIVE',
    isDeleted: false,
  });
  if (roles.length !== roleIds.length) {
    sendError(res, 422, 'One or more role IDs are invalid or inactive.', 'INVALID_ROLE');
    return;
  }

  // Create user in Keycloak first (so we get the Keycloak sub UUID)
  let kcUserId: string | undefined;
  try {
    kcUserId = await kcCreateUser({
      username: email.toLowerCase(),
      email: email.toLowerCase(),
      firstName,
      lastName,
    });
  } catch (err) {
    logger.warn('Keycloak user creation failed — creating MongoDB record with INVITED status', {
      error: (err as Error).message,
    });
  }

  // Create MongoDB document
  const user = await UserModel.create({
    tenantId,
    firstName: firstName.trim(),
    lastName: lastName.trim(),
    email: email.toLowerCase(),
    phone,
    roleIds: roleIds.map((id) => new Types.ObjectId(id)),
    teamIds: (teamIds ?? []).map((id) => new Types.ObjectId(id)),
    timezone: timezone ?? 'Asia/Kolkata',
    locale: locale ?? 'en-IN',
    authenticationProvider: 'KEYCLOAK',
    externalIdentityId: kcUserId,
    status: kcUserId ? 'INVITED' : 'INVITED',
    createdBy: (req.user as unknown as UserDocument)?._id,
  });

  logger.info('User created', { userId: user._id, tenantId, email });

  const populated = await UserModel.findById(user._id)
    .select('-passwordHash -mfa.secretEncrypted -mfa.recoveryCodes')
    .populate('roleIds', 'name code status')
    .populate('teamIds', 'name code status')
    .lean();

  sendCreated(res, populated, 'User created successfully');
}

// ── GET /api/users/:id ─────────────────────────────────────────────────────
export async function getUser(req: Request, res: Response): Promise<void> {
  const tenantId = req.tenantId!;
  const { id } = req.params;

  if (!Types.ObjectId.isValid(id as string)) {
    throw new AppError('Invalid user ID.', 400, 'INVALID_ID');
  }

  const user = await UserModel.findOne({ _id: id as string, tenantId, isDeleted: false })
    .select('-passwordHash -mfa.secretEncrypted -mfa.recoveryCodes')
    .populate('roleIds', 'name code status')
    .populate('teamIds', 'name code status')
    .lean();

  if (!user) throw new AppError('User not found.', 404, 'NOT_FOUND');

  sendSuccess(res, user);
}

// ── PATCH /api/users/:id ───────────────────────────────────────────────────
export async function updateUser(req: Request, res: Response): Promise<void> {
  const validationErr = extractValidationError(req);
  if (validationErr) {
    sendError(res, 422, validationErr, 'VALIDATION_ERROR');
    return;
  }

  const tenantId = req.tenantId!;
  const { id } = req.params;

  if (!Types.ObjectId.isValid(id as string)) {
    throw new AppError('Invalid user ID.', 400, 'INVALID_ID');
  }

  const user = await UserModel.findOne({ _id: id as string, tenantId, isDeleted: false });
  if (!user) throw new AppError('User not found.', 404, 'NOT_FOUND');

  const { firstName, lastName, phone, status, roleIds, teamIds, timezone, locale } =
    req.body as Partial<{
      firstName: string;
      lastName: string;
      phone: string;
      status: 'ACTIVE' | 'INACTIVE' | 'LOCKED';
      roleIds: string[];
      teamIds: string[];
      timezone: string;
      locale: string;
    }>;

  if (firstName)  user.firstName  = firstName.trim();
  if (lastName)   user.lastName   = lastName.trim();
  if (phone !== undefined) user.phone = phone;
  if (status)     user.status     = status;
  if (timezone)   user.timezone   = timezone;
  if (locale)     user.locale     = locale;
  if (roleIds)    user.roleIds    = roleIds.map((r) => new Types.ObjectId(r));
  if (teamIds)    user.teamIds    = teamIds.map((t) => new Types.ObjectId(t));

  (user as unknown as Record<string, unknown>)['updatedBy'] = (req.user as unknown as UserDocument)?._id;
  await user.save();

  // Sync status to Keycloak if the user has a Keycloak ID
  if (status && user.externalIdentityId) {
    try {
      await kcSetUserEnabled(user.externalIdentityId, status === 'ACTIVE');
    } catch (err) {
      logger.warn('Failed to sync user status to Keycloak', { error: (err as Error).message });
    }
  }

  logger.info('User updated', { userId: id, tenantId });

  const populated = await UserModel.findById(id)
    .select('-passwordHash -mfa.secretEncrypted -mfa.recoveryCodes')
    .populate('roleIds', 'name code status')
    .populate('teamIds', 'name code status')
    .lean();

  sendSuccess(res, populated, 'User updated successfully');
}

// ── POST /api/users/:id/force-logout ──────────────────────────────────────
export async function forceLogout(req: Request, res: Response): Promise<void> {
  const tenantId = req.tenantId!;
  const { id } = req.params;

  if (!Types.ObjectId.isValid(id as string)) {
    throw new AppError('Invalid user ID.', 400, 'INVALID_ID');
  }

  const user = await UserModel.findOne({ _id: id as string, tenantId, isDeleted: false });
  if (!user) throw new AppError('User not found.', 404, 'NOT_FOUND');

  if (!user.externalIdentityId) {
    sendError(res, 422, 'User has no linked Keycloak identity — cannot force logout.', 'NO_KC_IDENTITY');
    return;
  }

  try {
    await kcLogoutUser(user.externalIdentityId);
    logger.info('Force-logged out user', { userId: id, kcId: user.externalIdentityId });
  } catch (err) {
    logger.warn('Keycloak force-logout failed', { error: (err as Error).message });
    throw new AppError('Failed to revoke Keycloak sessions. Please try again.', 502, 'KC_ERROR');
  }

  sendSuccess(res, null, 'All sessions for this user have been revoked.');
}
