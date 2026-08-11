import { TenantModel } from "../../schema/Team_01/tenant.js";

export const seedTenant = async () => {
  const existingTenant = await TenantModel.findOne({
    code: "DEFAULT",
  });

  if (existingTenant) {
    console.log("Default tenant already exists");
    return existingTenant;
  }

  const tenant = await TenantModel.create({
    name: "Default Tenant",
    code: "DEFAULT",
    status: "ACTIVE",
  });

  console.log("Default tenant created successfully");

  return tenant;
};