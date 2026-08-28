import { Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { Types } from 'mongoose';
import { UserModel, UserDocument } from '../models/user.model';
import { sendSuccess, sendError } from '../utils/api-response';
import { AppError } from '../utils/error-handler';
import logger from '../utils/logger';
import { kcResetPassword, kcGetUserSessions, kcDeleteSession } from '../config/keycloak';

// ── Validation rules ───────────────────────────────────────────────────────

export const updateProfileValidation = [
  body('firstName').optional().trim().notEmpty().withMessage('First name cannot be empty.'),
  body('lastName').optional().trim().notEmpty().withMessage('Last name cannot be empty.'),
  body('phone').optional().trim(),
  body('timezone').optional().trim(),
  body('locale').optional().trim(),
];

export const changePasswordValidation = [
  body('currentPassword').notEmpty().withMessage('Current password is required.'),
  body('newPassword')
    .isLength({ min: 8 })
    .withMessage('New password must be at least 8 characters.')
    .matches(/[A-Z]/).withMessage('Must contain an uppercase letter.')
    .matches(/[0-9]/).withMessage('Must contain a number.')
    .matches(/[^A-Za-z0-9]/).withMessage('Must contain a special character.'),
];

function extractValidationError(req: Request): string | null {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return errors.array()[0].msg as string;
  return null;
}

// ── GET /api/me ────────────────────────────────────────────────────────────
export async function getMe(req: Request, res: Response): Promise<void> {
  // In SKIP_KC mode req.user is the full Mongoose doc — return it directly
  // after re-populating roles so the shape is always consistent.
  const reqUser = req.user as unknown as UserDocument;
  if (!reqUser?._id) throw new AppError('User not found.', 404, 'NOT_FOUND');

  const me = await UserModel.findById(reqUser._id)
    .select('-passwordHash -mfa.secretEncrypted -mfa.recoveryCodes')
    .populate('roleIds', 'name code permissions status')
    .populate('teamIds', 'name code status')
    .lean();

  if (!me) throw new AppError('User not found.', 404, 'NOT_FOUND');

  sendSuccess(res, me);
}

// ── PATCH /api/me ──────────────────────────────────────────────────────────
export async function updateMe(req: Request, res: Response): Promise<void> {
  const validationErr = extractValidationError(req);
  if (validationErr) { sendError(res, 422, validationErr, 'VALIDATION_ERROR'); return; }

  const me = req.user as unknown as UserDocument;

  const { firstName, lastName, phone, timezone, locale } = req.body as Partial<{
    firstName: string;
    lastName: string;
    phone: string;
    timezone: string;
    locale: string;
  }>;

  const user = await UserModel.findById(me._id);
  if (!user) throw new AppError('User not found.', 404, 'NOT_FOUND');

  if (firstName) user.firstName = firstName.trim();
  if (lastName)  user.lastName  = lastName.trim();
  if (phone !== undefined)   user.phone     = phone;
  if (timezone)  user.timezone  = timezone;
  if (locale)    user.locale    = locale;

  (user as unknown as Record<string, unknown>)['updatedBy'] = me._id;
  await user.save();

  logger.info('Profile updated', { userId: me._id });

  const updated = await UserModel.findById(me._id)
    .select('-passwordHash -mfa.secretEncrypted -mfa.recoveryCodes')
    .populate('roleIds', 'name code permissions status')
    .populate('teamIds', 'name code status')
    .lean();

  sendSuccess(res, updated, 'Profile updated successfully');
}

// ── POST /api/me/change-password ──────────────────────────────────────────
export async function changePassword(req: Request, res: Response): Promise<void> {
  const validationErr = extractValidationError(req);
  if (validationErr) { sendError(res, 422, validationErr, 'VALIDATION_ERROR'); return; }

  const me = req.user as unknown as UserDocument;
  const { currentPassword, newPassword } = req.body as {
    currentPassword: string;
    newPassword: string;
  };

  if (!me.externalIdentityId) {
    sendError(res, 422, 'Password change is not supported for this account type.', 'NOT_SUPPORTED');
    return;
  }

  // Verify the current password is correct via Keycloak ROPC before changing it
  const kcUrl = process.env.KC_URL ?? '';
  const realm = process.env.KC_REALM ?? 'ticketflow';
  const tokenUrl = `${kcUrl}/realms/${realm}/protocol/openid-connect/token`;

  let verifyOk: boolean;
  try {
    const verifyRes = await fetch(tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'password',
        client_id: process.env.KC_CLIENT_ID ?? '',
        client_secret: process.env.KC_CLIENT_SECRET ?? '',
        username: me.email,
        password: currentPassword,
      }).toString(),
    });
    verifyOk = verifyRes.ok;
  } catch {
    throw new AppError('Authentication service unavailable.', 503, 'SERVICE_UNAVAILABLE');
  }

  if (!verifyOk) {
    sendError(res, 401, 'Current password is incorrect.', 'WRONG_CURRENT_PASSWORD');
    return;
  }

  // Set the new password in Keycloak
  try {
    await kcResetPassword(me.externalIdentityId, newPassword);
  } catch (err) {
    logger.warn('Keycloak password reset failed', { error: (err as Error).message });
    throw new AppError('Failed to update password. Please try again.', 502, 'KC_ERROR');
  }

  logger.info('Password changed', { userId: me._id });
  sendSuccess(res, null, 'Password changed successfully');
}

// ── GET /api/me/sessions ──────────────────────────────────────────────────
export async function getMeSessions(req: Request, res: Response): Promise<void> {
  const me = req.user as unknown as UserDocument;

  if (!me.externalIdentityId) {
    sendSuccess(res, []);
    return;
  }

  try {
    const sessions = await kcGetUserSessions(me.externalIdentityId);
    sendSuccess(res, sessions);
  } catch (err) {
    logger.warn('Failed to fetch Keycloak sessions', { error: (err as Error).message });
    sendSuccess(res, []);
  }
}

// ── DELETE /api/me/sessions/:sessionId ────────────────────────────────────
export async function revokeMeSession(req: Request, res: Response): Promise<void> {
  const me = req.user as unknown as UserDocument;
  const { sessionId } = req.params;

  if (!me.externalIdentityId) {
    sendError(res, 422, 'No Keycloak identity linked to this account.', 'NO_KC_IDENTITY');
    return;
  }

  try {
    await kcDeleteSession(sessionId as string);
    sendSuccess(res, null, 'Session revoked successfully');
  } catch (err) {
    logger.warn('Failed to revoke Keycloak session', { error: (err as Error).message });
    throw new AppError('Failed to revoke session. Please try again.', 502, 'KC_ERROR');
  }
}
