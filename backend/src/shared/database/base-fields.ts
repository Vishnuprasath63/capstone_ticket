import { Schema } from 'mongoose';

// ── Base fields ────────────────────────────────────────────────────────────
// Spread these into every model schema.
// Source: baseFields sheet in CapstoneProjectSchema.xlsx
// Every document belongs to exactly one tenant (multi-tenant isolation).

export const baseFields = {
  tenantId: {
    type: Schema.Types.ObjectId,
    ref: 'Tenant',
    required: true,
    index: true,
  },

  createdBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
  },

  updatedBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
  },

  isDeleted: {
    type: Boolean,
    default: false,
    index: true,
  },
} as const;

// ── Base schema options ────────────────────────────────────────────────────
// Applied to every model via: new Schema({ ...baseFields, ... }, baseSchemaOptions)
// Typed as a plain object so it works with the generic Schema<T> constructor.
export const baseSchemaOptions = {
  timestamps: true,           // adds createdAt + updatedAt automatically
  versionKey: 'version',      // __v renamed to "version"
  optimisticConcurrency: true,
} as const;
