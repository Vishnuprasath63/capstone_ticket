import { Request, Response, NextFunction } from 'express';
import logger from './logger';

// ── Global error handler ───────────────────────────────────────────────────
// Registered as the LAST middleware in app.ts.
// NEVER exposes internal details, stack traces, or DB error messages to clients.

export function globalErrorHandler(
  err: AppError & Record<string, unknown>,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction,
): void {
  // Log full error server-side with structured fields
  logger.error('Unhandled error', {
    message: err.message,
    stack: err.stack,
    method: req.method,
    url: req.originalUrl,
    ip: req.ip,
  });

  // express-jwt UnauthorizedError
  if (err.name === 'UnauthorizedError') {
    res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'Invalid or missing authentication token.' },
    });
    return;
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const errors = err.errors as Record<string, { message: string }>;
    const messages = Object.values(errors).map((e) => e.message);
    res.status(422).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: messages.join('; ') },
    });
    return;
  }

  // Mongoose duplicate key error
  if ((err.code as unknown) === 11000) {
    const keyValue = err.keyValue as Record<string, unknown> | undefined;
    const field = Object.keys(keyValue ?? {})[0] ?? 'field';
    res.status(409).json({
      success: false,
      error: { code: 'DUPLICATE_KEY', message: `A record with this ${field} already exists.` },
    });
    return;
  }

  // Mongoose cast error (invalid ObjectId, etc.)
  if (err.name === 'CastError') {
    res.status(400).json({
      success: false,
      error: { code: 'INVALID_ID', message: 'Invalid identifier format.' },
    });
    return;
  }

  // Application-level operational errors
  if (err.statusCode && err.isOperational) {
    res.status(err.statusCode as number).json({
      success: false,
      error: { code: err.code ?? 'ERROR', message: err.message },
    });
    return;
  }

  // Fallback — generic 500, never reveal internals
  res.status(500).json({
    success: false,
    error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' },
  });
}

// ── AppError ──────────────────────────────────────────────────────────────
// Throw this for expected operational errors (not bugs).
// e.g. throw new AppError('User not found', 404, 'NOT_FOUND');
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly isOperational = true;

  constructor(message: string, statusCode = 500, code = 'ERROR') {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    Error.captureStackTrace(this, this.constructor);
  }
}
