/**
 * Fastify Application Setup
 *
 * Configures the Fastify application with all middleware and plugins.
 */

import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import websocket from '@fastify/websocket';
import multipart from '@fastify/multipart';

import { config } from './config/index.js';
import { registerRoutes } from './routes/index.js';
import { registerWebSocket } from './websocket/index.js';
import { registerErrorHandler } from './middleware/error.middleware.js';
import { logger, requestLogger } from './utils/logger.js';

/**
 * Build the Fastify application
 */
export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: requestLogger,
    genReqId: () => `req-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
    trustProxy: true,
    disableRequestLogging: false,
  });

  // Register error handler
  registerErrorHandler(app);

  // Security headers with helmet
  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'https:'],
        connectSrc: ["'self'", 'wss:', 'https:'],
      },
    },
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  });

  // CORS configuration
  await app.register(cors, {
    origin: config.cors.origin.split(',').map((o) => o.trim()),
    credentials: config.cors.credentials,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
    exposedHeaders: ['X-Request-ID'],
    maxAge: 86400,
  });

  // Rate limiting
  await app.register(rateLimit, {
    max: config.rateLimit.max,
    timeWindow: config.rateLimit.timeWindow,
    keyGenerator: (request) => {
      // Use user ID if authenticated, otherwise IP
      return request.headers['x-user-id'] as string ?? request.ip;
    },
    errorResponseBuilder: (_request, context) => ({
      error: {
        code: 'RATE_LIMITED',
        message: `Rate limit exceeded. Try again in ${Math.ceil(context.ttl / 1000)} seconds.`,
      },
    }),
    addHeadersOnExceeding: {
      'x-ratelimit-limit': true,
      'x-ratelimit-remaining': true,
      'x-ratelimit-reset': true,
    },
    addHeaders: {
      'x-ratelimit-limit': true,
      'x-ratelimit-remaining': true,
      'x-ratelimit-reset': true,
      'retry-after': true,
    },
  });

  // WebSocket support
  await app.register(websocket, {
    options: {
      maxPayload: 1048576, // 1MB max message size
      clientTracking: true,
    },
  });

  // Multipart file upload support
  await app.register(multipart, {
    limits: {
      fileSize: 25 * 1024 * 1024, // 25MB max file size
      files: 1, // Max 1 file per request
    },
  });

  // Register WebSocket routes
  await registerWebSocket(app);

  // Register API routes
  await registerRoutes(app);

  // Request logging hook
  app.addHook('onRequest', async (request, _reply) => {
    request.log.info({
      method: request.method,
      url: request.url,
    }, 'Incoming request');
  });

  // Response logging hook
  app.addHook('onResponse', async (request, reply) => {
    request.log.info({
      method: request.method,
      url: request.url,
      statusCode: reply.statusCode,
      responseTime: reply.elapsedTime,
    }, 'Request completed');
  });

  // Graceful shutdown hook
  app.addHook('onClose', async (_instance) => {
    logger.info('Server shutting down...');
  });

  return app;
}

export default buildApp;
