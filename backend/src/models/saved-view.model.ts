import { Schema, model, Document, Types } from 'mongoose';
import { baseFields, baseSchemaOptions } from '../shared/database/base-fields';

// ── SavedView model ────────────────────────────────────────────────────────
// Source: Team4 sheet in CapstoneProjectSchema.xlsx
// Stores user-defined filter/column/sort configurations for ticket lists.

export interface IFilterClause {
  field?: string;
  operator?: string;
  value?: unknown;
}

export interface IColumnConfig {
  field?: string;
  width?: number;
  displayOrder?: number;
  visible?: boolean;
}

export interface ISortClause {
  field?: string;
  direction?: 'asc' | 'desc';
}

export interface ISavedView {
  tenantId: Types.ObjectId;
  name: string;
  ownerId: Types.ObjectId;
  module: 'TICKETS' | 'CUSTOMERS' | 'INCIDENTS' | 'REPORTS';
  visibility: 'PRIVATE' | 'TEAM' | 'PUBLIC';
  sharedWithTeamIds: Types.ObjectId[];
  filters: IFilterClause[];
  columns: IColumnConfig[];
  sorting: ISortClause[];
  isDefault: boolean;
  isDeleted: boolean;
}

export type SavedViewDocument = ISavedView & Document;

const savedViewSchema = new Schema<SavedViewDocument>(
  {
    ...baseFields,

    name: { type: String, required: true },

    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },

    module: {
      type: String,
      enum: ['TICKETS', 'CUSTOMERS', 'INCIDENTS', 'REPORTS'],
      default: 'TICKETS',
    },

    visibility: {
      type: String,
      enum: ['PRIVATE', 'TEAM', 'PUBLIC'],
      default: 'PRIVATE',
    },

    sharedWithTeamIds: [{ type: Schema.Types.ObjectId, ref: 'SupportTeam' }],

    filters: [{ field: String, operator: String, value: Schema.Types.Mixed }],

    columns: [{ field: String, width: Number, displayOrder: Number, visible: Boolean }],

    sorting: [{ field: String, direction: { type: String, enum: ['asc', 'desc'] } }],

    isDefault: { type: Boolean, default: false },
  },
  baseSchemaOptions,
);

savedViewSchema.index({ tenantId: 1, ownerId: 1, module: 1 });

export const SavedViewModel = model<SavedViewDocument>('SavedView', savedViewSchema);
