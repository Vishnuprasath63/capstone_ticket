import winston from 'winston';

// ── Structured JSON logger ─────────────────────────────────────────────────
// NEVER logs sensitive data (passwords, tokens, PII).
// Uses JSON format for structured log ingestion (SIEM, Splunk, etc.).

const { combine, timestamp, json, colorize, simple } = winston.format;

const isDev = process.env.NODE_ENV !== 'production';

const logger = winston.createLogger({
  level: isDev ? 'debug' : 'info',
  format: combine(
    timestamp({ format: 'YYYY-MM-DDTHH:mm:ss.SSSZ' }),
    json(),
  ),
  transports: [
    new winston.transports.Console({
      format: isDev
        ? combine(colorize(), simple())
        : combine(timestamp({ format: 'YYYY-MM-DDTHH:mm:ss.SSSZ' }), json()),
    }),
  ],
});

export default logger;
