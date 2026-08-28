import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { login, mfaVerify, mfaResend, logout } from '../controllers/auth.controller';

const router = Router();

// Stricter rate limit for auth endpoints — 10 attempts per 15 minutes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { code: 'RATE_LIMIT', message: 'Too many login attempts. Please try again later.' },
  },
});

// POST /api/auth/login
router.post('/login', authLimiter, login);

// POST /api/auth/mfa/verify
router.post('/mfa/verify', authLimiter, mfaVerify);

// POST /api/auth/mfa/resend
router.post('/mfa/resend', authLimiter, mfaResend);

// POST /api/auth/logout  (no auth middleware — token may already be expired)
router.post('/logout', logout);

export default router;
