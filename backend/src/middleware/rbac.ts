import { Request, Response, NextFunction } from 'express';
import { Types } from 'mongoose';
import { AppError } from '../utils/error-handler';

// ── RBAC middleware factory ────────────────────────────────────────────────
// Usage:  router.get("/users", authenticate, requirePermission("users","READ"), handler)
//
// Checks that req.user has at least one role with:
//   role.permissions[].module === module
//   role.permissions[].actions includes action
//
// req.user must already be populated (call authenticate first).

type PopulatedRole = {
  status: string;
  code: string;
  permissions?: Array<{ module: string; actions: string[] }>;
};

export function requirePermission(module: string, action: string) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
    }

    const roles = (req.user as unknown as { roleIds: PopulatedRole[] }).roleIds ?? [];

    const granted = roles.some((role) => {
      if (role.status !== 'ACTIVE') return false;
      return role.permissions?.some(
        (perm) =>
          perm.module === module &&
          Array.isArray(perm.actions) &&
          perm.actions.includes(action),
      );
    });

    if (!granted) {
      return next(
        new AppError(
          `You do not have permission to perform this action (${module}:${action}).`,
          403,
          'FORBIDDEN',
        ),
      );
    }

    next();
  };
}

// ── requireAnyRole ────────────────────────────────────────────────────────
// Checks that req.user has at least one of the given role codes.
// Usage:  requireAnyRole("ADMIN", "SECURITY_ADMIN")
export function requireAnyRole(...roleCodes: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
    }

    const roles = (req.user as unknown as { roleIds: PopulatedRole[] }).roleIds ?? [];
    const userCodes = roles.map((r) => r.code);
    const hasRole = roleCodes.some((code) => userCodes.includes(code));

    if (!hasRole) {
      return next(
        new AppError('You do not have the required role for this action.', 403, 'FORBIDDEN'),
      );
    }

    next();
  };
}

// ── assertSameTenant ──────────────────────────────────────────────────────
// Ensures that the resource being accessed belongs to the same tenant as
// the requesting user. Pass the tenantId from the target document.
export function assertSameTenant(resourceTenantId: Types.ObjectId | string, req: Request): boolean {
  if (!resourceTenantId || !req.tenantId) return false;
  return resourceTenantId.toString() === req.tenantId.toString();
}
