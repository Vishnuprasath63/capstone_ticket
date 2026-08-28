import { Schema, model } from "mongoose";

const tenantSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    code: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },

    status: {
      type: String,
      enum: ["ACTIVE", "INACTIVE"],
      default: "ACTIVE",
    },
  },
  {
    timestamps: true,
    versionKey: "version",
    optimisticConcurrency: true,
  }
);

tenantSchema.index(
  {
    code: 1,
  },
  {
    unique: true,
  }
);

export const TenantModel = model("Tenant", tenantSchema);