import logger from '../utils/logger';

// ── SKIP_KC dev bypass ─────────────────────────────────────────────────────
const SKIP_KC = process.env.SKIP_KC === 'true';

// ── Keycloak Admin REST API helper ─────────────────────────────────────────
// Uses plain fetch() against the Keycloak Admin REST API.
// No SDK dependency — avoids the ESM-only @keycloak/keycloak-admin-client issue.
//
// Keycloak Admin REST API docs:
//   https://www.keycloak.org/docs-api/latest/rest-api/index.html
//
// All calls use a client-credentials service account token that is fetched
// lazily and cached with a 5-minute expiry buffer.

interface KcToken {
  access_token: string;
  expires_at: number; // unix ms
}

let _cachedToken: KcToken | null = null;

// ── Get (or refresh) the admin service-account token ──────────────────────
async function getAdminToken(): Promise<string> {
  const now = Date.now();
  if (_cachedToken && _cachedToken.expires_at > now + 30_000) {
    return _cachedToken.access_token;
  }

  const kcUrl = process.env.KC_URL ?? '';
  const realm = process.env.KC_REALM ?? 'ticketflow';
  const clientId = process.env.KC_CLIENT_ID ?? '';
  const clientSecret = process.env.KC_CLIENT_SECRET ?? '';

  const res = await fetch(
    `${kcUrl}/realms/${realm}/protocol/openid-connect/token`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: clientId,
        client_secret: clientSecret,
      }).toString(),
    },
  );

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`KC admin token fetch failed (${res.status}): ${text}`);
  }

  const data = await res.json() as { access_token: string; expires_in: number };
  _cachedToken = {
    access_token: data.access_token,
    expires_at: now + data.expires_in * 1000,
  };
  return _cachedToken.access_token;
}

// ── Generic Admin REST call helper ─────────────────────────────────────────
async function kcAdminFetch(
  path: string,
  options: RequestInit = {},
): Promise<{ ok: boolean; status: number; data: unknown }> {
  const token = await getAdminToken();
  const kcUrl = process.env.KC_URL ?? '';
  const realm = process.env.KC_REALM ?? 'ticketflow';

  const res = await fetch(`${kcUrl}/admin/realms/${realm}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
  });

  let data: unknown = null;
  const text = await res.text();
  if (text) {
    try { data = JSON.parse(text); } catch { data = text; }
  }

  return { ok: res.ok, status: res.status, data };
}

// ── Public KC Admin operations ─────────────────────────────────────────────

/** Create a user in Keycloak. Returns the new user's ID (sub UUID). */
export async function kcCreateUser(opts: {
  username: string;
  email: string;
  firstName: string;
  lastName: string;
}): Promise<string> {
  if (SKIP_KC) { logger.warn('SKIP_KC: kcCreateUser skipped', { email: opts.email }); return ''; }
  const res = await kcAdminFetch('/users', {
    method: 'POST',
    body: JSON.stringify({
      username: opts.username,
      email: opts.email,
      firstName: opts.firstName,
      lastName: opts.lastName,
      enabled: true,
      emailVerified: false,
      requiredActions: ['UPDATE_PASSWORD', 'VERIFY_EMAIL'],
    }),
  });

  if (!res.ok) {
    throw new Error(`KC createUser failed (${res.status}): ${JSON.stringify(res.data)}`);
  }

  // Keycloak returns the new user URL in the Location header — we re-fetch by username
  const listRes = await kcAdminFetch(`/users?username=${encodeURIComponent(opts.username)}&exact=true`);
  const users = listRes.data as Array<{ id: string }>;
  if (!users?.length) throw new Error('KC createUser: could not retrieve created user ID');
  return users[0].id;
}

/** Enable or disable a Keycloak user. */
export async function kcSetUserEnabled(kcUserId: string, enabled: boolean): Promise<void> {
  if (SKIP_KC) { logger.warn('SKIP_KC: kcSetUserEnabled skipped', { kcUserId, enabled }); return; }
  const res = await kcAdminFetch(`/users/${kcUserId}`, {
    method: 'PUT',
    body: JSON.stringify({ enabled }),
  });
  if (!res.ok) {
    throw new Error(`KC setUserEnabled failed (${res.status}): ${JSON.stringify(res.data)}`);
  }
}

/** Logout all sessions for a Keycloak user. */
export async function kcLogoutUser(kcUserId: string): Promise<void> {
  if (SKIP_KC) { logger.warn('SKIP_KC: kcLogoutUser skipped', { kcUserId }); return; }
  const res = await kcAdminFetch(`/users/${kcUserId}/logout`, { method: 'POST' });
  if (!res.ok) {
    throw new Error(`KC logoutUser failed (${res.status}): ${JSON.stringify(res.data)}`);
  }
}

/** Reset a Keycloak user's password. */
export async function kcResetPassword(kcUserId: string, newPassword: string): Promise<void> {
  if (SKIP_KC) { logger.warn('SKIP_KC: kcResetPassword skipped', { kcUserId }); return; }
  const res = await kcAdminFetch(`/users/${kcUserId}/reset-password`, {
    method: 'PUT',
    body: JSON.stringify({ type: 'password', value: newPassword, temporary: false }),
  });
  if (!res.ok) {
    throw new Error(`KC resetPassword failed (${res.status}): ${JSON.stringify(res.data)}`);
  }
}

/** List active sessions for a Keycloak user. */
export async function kcGetUserSessions(kcUserId: string): Promise<unknown[]> {
  if (SKIP_KC) { logger.warn('SKIP_KC: kcGetUserSessions skipped', { kcUserId }); return []; }
  const res = await kcAdminFetch(`/users/${kcUserId}/sessions`);
  if (!res.ok) return [];
  return (res.data as unknown[]) ?? [];
}

/** Delete (revoke) a specific Keycloak session. */
export async function kcDeleteSession(sessionId: string): Promise<void> {
  if (SKIP_KC) { logger.warn('SKIP_KC: kcDeleteSession skipped', { sessionId }); return; }
  const kcUrl = process.env.KC_URL ?? '';
  const realm = process.env.KC_REALM ?? 'ticketflow';
  const token = await getAdminToken();
  // Session deletion is at /admin/realms/{realm}/sessions/{session}
  const res = await fetch(`${kcUrl}/admin/realms/${realm}/sessions/${sessionId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok && res.status !== 404) {
    throw new Error(`KC deleteSession failed (${res.status})`);
  }
}

// ── Startup health check ───────────────────────────────────────────────────
// Called once at server start. Non-fatal — server runs in degraded mode if KC is down.
export async function authenticateKcAdmin(): Promise<void> {
  if (SKIP_KC) {
    logger.warn('SKIP_KC=true — Keycloak disabled. Dev mode only, NOT for production.');
    return;
  }
  try {
    await getAdminToken();
    logger.info('Keycloak admin service account authenticated');
  } catch (err) {
    logger.warn('Keycloak admin auth failed — server running in degraded mode', {
      error: (err as Error).message,
    });
  }
}
