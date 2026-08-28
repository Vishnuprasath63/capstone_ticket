import { Schema } from "mongoose";

export const baseFields = {
  tenantId: {
    type: Schema.Types.ObjectId,
    ref: "Tenant",
    required: true,
    index: true,
  },

  createdBy: {
    type: Schema.Types.ObjectId,
    ref: "User",
  },

  updatedBy: {
    type: Schema.Types.ObjectId,
    ref: "User",
  },

  isDeleted: {
    type: Boolean,
    default: false,
    index: true,
  },
};

export const baseSchemaOptions = {
  timestamps: true,
  versionKey: "version",
  optimisticConcurrency: true,
};