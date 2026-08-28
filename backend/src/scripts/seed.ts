/**
 * Seed script — run ONCE on first deployment.
 *
 * Usage: npm run seed
 *
 * What it creates:
 *  1. One Tenant document (the initial company/workspace)
 *  2. Four system Roles: ADMIN, SECURITY_ADMIN, AGENT, VIEWER
 *  3. One User document for the initial admin, linked to Keycloak via
 *     SEED_ADMIN_KC_SUB (the Keycloak user sub UUID you created manually)
 *
 * Environment variables required (.env):
 *   MONGODB_URI
 *   SEED_TENANT_NAME, SEED_TENANT_SLUG
 *   SEED_ADMIN_EMAIL, SEED_ADMIN_FIRST_NAME, SEED_ADMIN_LAST_NAME
 *   SEED_ADMIN_KC_SUB  ← copy from Keycloak Admin Console after creating admin user
 */

import dotenv from 'dotenv';
dotenv.config();

import mongoose, { Types } from 'mongoose';
import { TenantModel } from '../models/tenant.model';
import { RoleModel } from '../models/role.model';
import { UserModel } from '../models/user.model';
import logger from '../utils/logger';

// ── All modules in the system ─────────────────────────────────────────────
const ALL_MODULES = [
  'users', 'roles', 'teams', 'tickets', 'customers',
  'organizations', 'contacts', 'assets', 'queues', 'messages',
  'workflow', 'sla', 'notifications', 'knowledge_base', 'canned_responses',
  'incidents', 'problems', 'changes', 'reports', 'audit',
  'configuration', 'custom_fields', 'integrations', 'service_catalogue', 'request_forms',
];

const ALL_ACTIONS = ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXPORT', 'APPROVE'] as const;

// ── System role definitions ───────────────────────────────────────────────
function buildSystemRoles(tenantId: Types.ObjectId) {
  return [
    {
      tenantId,
      name: 'Administrator',
      code: 'ADMIN',
      description: 'Full system access across all modules and tenants.',
      isSystemRole: true,
      status: 'ACTIVE' as const,
      permissions: ALL_MODULES.map((m) => ({
        module: m,
        actions: [...ALL_ACTIONS],
        dataScope: 'ALL' as const,
      })),
    },
    {
      tenantId,
      name: 'Security Admin',
      code: 'SECURITY_ADMIN',
      description: 'Manages users, roles and audit logs.',
      isSystemRole: true,
      status: 'ACTIVE' as const,
      permissions: [
        { module: 'users', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE'] as const, dataScope: 'ALL' as const },
        { module: 'roles', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE'] as const, dataScope: 'ALL' as const },
        { module: 'teams', actions: ['READ'] as const,                                dataScope: 'ALL' as const },
        { module: 'audit', actions: ['READ', 'EXPORT'] as const,                      dataScope: 'ALL' as const },
      ],
    },
    {
      tenantId,
      name: 'Support Agent',
      code: 'AGENT',
      description: 'Creates and resolves tickets within their team.',
      isSystemRole: true,
      status: 'ACTIVE' as const,
      permissions: [
        { module: 'tickets',          actions: ['CREATE', 'READ', 'UPDATE'] as const, dataScope: 'TEAM' as const },
        { module: 'messages',         actions: ['CREATE', 'READ'] as const,           dataScope: 'TEAM' as const },
        { module: 'knowledge_base',   actions: ['READ'] as const,                     dataScope: 'ALL'  as const },
        { module: 'canned_responses', actions: ['READ'] as const,                     dataScope: 'ALL'  as const },
        { module: 'customers',        actions: ['READ'] as const,                     dataScope: 'ALL'  as const },
        { module: 'notifications',    actions: ['READ'] as const,                     dataScope: 'OWN'  as const },
        { module: 'queues',           actions: ['READ'] as const,                     dataScope: 'TEAM' as const },
      ],
    },
    {
      tenantId,
      name: 'Viewer',
      code: 'VIEWER',
      description: 'Read-only access to tickets and reports.',
      isSystemRole: true,
      status: 'ACTIVE' as const,
      permissions: [
        { module: 'tickets', actions: ['READ'] as const, dataScope: 'OWN'  as const },
        { module: 'reports', actions: ['READ'] as const, dataScope: 'ALL'  as const },
        { module: 'queues',  actions: ['READ'] as const, dataScope: 'TEAM' as const },
      ],
    },
  ];
}

// ── Main seed ─────────────────────────────────────────────────────────────
async function seed(): Promise<void> {
  const required = [
    'MONGODB_URI',
    'SEED_TENANT_NAME',
    'SEED_TENANT_SLUG',
    'SEED_ADMIN_EMAIL',
    'SEED_ADMIN_KC_SUB',
    'SEED_ADMIN_FIRST_NAME',
    'SEED_ADMIN_LAST_NAME',
  ];
  const missing = required.filter((k) => !process.env[k as keyof NodeJS.ProcessEnv]);
  if (missing.length) {
    logger.error('Seed aborted — missing environment variables', { missing });
    process.exit(1);
  }

  logger.info('Connecting to MongoDB…');
  await mongoose.connect(process.env.MONGODB_URI!);
  logger.info('MongoDB connected');

  // ── 1. Tenant ──────────────────────────────────────────────────────────
  let tenant = await TenantModel.findOne({ slug: process.env.SEED_TENANT_SLUG });
  if (tenant) {
    logger.info('Tenant already exists — skipping', { slug: tenant.slug });
  } else {
    tenant = await TenantModel.create({
      name: process.env.SEED_TENANT_NAME,
      slug: process.env.SEED_TENANT_SLUG,
      keycloakRealm: process.env.KC_REALM ?? process.env.SEED_TENANT_SLUG,
      status: 'ACTIVE',
    });
    logger.info('Tenant created', { id: tenant._id, slug: tenant.slug });
  }

  // ── 2. System roles ────────────────────────────────────────────────────
  const roleDefinitions = buildSystemRoles(tenant._id as Types.ObjectId);
  const roleMap: Record<string, { _id: Types.ObjectId }> = {};

  for (const def of roleDefinitions) {
    let role = await RoleModel.findOne({ tenantId: tenant._id, code: def.code });
    if (role) {
      logger.info('Role already exists — skipping', { code: def.code });
    } else {
      role = await RoleModel.create(def);
      logger.info('Role created', { code: role.code, id: role._id });
    }
    roleMap[role.code] = role;
  }

  // ── 3. Initial admin user ──────────────────────────────────────────────
  const adminEmail = process.env.SEED_ADMIN_EMAIL!.toLowerCase();
  let adminUser = await UserModel.findOne({ tenantId: tenant._id, email: adminEmail });

  if (adminUser) {
    logger.info('Admin user already exists — skipping', { email: adminEmail });
  } else {
    adminUser = await UserModel.create({
      tenantId: tenant._id,
      firstName: process.env.SEED_ADMIN_FIRST_NAME,
      lastName:  process.env.SEED_ADMIN_LAST_NAME,
      email:     adminEmail,
      authenticationProvider: 'KEYCLOAK',
      externalIdentityId: process.env.SEED_ADMIN_KC_SUB,
      status: 'ACTIVE',
      roleIds: [roleMap['ADMIN']._id],
    });
    logger.info('Initial admin user created', {
      email: adminUser.email,
      id:    adminUser._id,
    });
  }

  logger.info('✅ Seed complete', {
    tenantId:    tenant._id!.toString(),
    adminUserId: adminUser._id!.toString(),
    roles:       Object.keys(roleMap),
  });

  await mongoose.disconnect();
  process.exit(0);
}

seed().catch((err: Error) => {
  logger.error('Seed failed', { error: err.message, stack: err.stack });
  process.exit(1);
});
