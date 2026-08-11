import { Request, Response, NextFunction } from "express";

import User from "../../schema/Team_01/user.js";
import { RoleModel } from "../../schema/Team_01/role.js";

export const authorize = (
  module: string,
  action: string
) => {

  return async (
    req: Request,
    res: Response,
    next: NextFunction
  ) => {

    try {

      const authUser = (req as any).user;

      if (!authUser) {
        return res.status(401).json({
          message: "Authentication required",
        });
      }

      const user = await User.findOne({
        _id: authUser.userId,
        tenantId: authUser.tenantId,
        isDeleted: false,
      });

      if (!user) {
        return res.status(404).json({
          message: "User not found",
        });
      }

      const roles = await RoleModel.find({
        _id: { $in: user.roleIds },
        tenantId: authUser.tenantId,
        status: "ACTIVE",
        isDeleted: false,
      });

      const hasPermission = roles.some((role) =>
        role.permissions.some(
          (permission) =>
            permission.module === module &&
            permission.actions.includes(action as any)
        )
      );

      if (!hasPermission) {
        return res.status(403).json({
          message: "You do not have permission",
        });
      }

      next();

    } catch (error) {

      console.error("Authorization error:", error);

      return res.status(500).json({
        message: "Authorization failed",
      });
    }
  };
};