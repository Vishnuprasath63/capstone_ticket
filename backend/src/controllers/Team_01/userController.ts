import { Request, Response } from "express";

import {
  createUserService,
  assignRoleToUser,
} from "../../services/team_01/userServices.js";

// =======================
// CREATE USER
// =======================

export const createUser = async (
  req: Request,
  res: Response
) => {
  try {
    const tenantId = (req as any).user.tenantId;

    const result = await createUserService(
      req.body,
      tenantId
    );

    return res.status(201).json(result);
  } catch (error: any) {
    console.error(error);

    return res.status(400).json({
      message: error.message,
    });
  }
};

// =======================
// ASSIGN ROLE
// =======================

export const assignRole = async (
  req: Request,
  res: Response
) => {
  try {
    const { userId, roleId } = req.body;

    const tenantId = (req as any).user.tenantId;

    const result = await assignRoleToUser(
      userId,
      roleId,
      tenantId
    );

    return res.status(200).json(result);
  } catch (error: any) {
    console.error(error);

    return res.status(400).json({
      message: error.message,
    });
  }
};