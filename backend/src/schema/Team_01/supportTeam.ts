import { Schema, model } from "mongoose";
import {
  baseFields,
  baseSchemaOptions,
} from "../../shared/Team_01/database/basefields.js";

const supportTeamSchema = new Schema(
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

    managerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },

    memberIds: [
      {
        type: Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    skills: [
      {
        type: String,
      },
    ],

    maximumTicketCapacity: {
      type: Number,
      default: 50,
    },

    emailAddress: {
      type: String,
      lowercase: true,
      trim: true,
    },

    status: {
      type: String,
      enum: ["ACTIVE", "INACTIVE"],
      default: "ACTIVE",
    },
  },

  baseSchemaOptions
);

supportTeamSchema.index(
  {
    tenantId: 1,
    code: 1,
  },
  {
    unique: true,
  }
);

export const SupportTeamModel = model(
  "SupportTeam",
  supportTeamSchema
);