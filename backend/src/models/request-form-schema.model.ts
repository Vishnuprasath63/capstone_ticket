import { Schema, model, Document, Types } from 'mongoose';
import { baseFields, baseSchemaOptions } from '../shared/database/base-fields';

// ── RequestFormSchema model ────────────────────────────────────────────────
// Source: Team3 sheet in CapstoneProjectSchema.xlsx
// Defines the dynamic fields shown on a service catalogue request form.

export interface IFormField {
  key?: string;
  label?: string;
  type?: 'TEXT' | 'TEXTAREA' | 'NUMBER' | 'DATE' | 'DATETIME' | 'SELECT' | 'MULTISELECT' | 'CHECKBOX' | 'FILE' | 'CUSTOMER' | 'ASSET';
  required?: boolean;
  defaultValue?: unknown;
  options?: unknown[];
  validation?: unknown;
  visibilityCondition?: unknown;
  displayOrder?: number;
}

export interface IRequestFormSchema {
  tenantId: Types.ObjectId;
  name: string;
  code: string;
  version: number;
  fields: IFormField[];
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  publishedAt?: Date;
  isDeleted: boolean;
}

export type RequestFormSchemaDocument = IRequestFormSchema & Document;

const requestFormSchemaModel = new Schema<RequestFormSchemaDocument>(
  {
    ...baseFields,

    name: { type: String, required: true },
    code: { type: String, required: true },
    version: { type: Number, required: true, default: 1 },

    fields: [
      {
        key: String,
        label: String,
        type: {
          type: String,
          enum: ['TEXT', 'TEXTAREA', 'NUMBER', 'DATE', 'DATETIME', 'SELECT', 'MULTISELECT', 'CHECKBOX', 'FILE', 'CUSTOMER', 'ASSET'],
        },
        required: Boolean,
        defaultValue: Schema.Types.Mixed,
        options: [Schema.Types.Mixed],
        validation: Schema.Types.Mixed,
        visibilityCondition: Schema.Types.Mixed,
        displayOrder: Number,
      },
    ],

    status: {
      type: String,
      enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'],
      default: 'DRAFT',
    },

    publishedAt: Date,
  },
  baseSchemaOptions,
);

requestFormSchemaModel.index({ tenantId: 1, code: 1, version: 1 }, { unique: true });

export const RequestFormSchemaModel = model<RequestFormSchemaDocument>('RequestFormSchema', requestFormSchemaModel);
