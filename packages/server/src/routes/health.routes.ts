/**
 * Health Check Routes
 *
 * Provides health and readiness endpoints for the server.
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { pool } from '../config/database.js';
import { verifyOpenAIConnection } from '../config/openai.js';
import { logger } from '../utils/logger.js';

/**
 * Health status response
 */
interface HealthStatus {
  status: 'healthy' | 'unhealthy' | 'degraded';
  timestamp: string;
  version: string;
  uptime: number;
  checks: {
    database: CheckResult;
    openai: CheckResult;
  };
}

/**
 * Individual check result
 */
interface CheckResult {
  status: 'pass' | 'fail' | 'warn';
  latencyMs?: number;
  message?: string;
}

/**
 * Check database connectivity
 */
async function checkDatabase(): Promise<CheckResult> {
  const start = Date.now();
  try {
    const client = await pool.connect();
    await client.query('SELECT 1');
    client.release();
    return {
      status: 'pass',
      latencyMs: Date.now() - start,
    };
  } catch (error) {
    return {
      status: 'fail',
      latencyMs: Date.now() - start,
      message: error instanceof Error ? error.message : 'Database connection failed',
    };
  }
}

/**
 * Check OpenAI connectivity
 */
async function checkOpenAI(): Promise<CheckResult> {
  const start = Date.now();
  try {
    const connected = await verifyOpenAIConnection();
    return {
      status: connected ? 'pass' : 'warn',
      latencyMs: Date.now() - start,
      message: connected ? undefined : 'OpenAI connection may be degraded',
    };
  } catch (error) {
    return {
      status: 'fail',
      latencyMs: Date.now() - start,
      message: error instanceof Error ? error.message : 'OpenAI connection failed',
    };
  }
}

/**
 * Register health routes
 */
export async function registerHealthRoutes(app: FastifyInstance): Promise<void> {
  // Simple liveness probe
  app.get('/health', async (_request: FastifyRequest, reply: FastifyReply) => {
    return reply.send({ status: 'ok' });
  });

  // Detailed readiness probe
  app.get('/health/ready', async (_request: FastifyRequest, reply: FastifyReply) => {
    const [dbCheck, openaiCheck] = await Promise.all([
      checkDatabase(),
      checkOpenAI(),
    ]);

    const checks = {
      database: dbCheck,
      openai: openaiCheck,
    };

    // Determine overall status
    let status: 'healthy' | 'unhealthy' | 'degraded' = 'healthy';
    if (dbCheck.status === 'fail') {
      status = 'unhealthy';
    } else if (openaiCheck.status === 'fail' || openaiCheck.status === 'warn') {
      status = 'degraded';
    }

    const health: HealthStatus = {
      status,
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version ?? '0.1.0',
      uptime: process.uptime(),
      checks,
    };

    const statusCode = status === 'unhealthy' ? 503 : 200;
    return reply.status(statusCode).send(health);
  });

  // Database-specific health check
  app.get('/health/db', async (_request: FastifyRequest, reply: FastifyReply) => {
    const check = await checkDatabase();
    const statusCode = check.status === 'pass' ? 200 : 503;
    return reply.status(statusCode).send(check);
  });

  // OpenAI-specific health check
  app.get('/health/ai', async (_request: FastifyRequest, reply: FastifyReply) => {
    const check = await checkOpenAI();
    const statusCode = check.status === 'pass' ? 200 : 503;
    return reply.status(statusCode).send(check);
  });

  logger.info('Health routes registered');
}

export default registerHealthRoutes;
