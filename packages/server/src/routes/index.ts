/**
 * Route Registration
 *
 * Registers all API routes with the Fastify application.
 */

import type { FastifyInstance } from 'fastify';
import { registerHealthRoutes } from './health.routes.js';
import { registerChatRoutes } from './chat.routes.js';
import { registerMemoryRoutes } from './memory.routes.js';
import { registerVoiceRoutes } from './voice.routes.js';
import { logger } from '../utils/logger.js';
import { API_CONFIG } from '@ash/shared';

/**
 * Register all routes with optional API version prefix
 */
export async function registerRoutes(app: FastifyInstance): Promise<void> {
  const apiPrefix = `/api/${API_CONFIG.VERSION}`;

  // Health routes (no prefix - should be at root for probes)
  await app.register(async (instance) => {
    await registerHealthRoutes(instance);
  });

  // API routes with version prefix
  await app.register(
    async (instance) => {
      // Chat and conversation routes
      await registerChatRoutes(instance);

      // Memory routes
      await registerMemoryRoutes(instance);

      // Voice routes
      await registerVoiceRoutes(instance);
    },
    { prefix: apiPrefix }
  );

  logger.info({ apiPrefix }, 'All routes registered');
}

export default registerRoutes;
