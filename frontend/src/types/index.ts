// ─── Auth ────────────────────────────────────────────────────────────────────

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  mfaEnabled: boolean;
  status: 'active' | 'inactive';
}

export type UserRole = 'admin' | 'security_admin' | 'agent' | 'viewer';

export interface LoginCredentials {
  email: string;
  password: string;
  rememberMe: boolean;
}

export interface MFAPayload {
  otp: string;
}

// ─── User Management ─────────────────────────────────────────────────────────

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  team?: string;
  role: UserRole;
  status: 'active' | 'inactive';
  mfaRequired: boolean;
  createdAt: string;
}

// ─── Roles & Permissions ─────────────────────────────────────────────────────

export type ActionPermission = 'view' | 'create' | 'update' | 'delete' | 'export';
export type DataScope = 'all' | 'team' | 'own';

export interface ModulePermission {
  module: string;
  actions: ActionPermission[];
}

export interface Role {
  id: string;
  name: string;
  description: string;
  isSystem: boolean;
  dataScope: DataScope;
  permissions: ModulePermission[];
  createdAt: string;
}

// ─── Profile ─────────────────────────────────────────────────────────────────

export interface Session {
  id: string;
  device: string;
  browser: string;
  ip: string;
  location: string;
  lastActive: string;
  isCurrent: boolean;
}

export interface NotificationPrefs {
  emailOnAssign: boolean;
  emailOnComment: boolean;
  emailOnStatusChange: boolean;
  inAppAll: boolean;
}
