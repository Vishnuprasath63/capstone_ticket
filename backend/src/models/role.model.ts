import { Schema, model, Document, Types } from 'mongoose';
import { baseFields, baseSchemaOptions } from '../shared/database/base-fields';

// ── Role & Permission models ────────────────────────────────────────────────
// Source: Team1 sheet in CapstoneProjectSchema.xlsx

export interface IPermission {
  module: string;
  actions: Array<'CREATE' | 'READ' | 'UPDATE' | 'DELETE' | 'EXPORT' | 'APPROVE'>;
  dataScope: 'OWN' | 'TEAM' | 'DEPARTMENT' | 'ALL';
  allowedFields?: string[];
  deniedFields?: string[];
}

export interface IRole {
  tenantId: Types.ObjectId;
  name: string;
  code: string;
  description?: string;
  permissions: IPermission[];
  isSystemRole: boolean;
  status: 'ACTIVE' | 'INACTIVE';
  isDeleted: boolean;
}

export type RoleDocument = IRole & Document;

// ── Permission sub-schema ──────────────────────────────────────────────────
const permissionSchema = new Schema<IPermission>(
  {
    module: { type: String, required: true },
    actions: [
      {
        type: String,
        enum: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXPORT', 'APPROVE'],
      },
    ],
    dataScope: {
      type: String,
      enum: ['OWN', 'TEAM', 'DEPARTMENT', 'ALL'],
      default: 'OWN',
    },
    allowedFields: [String],
    deniedFields: [String],
  },
  { _id: false },
);

// ── Role schema ────────────────────────────────────────────────────────────
const roleSchema = new Schema<RoleDocument>(
  {
    ...baseFields,

    name: { type: String, required: true },

    code: { type: String, required: true, uppercase: true },

    description: String,

    permissions: [permissionSchema],

    isSystemRole: { type: Boolean, default: false },

    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE'],
      default: 'ACTIVE',
    },
  },
  baseSchemaOptions,
);

// Unique role code per tenant
roleSchema.index({ tenantId: 1, code: 1 }, { unique: true });

export const RoleModel = model<RoleDocument>('Role', roleSchema);
