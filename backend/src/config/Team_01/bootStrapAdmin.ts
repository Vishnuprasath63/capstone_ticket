import bcrypt from "bcrypt";
import User from "../../schema/Team_01/user.js";
import { RoleModel } from "../../schema/Team_01/role.js";
import mongoose from "mongoose";

export const bootstrapAdmin = async (
  tenantId: mongoose.Types.ObjectId
) => {
  const adminEmail = process.env.INITIAL_ADMIN_EMAIL;
  const adminPassword = process.env.INITIAL_ADMIN_PASSWORD;

  if (!adminEmail || !adminPassword) {
    throw new Error(
      "Initial admin credentials are missing from environment variables"
    );
  }

  // 1. Find ADMIN role inside this tenant
  let adminRole = await RoleModel.findOne({
    tenantId,
    code: "ADMIN",
  });

  // 2. Create ADMIN role if it doesn't exist
  if (!adminRole) {
    adminRole = await RoleModel.create({
      tenantId,

      name: "Administrator",
      code: "ADMIN",
      description: "System administrator",

      permissions: [],

      isSystemRole: true,
      status: "ACTIVE",
    });

    console.log("ADMIN role created");
  }

  // 3. Check if initial admin already exists
  const existingAdmin = await User.findOne({
    tenantId,
    email: adminEmail.toLowerCase(),
  });

  // 4. If admin exists, stop
  if (existingAdmin) {
    console.log("Initial admin already exists");
    return;
  }

  // 5. Hash password
  const passwordHash = await bcrypt.hash(
    adminPassword,
    10
  );

  // 6. Create initial admin
  await User.create({
    tenantId,

    firstName: "System",
    lastName: "Administrator",

    email: adminEmail.toLowerCase(),

    passwordHash,

    roleIds: [adminRole._id],

    status: "ACTIVE",

    authenticationProvider: "LOCAL",
  });

  console.log("Initial admin created successfully");
};