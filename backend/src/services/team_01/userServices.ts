import User from "../../schema/Team_01/user.js";
import { RoleModel } from "../../schema/Team_01/role.js";
import bcrypt from "bcrypt";

// =======================
// CREATE USER
// =======================

export const createUserService = async (
  userData: any,
  tenantId: string
) => {
  const existingUser = await User.findOne({
    email: userData.email.toLowerCase(),
    tenantId,
    isDeleted: false,
  });

  if (existingUser) {
    throw new Error("Email already exists");
  }

  const hashedPassword = await bcrypt.hash(
    userData.password,
    10
  );

  const user = await User.create({
    ...userData,
    tenantId,
    email: userData.email.toLowerCase(),
    passwordHash: hashedPassword,
  });

  return {
    message: "User Created Successfully",
    user,
  };
};

// =======================
// ASSIGN ROLE TO USER
// =======================

export const assignRoleToUser = async (
  userId: string,
  roleId: string,
  tenantId: string
) => {
  const user = await User.findOne({
    _id: userId,
    tenantId,
    isDeleted: false,
  });

  if (!user) {
    throw new Error("User not found");
  }

  const role = await RoleModel.findOne({
    _id: roleId,
    tenantId,
    isDeleted: false,
    status: "ACTIVE",
  });

  if (!role) {
    throw new Error("Role not found");
  }

  const alreadyAssigned = user.roleIds.some(
    (id) => id.toString() === roleId
  );

  if (alreadyAssigned) {
    throw new Error("Role already assigned");
  }

  user.roleIds.push(role._id);

  await user.save();

  return {
    message: "Role assigned successfully",
    userId: user._id,
    roleId: role._id,
    role: role.name,
  };
};