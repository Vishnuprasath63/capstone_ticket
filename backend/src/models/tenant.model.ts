import { Schema, model, Document } from 'mongoose';

// ── Tenant model ───────────────────────────────────────────────────────────
// Each Tenant represents one company/workspace.
// Every other document in the system has a tenantId that references this.
// The Keycloak realm name maps 1:1 to the tenant slug.

export interface ITenant {
  name: string;
  slug: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'INACTIVE';
  keycloakRealm?: string;
  logoUrl?: string;
  primaryColor?: string;
}

export type TenantDocument = ITenant & Document;

const tenantSchema = new Schema<TenantDocument>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, lowercase: true, trim: true, unique: true },
    status: {
      type: String,
      enum: ['ACTIVE', 'SUSPENDED', 'INACTIVE'],
      default: 'ACTIVE',
      index: true,
    },
    keycloakRealm: { type: String, trim: true },
    logoUrl: String,
    primaryColor: String,
  },
  { timestamps: true, versionKey: 'version' },
);

export const TenantModel = model<TenantDocument>('Tenant', tenantSchema);
