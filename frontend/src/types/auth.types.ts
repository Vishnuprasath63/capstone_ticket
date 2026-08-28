// src/types/auth.types.ts
// Shared auth/RBAC types - field names match the real backend Mongoose schemas.
// Teams must NOT rename fields here; align your API responses to these shapes.

export type UserStatus = "ACTIVE" | "INACTIVE" | "LOCKED" | "INVITED";

export type PermissionAction =
  | "CREATE"
  | "READ"
  | "UPDATE"
  | "DELETE"
  | "EXPORT"
  | "APPROVE";

export type DataScope = "OWN" | "TEAM" | "DEPARTMENT" | "ALL";

export interface Permission {
  module: string;
  actions: PermissionAction[];
  dataScope: DataScope;
}

export interface Role {
  /** Human-readable name, e.g. "Support Agent" */
  name: string;
  /** Stable machine code, e.g. "SUPPORT_AGENT" */
  code: string;
  permissions: Permission[];
}

export interface User {
  firstName: string;
  lastName: string;
  email: string;
  /** References to Role._id strings */
  roleIds: string[];
  /** References to SupportTeam._id strings */
  teamIds: string[];
  status: UserStatus;
  /** e.g. "LOCAL" | "GOOGLE" | "SAML" - extend as needed */
  authenticationProvider: string;
  mfa: {
    enabled: boolean;
  };
}

/** Runtime session shape passed down through context/props to the shell. */
export interface CurrentUser extends User {
  id: string;
  /** Resolved roles (populated from roleIds) */
  roles: Role[];
  /** Display avatar URL; Team 1 will populate this from their profile API */
  avatarUrl?: string;
}
