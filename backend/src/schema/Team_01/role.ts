import { Schema, model } from "mongoose";
import { permissionSchema } from "./permission.js";
import {
  baseFields,
  baseSchemaOptions,
} from "../../shared/Team_01/database/basefields.js";

const roleSchema = new Schema(
  {
    ...baseFields,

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

    description: {
      type: String,
      trim: true,
    },

    permissions: [permissionSchema],

    isSystemRole: {
      type: Boolean,
      default: false,
    },

    status: {
      type: String,
      enum: ["ACTIVE", "INACTIVE"],
      default: "ACTIVE",
    },
  },

  baseSchemaOptions
);

roleSchema.index(
  {
    tenantId: 1,
    code: 1,
  },
  {
    unique: true,
  }
);

export const RoleModel = model("Role", roleSchema);