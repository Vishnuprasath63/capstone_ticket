declare namespace NodeJS {
  interface ProcessEnv {
    NODE_ENV?: 'development' | 'production' | 'test';
    PORT?: string;
    MONGODB_URI: string;
    ALLOWED_ORIGINS?: string;

    // Keycloak
    KC_URL: string;
    KC_REALM: string;
    KC_CLIENT_ID: string;
    KC_CLIENT_SECRET: string;

    // Seed script
    SEED_TENANT_NAME?: string;
    SEED_TENANT_SLUG?: string;
    SEED_ADMIN_EMAIL?: string;
    SEED_ADMIN_FIRST_NAME?: string;
    SEED_ADMIN_LAST_NAME?: string;
    SEED_ADMIN_KC_SUB?: string;
  }
}
