/**
 * Error Handling Middleware
 *
 * Provides centralized error handling for the Fastify server.
 */

import type { FastifyInstance, FastifyRequest, FastifyReply, FastifyError } from 'fastify';
import { ZodError } from 'zod';
import { ErrorCodes } from '@ash/shared';
import { logger } from '../utils/logger.js';

/**
 * Custom application error
 */
export class AppError extends Error {
  constructor(
    public code: string,
    message: string,
    public statusCode: number = 500,
    public details?: unknown
  ) {
    super(message);
    this.name = 'AppError';
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Not found error
 */
export class NotFoundError extends AppError {
  constructor(resource: string, id?: string) {
    super(
      ErrorCodes.NOT_FOUND,
      id ? `${resource} with id '${id}' not found` : `${resource} not found`,
      404
    );
    this.name = 'NotFoundError';
  }
}

/**
 * Validation error
 */
export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super(ErrorCodes.VALIDATION_ERROR, message, 400, details);
    this.name = 'ValidationError';
  }
}

/**
 * Unauthorized error
 */
export class UnauthorizedError extends AppError {
  constructor(message: string = 'Unauthorized') {
    super(ErrorCodes.UNAUTHORIZED, message, 401);
    this.name = 'UnauthorizedError';
  }
}

/**
 * Forbidden error
 */
export class ForbiddenError extends AppError {
  constructor(message: string = 'Forbidden') {
    super(ErrorCodes.FORBIDDEN, message, 403);
    this.name = 'ForbiddenError';
  }
}

/**
 * Rate limit error
 */
export class RateLimitError extends AppError {
  constructor(message: string = 'Too many requests') {
    super(ErrorCodes.RATE_LIMITED, message, 429);
    this.name = 'RateLimitError';
  }
}

/**
 * AI service error
 */
export class AIServiceError extends AppError {
  constructor(message: string, details?: unknown) {
    super(ErrorCodes.AI_SERVICE_UNAVAILABLE, message, 503, details);
    this.name = 'AIServiceError';
  }
}

/**
 * Error response format
 */
interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: unknown;
    requestId?: string;
  };
}

/**
 * Format error for response
 */
function formatError(
  error: Error | FastifyError | AppError | ZodError,
  requestId?: string
): ErrorResponse {
  // Handle Zod validation errors
  if (error instanceof ZodError) {
    return {
      error: {
        code: ErrorCodes.VALIDATION_ERROR,
        message: 'Validation failed',
        details: error.errors.map((e) => ({
          path: e.path.join('.'),
          message: e.message,
        })),
        requestId,
      },
    };
  }

  // Handle application errors
  if (error instanceof AppError) {
    return {
      error: {
        code: error.code,
        message: error.message,
        details: error.details,
        requestId,
      },
    };
  }

  // Handle Fastify errors
  if ('code' in error && typeof error.code === 'string') {
    return {
      error: {
        code: error.code,
        message: error.message,
        requestId,
      },
    };
  }

  // Handle unknown errors
  return {
    error: {
      code: ErrorCodes.UNKNOWN_ERROR,
      message: process.env.NODE_ENV === 'production'
        ? 'An unexpected error occurred'
        : error.message,
      requestId,
    },
  };
}

/**
 * Get status code from error
 */
function getStatusCode(error: Error | FastifyError | AppError): number {
  if (error instanceof AppError) {
    return error.statusCode;
  }

  if ('statusCode' in error && typeof error.statusCode === 'number') {
    return error.statusCode;
  }

  if (error instanceof ZodError) {
    return 400;
  }

  return 500;
}

/**
 * Register error handling middleware
 */
export function registerErrorHandler(app: FastifyInstance): void {
  // Global error handler
  app.setErrorHandler(
    async (
      error: Error | FastifyError | AppError,
      request: FastifyRequest,
      reply: FastifyReply
    ) => {
      const statusCode = getStatusCode(error);
      const requestId = request.id;

      // Log error
      if (statusCode >= 500) {
        logger.error({
          err: error,
          requestId,
          method: request.method,
          url: request.url,
        }, 'Server error');
      } else if (statusCode >= 400) {
        logger.warn({
          err: error,
          requestId,
          method: request.method,
          url: request.url,
        }, 'Client error');
      }

      // Send error response
      const response = formatError(error, requestId);
      return reply.status(statusCode).send(response);
    }
  );

  // Not found handler
  app.setNotFoundHandler(
    async (request: FastifyRequest, reply: FastifyReply) => {
      const error = new NotFoundError('Route');
      const response = formatError(error, request.id);
      return reply.status(404).send(response);
    }
  );
}

export default registerErrorHandler;
