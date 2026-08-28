import { seedTenant } from "../../seed/Team_01/seedTenant.js";
import { bootstrapAdmin } from "./bootStrapAdmin.js";
import { seedPermissions } from "./seedPermissions.js";

export const bootstrap = async () => {
  console.log("Starting Team 01 bootstrap...");

  // Step 1: Create/find default tenant
  const tenant = await seedTenant();

  // Step 2: Create/find ADMIN role + ADMIN user
  await bootstrapAdmin(tenant._id);

  // Step 3: Add permissions to ADMIN role
  await seedPermissions(tenant._id);

  console.log("Team 01 bootstrap completed");
};