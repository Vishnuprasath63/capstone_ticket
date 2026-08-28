import dotenv from "dotenv";

dotenv.config();

const adminEmail = process.env.INITIAL_ADMIN_EMAIL;
const adminPassword = process.env.INITIAL_ADMIN_PASSWORD;

export const env = {
  PORT: process.env.PORT || "5000",
  MONGO_URI: process.env.MONGO_URI || "",
  JWT_SECRET: process.env.JWT_SECRET || "",
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || "",
  ADMIN_EMAIL: process.env.INITIAL_ADMIN_EMAIL || "",
  ADMIN_PASSWORD: process.env.INITIAL_ADMIN_PASSWORD || "",
  
};