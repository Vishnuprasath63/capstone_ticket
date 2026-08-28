import { Request, Response } from 'express';
import { AppError } from '../utils/error-handler';
import { sendSuccess, sendError } from '../utils/api-response';
import logger from '../utils/logger';

// ── Shared KC token endpoint helper ──────────────────────────────────────
function kcTokenUrl(): string {
  const kcUrl = process.env.KC_URL ?? '';
  const realm = process.env.KC_REALM ?? 'ticketflow';
  return `${kcUrl}/realms/${realm}/protocol/openid-connect/token`;
}

function kcClientParams(): Record<string, string> {
  return {
    client_id: process.env.KC_CLIENT_ID ?? '',
    client_secret: process.env.KC_CLIENT_SECRET ?? '',
  };
}

interface KcTokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  token_type?: string;
  error?: string;
  error_description?: string;
}

async function kcPost(url: string, params: Record<string, string>): Promise<{ ok: boolean; body: KcTokenResponse }> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params).toString(),
  });
  const body = await res.json() as KcTokenResponse;
  return { ok: res.ok, body };
}

// ── POST /api/auth/login ────────────────────────────────────────────────────
// Exchanges email/username + password for a Keycloak access + refresh token pair.
// Returns { mfa_required: true } if Keycloak requires an OTP second factor.
export async function login(req: Request, res: Response): Promise<void> {
  const { email, password, tenantId } = req.body as {
    email?: string;
    password?: string;
    tenantId?: string;
  };

  if (!email || !password) {
    sendError(res, 400, 'Email and password are required.', 'VALIDATION_ERROR');
    return;
  }

  let result: { ok: boolean; body: KcTokenResponse };
  try {
    result = await kcPost(kcTokenUrl(), {
      ...kcClientParams(),
      grant_type: 'password',
      username: email.trim().toLowerCase(),
      password,
      scope: 'openid profile email',
    });
  } catch {
    logger.warn('Keycloak token endpoint unreachable during login');
    throw new AppError('Authentication service unavailable. Please try again later.', 503, 'SERVICE_UNAVAILABLE');
  }

  if (!result.ok) {
    const desc = result.body.error_description ?? '';
    // Keycloak returns this when TOTP is configured and required
    if (desc.includes('Account is not fully set up') || result.body.error === 'mfa_required') {
      sendSuccess(res, { mfa_required: true }, 'MFA verification required');
      return;
    }
    if (desc.toLowerCase().includes('disabled') || desc.toLowerCase().includes('locked')) {
      sendError(res, 403, 'Your account has been disabled. Contact your administrator.', 'ACCOUNT_DISABLED');
      return;
    }
    sendError(res, 401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
    return;
  }

  logger.info('User logged in', { email: email.trim().toLowerCase(), tenantId });

  sendSuccess(res, {
    access_token: result.body.access_token,
    refresh_token: result.body.refresh_token,
    expires_in: result.body.expires_in,
    token_type: result.body.token_type,
  }, 'Login successful');
}

// ── POST /api/auth/mfa/verify ───────────────────────────────────────────────
// Second step after login when mfa_required=true.
// The `otp` field is passed as the `totp` parameter in a second ROPC call.
export async function mfaVerify(req: Request, res: Response): Promise<void> {
  const { email, password, otp } = req.body as {
    email?: string;
    password?: string;
    otp?: string;
  };

  if (!email || !password || !otp) {
    sendError(res, 400, 'Email, password and OTP are required.', 'VALIDATION_ERROR');
    return;
  }

  let result: { ok: boolean; body: KcTokenResponse };
  try {
    result = await kcPost(kcTokenUrl(), {
      ...kcClientParams(),
      grant_type: 'password',
      username: email.trim().toLowerCase(),
      password,
      totp: otp.trim(),
      scope: 'openid profile email',
    });
  } catch {
    throw new AppError('Authentication service unavailable.', 503, 'SERVICE_UNAVAILABLE');
  }

  if (!result.ok) {
    const desc = result.body.error_description ?? '';
    if (desc.toLowerCase().includes('invalid') || desc.toLowerCase().includes('expired')) {
      sendError(res, 401, 'Invalid or expired OTP code. Please try again.', 'INVALID_OTP');
      return;
    }
    sendError(res, 401, 'MFA verification failed.', 'MFA_FAILED');
    return;
  }

  sendSuccess(res, {
    access_token: result.body.access_token,
    refresh_token: result.body.refresh_token,
    expires_in: result.body.expires_in,
    token_type: result.body.token_type,
  }, 'MFA verified');
}

// ── POST /api/auth/mfa/resend ──────────────────────────────────────────────
// Keycloak TOTP is app-based (no server-side resend). This endpoint exists
// so the frontend can call it and show a "check your authenticator app" message.
export async function mfaResend(req: Request, res: Response): Promise<void> {
  const { email } = req.body as { email?: string };
  if (!email) {
    sendError(res, 400, 'Email is required.', 'VALIDATION_ERROR');
    return;
  }
  logger.info('MFA resend requested', { email });
  sendSuccess(res, null, 'Check your authenticator app for a new OTP code.');
}

// ── POST /api/auth/logout ───────────────────────────────────────────────────
// Revokes the refresh token in Keycloak, ending the session server-side.
// The client must also discard the access token.
export async function logout(req: Request, res: Response): Promise<void> {
  const { refresh_token } = req.body as { refresh_token?: string };

  if (!refresh_token) {
    sendSuccess(res, null, 'Logged out');
    return;
  }

  try {
    const kcUrl = process.env.KC_URL ?? '';
    const realm = process.env.KC_REALM ?? 'ticketflow';
    await fetch(`${kcUrl}/realms/${realm}/protocol/openid-connect/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        ...kcClientParams(),
        refresh_token,
      }).toString(),
    });
  } catch {
    // Non-fatal — the client will discard the token regardless
    logger.warn('Keycloak logout call failed — client token discarded anyway');
  }

  sendSuccess(res, null, 'Logged out successfully');
}
