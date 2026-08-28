import { Schema, model, Document, Types } from 'mongoose';
import { baseFields, baseSchemaOptions } from '../shared/database/base-fields';

// ── SupportTeam model ──────────────────────────────────────────────────────
// Source: Team1 sheet in CapstoneProjectSchema.xlsx
// A support team groups agents together. Tickets are assigned to teams
// and then to individual agents within the team.

export interface ISupportTeam {
  tenantId: Types.ObjectId;
  name: string;
  code: string;
  description?: string;
  managerId?: Types.ObjectId;
  memberIds: Types.ObjectId[];
  skills: string[];
  maximumTicketCapacity: number;
  emailAddress?: string;
  status: 'ACTIVE' | 'INACTIVE';
  isDeleted: boolean;
}

export type SupportTeamDocument = ISupportTeam & Document;

const supportTeamSchema = new Schema<SupportTeamDocument>(
  {
    ...baseFields,

    name: { type: String, required: true },

    code: { type: String, required: true, uppercase: true },

    description: String,

    managerId: { type: Schema.Types.ObjectId, ref: 'User' },

    memberIds: [{ type: Schema.Types.ObjectId, ref: 'User' }],

    skills: [String],

    maximumTicketCapacity: { type: Number, default: 50 },

    emailAddress: String,

    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE'],
      default: 'ACTIVE',
    },
  },
  baseSchemaOptions,
);

// Unique team code per tenant
supportTeamSchema.index({ tenantId: 1, code: 1 }, { unique: true });

export const SupportTeamModel = model<SupportTeamDocument>('SupportTeam', supportTeamSchema);
