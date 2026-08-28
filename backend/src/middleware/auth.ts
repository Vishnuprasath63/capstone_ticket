import { Request, Response, NextFunction } from 'express';
import jwt, { JwtPayload } from 'jsonwebtoken';
import jwksClient, { JwksClient } from 'jwks-rsa';
import { UserModel } from '../models/user.model';
import logger from '../utils/logger';
import { AppError } from '../utils/error-handler';

// ── Dev bypass — set SKIP_KC=true in .env to skip JWT validation ──────────
// NEVER use in production. Loads the user from MongoDB by X-Dev-Email header.
const SKIP_KC = process.env.SKIP_KC === 'true';

// ── JWKS client — fetches Keycloak public keys ────────────────────────────
let _jwksClient: JwksClient | null = null;

function getJwksClient(): JwksClient {
  if (!_jwksClient) {
    _jwksClient = jwksClient({
      jwksUri: `${process.env.KC_URL}/realms/${process.env.KC_REALM}/protocol/openid-connect/certs`,
      cache: true,
      rateLimit: true,
      jwksRequestsPerMinute: 10,
    });
  }
  return _jwksClient;
}

function getSigningKey(header: jwt.JwtHeader): Promise<string> {
  return new Promise((resolve, reject) => {
    getJwksClient().getSigningKey(header.kid, (err, key) => {
      if (err || !key) return reject(err ?? new Error('No signing key found'));
      resolve(key.getPublicKey());
    });
  });
}

// ── authenticate middleware ───────────────────────────────────────────────
// 1. Extracts Bearer token from Authorization header
// 2. Validates it against Keycloak's public JWKS
// 3. Looks up the MongoDB User via externalIdentityId (Keycloak sub)
// 4. Attaches full user + populated roles to req.user
// 5. Throws 401 on any failure — NEVER reveals internal details to client

export async function authenticate(req: Request, res: Response, next: NextFunction): Promise<void> {
  // ── SKIP_KC dev bypass ──────────────────────────────────────────────────
  if (SKIP_KC) {
    const devEmail = req.headers['x-dev-email'] as string | undefined;
    if (!devEmail) {
      return next(new AppError('SKIP_KC mode: add X-Dev-Email header with a seeded user email.', 401, 'UNAUTHORIZED'));
    }
    const user = await UserModel.findOne({ email: devEmail.toLowerCase(), isDeleted: false })
      .populate({ path: 'roleIds', select: 'name code permissions isSystemRole status', match: { status: 'ACTIVE', isDeleted: false } });
    if (!user) return next(new AppError(`SKIP_KC mode: no user found for email "${devEmail}".`, 401, 'UNAUTHORIZED'));
    req.user      = user as unknown as Express.Request['user'];
    req.tenantId  = user.tenantId;
    req.kcPayload = { sub: user.externalIdentityId ?? user._id.toString(), iss: 'skip-kc-dev' };
    logger.warn('SKIP_KC dev bypass active — NOT for production', { email: devEmail });
    return next();
  }

  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Authentication token is required.', 401, 'UNAUTHORIZED');
    }

    const token = authHeader.slice(7);

    // Decode header to get kid for JWKS lookup
    const decoded = jwt.decode(token, { complete: true });
    if (!decoded?.header?.kid) {
      throw new AppError('Invalid token format.', 401, 'UNAUTHORIZED');
    }

    // Verify signature and standard claims
    const signingKey = await getSigningKey(decoded.header);
    const payload = jwt.verify(token, signingKey, {
      algorithms: ['RS256'],
      issuer: `${process.env.KC_URL}/realms/${process.env.KC_REALM}`,
    }) as JwtPayload & { sub: string };

    // Load the MongoDB user — lookup by Keycloak sub
    const user = await UserModel.findOne({
      externalIdentityId: payload.sub,
      isDeleted: false,
    }).populate({
      path: 'roleIds',
      select: 'name code permissions isSystemRole status',
      match: { status: 'ACTIVE', isDeleted: false },
    });

    if (!user) {
      throw new AppError('User account not found.', 401, 'UNAUTHORIZED');
    }

    if (user.status === 'INACTIVE' || user.status === 'LOCKED') {
      throw new AppError(
        'Your account is disabled. Contact your administrator.',
        403,
        'ACCOUNT_DISABLED',
      );
    }

    // Attach to request — never expose passwordHash or secretEncrypted
    req.user = user as unknown as Express.Request['user'];
    req.tenantId = user.tenantId;
    req.kcPayload = payload;

    next();
  } catch (err) {
    const error = err as AppError;
    if (error.isOperational) return next(error);
    // JWT library errors — turn into generic 401, do not expose reason
    logger.warn('Auth middleware JWT error', { error: (err as Error).message });
    next(new AppError('Invalid or expired authentication token.', 401, 'UNAUTHORIZED'));
  }
}
