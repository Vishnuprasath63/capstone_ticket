import { Schema, model, Document, Types } from 'mongoose';
import { baseFields, baseSchemaOptions } from '../shared/database/base-fields';

// ── User model ─────────────────────────────────────────────────────────────
// Source: Team1 sheet in CapstoneProjectSchema.xlsx
// Authentication is handled by Keycloak; this document stores the app-level
// profile, role assignments, and links back to Keycloak via externalIdentityId.

export interface IUser {
  tenantId: Types.ObjectId;
  employeeCode?: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  passwordHash?: string;
  roleIds: Types.ObjectId[];
  teamIds: Types.ObjectId[];
  status: 'ACTIVE' | 'INACTIVE' | 'LOCKED' | 'INVITED';
  timezone: string;
  locale: string;
  authenticationProvider: 'LOCAL' | 'GOOGLE' | 'MICROSOFT' | 'KEYCLOAK';
  externalIdentityId?: string;
  mfa: {
    enabled: boolean;
    secretEncrypted?: string;
    recoveryCodes?: string[];
  };
  lastLoginAt?: Date;
  isDeleted: boolean;
}

export type UserDocument = IUser & Document;

const userSchema = new Schema<UserDocument>(
  {
    ...baseFields,

    employeeCode: { type: String, trim: true },

    firstName: { type: String, required: true, trim: true },

    lastName: { type: String, required: true, trim: true },

    email: { type: String, required: true, lowercase: true, trim: true },

    phone: String,

    // Never returned in queries unless explicitly selected
    passwordHash: { type: String, select: false },

    roleIds: [{ type: Schema.Types.ObjectId, ref: 'Role' }],

    teamIds: [{ type: Schema.Types.ObjectId, ref: 'SupportTeam' }],

    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE', 'LOCKED', 'INVITED'],
      default: 'INVITED',
      index: true,
    },

    timezone: { type: String, default: 'Asia/Kolkata' },

    locale: { type: String, default: 'en-IN' },

    authenticationProvider: {
      type: String,
      enum: ['LOCAL', 'GOOGLE', 'MICROSOFT', 'KEYCLOAK'],
      default: 'LOCAL',
    },

    // Keycloak user sub (UUID) — the link between Keycloak and MongoDB
    externalIdentityId: { type: String },

    mfa: {
      enabled: { type: Boolean, default: false },
      // TOTP secret — encrypted at rest, never sent to client
      secretEncrypted: { type: String, select: false },
      recoveryCodes: { type: [String], select: false },
    },

    lastLoginAt: Date,
  },
  baseSchemaOptions,
);

// Unique email per tenant
userSchema.index({ tenantId: 1, email: 1 }, { unique: true });

// Fast lookup by Keycloak sub
userSchema.index({ externalIdentityId: 1 });

export const UserModel = model<UserDocument>('User', userSchema);
