/**
 * Server Configuration
 *
 * Loads and validates configuration from environment variables.
 */

import { z } from 'zod';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

/**
 * Configuration schema with validation
 */
const ConfigSchema = z.object({
  // Server
  server: z.object({
    host: z.string().default('0.0.0.0'),
    port: z.coerce.number().default(3001),
    nodeEnv: z.enum(['development', 'production', 'test']).default('development'),
  }),

  // Database
  database: z.object({
    host: z.string().default('localhost'),
    port: z.coerce.number().default(5432),
    name: z.string().default('ash'),
    user: z.string().default('ash'),
    password: z.string().default(''),
    ssl: z.coerce.boolean().default(false),
    poolMin: z.coerce.number().default(2),
    poolMax: z.coerce.number().default(10),
  }),

  // Redis
  redis: z.object({
    host: z.string().default('localhost'),
    port: z.coerce.number().default(6379),
    password: z.string().optional(),
    db: z.coerce.number().default(0),
  }),

  // OpenAI
  openai: z.object({
    // API key is optional in development - will use mock responses
    apiKey: z.string().default('sk-dev-placeholder'),
    organization: z.string().optional(),
    model: z.string().default('gpt-4o'),
    embeddingModel: z.string().default('text-embedding-ada-002'),
    maxTokens: z.coerce.number().default(4096),
    temperature: z.coerce.number().default(0.7),
  }),

  // Qdrant Vector Database
  qdrant: z.object({
    host: z.string().default('localhost'),
    port: z.coerce.number().default(6333),
    apiKey: z.string().optional(),
    collectionName: z.string().default('ash_memories'),
  }),

  // CORS
  cors: z.object({
    origin: z.string().default('http://localhost:3000'),
    credentials: z.coerce.boolean().default(true),
  }),

  // Rate Limiting
  rateLimit: z.object({
    max: z.coerce.number().default(100),
    timeWindow: z.string().default('1 minute'),
  }),

  // Logging
  logging: z.object({
    level: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  }),
});

export type Config = z.infer<typeof ConfigSchema>;

/**
 * Build configuration from environment variables
 */
function buildConfig(): Config {
  const rawConfig = {
    server: {
      host: process.env.HOST,
      port: process.env.PORT,
      nodeEnv: process.env.NODE_ENV,
    },
    database: {
      host: process.env.DB_HOST,
      port: process.env.DB_PORT,
      name: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      ssl: process.env.DB_SSL,
      poolMin: process.env.DB_POOL_MIN,
      poolMax: process.env.DB_POOL_MAX,
    },
    redis: {
      host: process.env.REDIS_HOST,
      port: process.env.REDIS_PORT,
      password: process.env.REDIS_PASSWORD,
      db: process.env.REDIS_DB,
    },
    openai: {
      apiKey: process.env.OPENAI_API_KEY,
      organization: process.env.OPENAI_ORGANIZATION,
      model: process.env.OPENAI_MODEL,
      embeddingModel: process.env.OPENAI_EMBEDDING_MODEL,
      maxTokens: process.env.OPENAI_MAX_TOKENS,
      temperature: process.env.OPENAI_TEMPERATURE,
    },
    qdrant: {
      host: process.env.QDRANT_HOST,
      port: process.env.QDRANT_PORT,
      apiKey: process.env.QDRANT_API_KEY,
      collectionName: process.env.QDRANT_COLLECTION_NAME,
    },
    cors: {
      origin: process.env.CORS_ORIGIN,
      credentials: process.env.CORS_CREDENTIALS,
    },
    rateLimit: {
      max: process.env.RATE_LIMIT_MAX,
      timeWindow: process.env.RATE_LIMIT_TIME_WINDOW,
    },
    logging: {
      level: process.env.LOG_LEVEL,
    },
  };

  const result = ConfigSchema.safeParse(rawConfig);

  if (!result.success) {
    console.error('Configuration validation failed:');
    console.error(result.error.format());
    throw new Error('Invalid configuration');
  }

  return result.data;
}

/**
 * Validated configuration object
 */
export const config = buildConfig();

/**
 * Check if running in development mode
 */
export const isDevelopment = config.server.nodeEnv === 'development';

/**
 * Check if running in production mode
 */
export const isProduction = config.server.nodeEnv === 'production';

/**
 * Check if running in test mode
 */
export const isTest = config.server.nodeEnv === 'test';

export default config;
