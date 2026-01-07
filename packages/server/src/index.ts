/**
 * ASH Server Entry Point
 *
 * Starts the Fastify server with all configurations.
 */

import { buildApp } from './app.js';
import { config, isDevelopment } from './config/index.js';
import { initializeDatabase, closeDatabase } from './config/database.js';
import { verifyOpenAIConnection } from './config/openai.js';
import { initializeToolSystem } from './tools/index.js';
import { logger } from './utils/logger.js';

/**
 * Graceful shutdown handler
 */
async function gracefulShutdown(signal: string, app: Awaited<ReturnType<typeof buildApp>>): Promise<void> {
  logger.info({ signal }, 'Received shutdown signal');

  try {
    // Close the Fastify server
    await app.close();
    logger.info('HTTP server closed');

    // Close database connections
    await closeDatabase();

    logger.info('Graceful shutdown completed');
    process.exit(0);
  } catch (error) {
    logger.error({ error }, 'Error during shutdown');
    process.exit(1);
  }
}

/**
 * Main function to start the server
 */
async function main(): Promise<void> {
  logger.info({
    nodeEnv: config.server.nodeEnv,
    nodeVersion: process.version,
  }, 'Starting ASH server...');

  try {
    // Initialize database
    await initializeDatabase();

    // Initialize tool system (register all builtin tools)
    await initializeToolSystem();
    logger.info('Tool system initialized');

    // Verify OpenAI connection (non-blocking)
    verifyOpenAIConnection().catch((error) => {
      logger.warn({ error }, 'OpenAI connection check failed - API may be unavailable');
    });

    // Build the application
    const app = await buildApp();

    // Register shutdown handlers
    const signals: NodeJS.Signals[] = ['SIGTERM', 'SIGINT', 'SIGQUIT'];
    for (const signal of signals) {
      process.on(signal, () => gracefulShutdown(signal, app));
    }

    // Handle uncaught exceptions
    process.on('uncaughtException', (error) => {
      logger.fatal({ error }, 'Uncaught exception');
      process.exit(1);
    });

    // Handle unhandled promise rejections
    process.on('unhandledRejection', (reason, promise) => {
      logger.error({ reason, promise }, 'Unhandled promise rejection');
    });

    // Start the server
    const address = await app.listen({
      host: config.server.host,
      port: config.server.port,
    });

    logger.info({
      address,
      host: config.server.host,
      port: config.server.port,
      environment: config.server.nodeEnv,
    }, 'ASH server is running');

    if (isDevelopment) {
      logger.info({
        api: `http://localhost:${config.server.port}/api/v1`,
        health: `http://localhost:${config.server.port}/health`,
        websocket: `ws://localhost:${config.server.port}/ws`,
      }, 'Development endpoints');
    }
  } catch (error) {
    logger.fatal({ error }, 'Failed to start server');
    process.exit(1);
  }
}

// Start the server
main();
