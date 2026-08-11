import express from "express";

import {
  register,
  login,
} from "../../controllers/Team_01/authController.js";


const router = express.Router();


// Public registration
router.post(
  "/register",
  register
);


// Public login
router.post(
  "/login",
  login
);


export default router;