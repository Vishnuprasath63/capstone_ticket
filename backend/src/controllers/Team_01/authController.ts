import { Request, Response } from "express";

import {
  registerUser,
  loginUser,
} from "../../services/team_01/authService.js";

// REGISTER
export const register = async (
  req: Request,
  res: Response
) => {
  try {
    const result = await registerUser(req.body);

    return res.status(201).json(result);
  } catch (error: any) {
    console.error("Register error:", error);

    return res.status(400).json({
      message: error.message,
    });
  }
};

// LOGIN
export const login = async (
  req: Request,
  res: Response
) => {
  try {
    const { email, password } = req.body;

    const result = await loginUser(email, password);

    return res.status(200).json(result);
  } catch (error: any) {
    console.error("Login error:", error);

    return res.status(401).json({
      message: error.message,
    });
  }
};