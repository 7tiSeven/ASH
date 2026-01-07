/**
 * Logger utility using Pino
 *
 * Provides structured logging throughout the server.
 */

import pino from 'pino';

const isDevelopment = process.env.NODE_ENV !== 'production';

/**
 * Logger configuration
 */
const loggerConfig: pino.LoggerOptions = {
  level: process.env.LOG_LEVEL ?? (isDevelopment ? 'debug' : 'info'),
  ...(isDevelopment && {
    transport: {
      target: 'pino-pretty',
      options: {
        colorize: true,
        translateTime: 'SYS:standard',
        ignore: 'pid,hostname',
      },
    },
  }),
  base: {
    service: 'ash-server',
    version: process.env.npm_package_version ?? '0.1.0',
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  formatters: {
    level: (label) => ({ level: label }),
  },
};

/**
 * Main logger instance
 */
export const logger = pino(loggerConfig);

/**
 * Create a child logger with additional context
 */
export function createLogger(context: Record<string, unknown>) {
  return logger.child(context);
}

/**
 * Request logger for Fastify
 */
export const requestLogger = {
  logger,
  serializers: {
    req: (req: unknown) => {
      const r = req as { method?: string; url?: string; headers?: Record<string, unknown> };
      return {
        method: r.method,
        url: r.url,
        headers: {
          host: r.headers?.host,
          'user-agent': r.headers?.['user-agent'],
        },
      };
    },
    res: (res: unknown) => {
      const r = res as { statusCode?: number };
      return {
        statusCode: r.statusCode,
      };
    },
  },
};

export default logger;
