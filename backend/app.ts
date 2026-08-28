import express, { Application, Request, Response } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import 'express-async-errors';

// ── Model registration (Mongoose requires all referenced models to be imported) ─
import './src/models/tenant.model';
import './src/models/role.model';
import './src/models/user.model';
import './src/models/support-team.model';
import './src/models/ticket.model';
import './src/models/ticket-message.model';
import './src/models/service-catalog-item.model';
import './src/models/saved-view.model';

import { globalErrorHandler } from './src/utils/error-handler';
import authRoutes            from './src/routes/auth.routes';
import usersRoutes           from './src/routes/users.routes';
import rolesRoutes           from './src/routes/roles.routes';
import meRoutes              from './src/routes/me.routes';
import ticketsRoutes         from './src/routes/tickets.routes';
import serviceCatalogRoutes  from './src/routes/service-catalogue.routes';

// ── Express application factory ────────────────────────────────────────────
// All middleware and route mounts live here.
// server.ts imports this and handles the DB bootstrap + listen only.

const app: Application = express();

const isDev = process.env.NODE_ENV !== 'production';

// ── Security headers ───────────────────────────────────────────────────────
app.use(helmet());

// ── CORS — only allow known origins ───────────────────────────────────────
const ALLOWED_ORIGINS: string[] = isDev
  ? ['http://localhost:5173', 'http://127.0.0.1:5173']
  : (process.env.ALLOWED_ORIGINS ?? '').split(',').map((o) => o.trim()).filter(Boolean);

app.use(
  cors({
    origin: (origin, cb) => {
      // Allow requests with no origin (curl, Postman, server-to-server)
      if (!origin || ALLOWED_ORIGINS.includes(origin)) return cb(null, true);
      cb(new Error(`CORS: origin ${origin} not allowed`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type', 'X-Dev-Email'],
  }),
);

// ── Body parsing ───────────────────────────────────────────────────────────
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));

// ── Global rate limiting ───────────────────────────────────────────────────
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 200,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: { code: 'RATE_LIMIT', message: 'Too many requests. Please try again later.' },
    },
  }),
);

// ── Health check ───────────────────────────────────────────────────────────
app.get('/health', (_req: Request, res: Response) =>
  res.json({ status: 'ok', timestamp: new Date().toISOString() }),
);

// ── API routes ─────────────────────────────────────────────────────────────
app.use('/api/auth',              authRoutes);
app.use('/api/users',             usersRoutes);
app.use('/api/roles',             rolesRoutes);
app.use('/api/me',                meRoutes);
app.use('/api/tickets',           ticketsRoutes);
app.use('/api/service-catalogue', serviceCatalogRoutes);

// ── 404 for unknown routes ─────────────────────────────────────────────────
app.use((_req: Request, res: Response) =>
  res.status(404).json({
    success: false,
    error: { code: 'NOT_FOUND', message: 'Route not found.' },
  }),
);

// ── Global error handler (must be last) ───────────────────────────────────
app.use(globalErrorHandler);

export default app;
