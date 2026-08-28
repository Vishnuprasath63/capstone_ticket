import { Schema, model } from "mongoose";
import {
  baseFields,
  baseSchemaOptions,
} from "../../shared/Team_01/database/basefields.js";

const userSchema = new Schema(
  {
    ...baseFields,

    employeeCode: {
      type: String,
      trim: true,
    },

    firstName: {
      type: String,
      required: true,
      trim: true,
    },

    lastName: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    phone: {
      type: String,
      trim: true,
    },

    passwordHash: {
      type: String,
      select: false,
    },

    roleIds: [
      {
        type: Schema.Types.ObjectId,
        ref: "Role",
      },
    ],

    teamIds: [
      {
        type: Schema.Types.ObjectId,
        ref: "SupportTeam",
      },
    ],

    status: {
      type: String,
      enum: ["ACTIVE", "INACTIVE", "LOCKED", "INVITED"],
      default: "INVITED",
      index: true,
    },

    timezone: {
      type: String,
      default: "Asia/Kolkata",
    },

    locale: {
      type: String,
      default: "en-IN",
    },

    authenticationProvider: {
      type: String,
      enum: ["LOCAL", "GOOGLE", "MICROSOFT", "KEYCLOAK"],
      default: "LOCAL",
    },

    externalIdentityId: {
      type: String,
    },

    mfa: {
      enabled: {
        type: Boolean,
        default: false,
      },

      secretEncrypted: {
        type: String,
        select: false,
      },

      recoveryCodes: {
        type: [String],
        select: false,
      },
    },

    lastLoginAt: {
      type: Date,
    },
  },
  baseSchemaOptions
);

userSchema.index(
  {
    tenantId: 1,
    email: 1,
  },
  {
    unique: true,
  }
);

const User = model("User", userSchema);

export default User;