import dotenv from 'dotenv';
dotenv.config();

import app from './app';
import { connectDB } from './src/config/db';
import { authenticateKcAdmin } from './src/config/keycloak';
import logger from './src/utils/logger';

// ── Bootstrap ──────────────────────────────────────────────────────────────
// Responsible ONLY for: connecting to DB, authenticating KC admin, and
// starting the HTTP listener. All middleware/routes live in app.ts.

const PORT = Number(process.env.PORT) || 5000;

async function bootstrap(): Promise<void> {
  try {
    await connectDB();
    await authenticateKcAdmin();

    app.listen(PORT, '127.0.0.1', () => {
      logger.info(`Server listening on http://127.0.0.1:${PORT}`, {
        env: process.env.NODE_ENV ?? 'development',
      });
    });
  } catch (err) {
    logger.error('Server failed to start', { error: (err as Error).message });
    process.exit(1);
  }
}

bootstrap();
