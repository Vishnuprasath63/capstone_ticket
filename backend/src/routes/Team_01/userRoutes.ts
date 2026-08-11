import express from "express";

import {
  createUser,
  assignRole,
} from "../../controllers/Team_01/userController.js";

import { authenticate } from "../../middleware/Team_01/authMiddleware.js";
import { authorize } from "../../middleware/Team_01/authorizeMiddleware.js";

const router = express.Router();


// Admin creates user
router.post(
  "/",
  authenticate,
  authorize("USERS", "CREATE"),
  createUser
);


// Admin assigns role
router.patch(
  "/assign-role",
  authenticate,
  authorize("USERS", "UPDATE"),
  assignRole
);

export default router;