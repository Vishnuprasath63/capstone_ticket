import User from "../../schema/Team_01/user.js";
import { TenantModel } from "../../schema/Team_01/tenant.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

// =======================
// REGISTER
// =======================

export const registerUser = async (userData: any) => {
  const {
    firstName,
    lastName,
    email,
    phone,
    password,
  } = userData;

  // Find default tenant
  const tenant = await TenantModel.findOne({
    code: "DEFAULT",
    status: "ACTIVE",
  });

  if (!tenant) {
    throw new Error("Default tenant not found");
  }

  // Check existing user
  const existingUser = await User.findOne({
    tenantId: tenant._id,
    email: email.toLowerCase(),
    isDeleted: false,
  });

  if (existingUser) {
    throw new Error("Email already exists");
  }

  // Hash password
  const passwordHash = await bcrypt.hash(password, 10);

  // Create user
  const user = await User.create({
    tenantId: tenant._id,

    firstName,
    lastName,
    email: email.toLowerCase(),
    phone,

    passwordHash,

    // New user gets no role
    roleIds: [],

    status: "ACTIVE",

    authenticationProvider: "LOCAL",
  });

  return {
    message: "Registration successful",
    user: {
      id: user._id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      status: user.status,
    },
  };
};


// =======================
// LOGIN
// =======================

export const loginUser = async (
  email: string,
  password: string
) => {
  const user = await User.findOne({
    email: email.toLowerCase(),
    isDeleted: false,
  }).select("+passwordHash");

  if (!user) {
    throw new Error("Invalid Email or Password");
  }

  if (!user.passwordHash) {
    throw new Error("Password is not set for this user");
  }

  const isPasswordCorrect = await bcrypt.compare(
    password,
    user.passwordHash
  );

  if (!isPasswordCorrect) {
    throw new Error("Invalid Email or Password");
  }

  if (user.status !== "ACTIVE") {
    throw new Error("User account is not active");
  }

  const token = jwt.sign(
    {
      userId: user._id,
      tenantId: user.tenantId,
    },
    process.env.JWT_SECRET as string,
    {
      expiresIn: "1h",
    }
  );

  await User.findByIdAndUpdate(user._id, {
    lastLoginAt: new Date(),
  });

  return {
    message: "Login Successful",
    token,
  };
};