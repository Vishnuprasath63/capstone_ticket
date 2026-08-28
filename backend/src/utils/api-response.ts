import { Response } from 'express';

// ── Standard API response helpers ─────────────────────────────────────────
// All responses use the same envelope so the frontend can handle them uniformly.

/**
 * 200 / 201 success
 * { success: true, data: {...}, message: "..." }
 */
export function sendSuccess(
  res: Response,
  data: unknown,
  message = 'OK',
  statusCode = 200,
): Response {
  return res.status(statusCode).json({ success: true, message, data });
}

/**
 * 201 created
 */
export function sendCreated(res: Response, data: unknown, message = 'Created'): Response {
  return sendSuccess(res, data, message, 201);
}

/**
 * 4xx / 5xx error — NEVER exposes stack trace or internal details.
 * { success: false, error: { code: "...", message: "..." } }
 */
export function sendError(
  res: Response,
  statusCode: number,
  message: string,
  code = 'ERROR',
): Response {
  return res.status(statusCode).json({ success: false, error: { code, message } });
}

/**
 * Paginated list response
 * { success: true, data: [...], pagination: { page, limit, total, totalPages } }
 */
export function sendPaginated(
  res: Response,
  data: unknown[],
  total: number,
  page: number,
  limit: number,
): Response {
  return res.status(200).json({
    success: true,
    data,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
}
