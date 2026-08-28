import { JwtPayload } from 'jsonwebtoken';
import { Document } from 'mongoose';

declare global {
  namespace Express {
    interface Request {
      /** Populated MongoDB User document (with roleIds populated) */
      user?: Document & Record<string, unknown>;
      /** Shortcut to user.tenantId */
      tenantId?: import('mongoose').Types.ObjectId;
      /** Raw decoded Keycloak JWT payload */
      kcPayload?: JwtPayload & {
        sub: string;
        preferred_username?: string;
        email?: string;
        realm_access?: { roles: string[] };
      };
    }
  }
}

export {};
