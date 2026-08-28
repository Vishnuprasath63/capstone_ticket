import { Types } from "mongoose";
import { RoleModel } from "../../schema/Team_01/role.js";

export const seedPermissions = async (
  tenantId: Types.ObjectId
) => {
  const adminRole = await RoleModel.findOne({
    tenantId,
    code: "ADMIN",
    isDeleted: false,
  });

  if (!adminRole) {
    throw new Error("ADMIN role not found");
  }

  adminRole.permissions.splice(
    0,
    adminRole.permissions.length,
    {
      module: "USERS",
      actions: ["CREATE", "READ", "UPDATE", "DELETE"],
      dataScope: "ALL",
      allowedFields: [],
      deniedFields: [],
    },
    {
      module: "ROLES",
      actions: ["CREATE", "READ", "UPDATE", "DELETE"],
      dataScope: "ALL",
      allowedFields: [],
      deniedFields: [],
    },
    {
      module: "PERMISSIONS",
      actions: ["READ", "UPDATE"],
      dataScope: "ALL",
      allowedFields: [],
      deniedFields: [],
    },
    {
      module: "PROFILE",
      actions: ["READ", "UPDATE"],
      dataScope: "ALL",
      allowedFields: [],
      deniedFields: [],
    },
    {
      module: "SESSIONS",
      actions: ["READ", "DELETE"],
      dataScope: "ALL",
      allowedFields: [],
      deniedFields: [],
    }
  );

  await adminRole.save();

  console.log("Admin permissions seeded successfully");
};