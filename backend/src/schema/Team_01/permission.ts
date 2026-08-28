import { Schema } from "mongoose";

export type Permission = {
  module: string;

  actions: (
    | "CREATE"
    | "READ"
    | "UPDATE"
    | "DELETE"
    | "EXPORT"
    | "APPROVE"
  )[];

  dataScope: "OWN" | "TEAM" | "DEPARTMENT" | "ALL";

  allowedFields: string[];

  deniedFields: string[];
};

export const permissionSchema = new Schema<Permission>(
  {
    module: {
      type: String,
      required: true,
      trim: true,
    },

    actions: [
      {
        type: String,
        enum: [
          "CREATE",
          "READ",
          "UPDATE",
          "DELETE",
          "EXPORT",
          "APPROVE",
        ],
      },
    ],

    dataScope: {
      type: String,
      enum: ["OWN", "TEAM", "DEPARTMENT", "ALL"],
      default: "OWN",
    },

    allowedFields: [
      {
        type: String,
      },
    ],

    deniedFields: [
      {
        type: String,
      },
    ],
  },
  {
    _id: false,
  }
);