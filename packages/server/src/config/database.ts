/**
 * PostgreSQL Database Configuration
 *
 * Provides connection pool with pgvector support for semantic search.
 */

import pg from 'pg';
import { config } from './index.js';
import { logger } from '../utils/logger.js';

const { Pool } = pg;

/**
 * PostgreSQL connection pool
 */
export const pool = new Pool({
  host: config.database.host,
  port: config.database.port,
  database: config.database.name,
  user: config.database.user,
  password: config.database.password,
  ssl: config.database.ssl ? { rejectUnauthorized: false } : false,
  min: config.database.poolMin,
  max: config.database.poolMax,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

/**
 * Initialize database connection and verify pgvector extension
 */
export async function initializeDatabase(): Promise<void> {
  const client = await pool.connect();

  try {
    logger.info('Connecting to PostgreSQL database...');

    // Test connection
    const result = await client.query('SELECT NOW()');
    logger.info({ timestamp: result.rows[0].now }, 'Database connection established');

    // Check for pgvector extension
    const vectorCheck = await client.query(`
      SELECT EXISTS (
        SELECT 1 FROM pg_extension WHERE extname = 'vector'
      ) as has_vector
    `);

    if (vectorCheck.rows[0].has_vector) {
      logger.info('pgvector extension is available');
    } else {
      logger.warn('pgvector extension not found - attempting to create');
      try {
        await client.query('CREATE EXTENSION IF NOT EXISTS vector');
        logger.info('pgvector extension created successfully');
      } catch (err) {
        logger.error({ err }, 'Failed to create pgvector extension');
        throw err;
      }
    }
  } finally {
    client.release();
  }
}

/**
 * Close database pool
 */
export async function closeDatabase(): Promise<void> {
  logger.info('Closing database connection pool...');
  await pool.end();
  logger.info('Database connection pool closed');
}

/**
 * Execute a query with automatic client management
 */
export async function query<T = unknown>(
  text: string,
  params?: unknown[]
): Promise<pg.QueryResult<T>> {
  const start = Date.now();
  const result = await pool.query<T>(text, params);
  const duration = Date.now() - start;

  logger.debug({
    query: text.substring(0, 100),
    duration,
    rowCount: result.rowCount,
  }, 'Executed query');

  return result;
}

/**
 * Execute a transaction with automatic rollback on error
 */
export async function transaction<T>(
  callback: (client: pg.PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Vector similarity search using pgvector
 * Uses cosine distance for semantic similarity
 */
export async function vectorSearch<T>(
  table: string,
  vectorColumn: string,
  embedding: number[],
  limit: number = 10,
  whereClause?: string,
  whereParams?: unknown[]
): Promise<Array<T & { similarity: number }>> {
  const vectorStr = `[${embedding.join(',')}]`;
  const baseParams = whereParams ?? [];
  const paramOffset = baseParams.length;

  const whereCondition = whereClause ? `WHERE ${whereClause}` : '';

  const sql = `
    SELECT *,
           1 - (${vectorColumn} <=> $${paramOffset + 1}::vector) as similarity
    FROM ${table}
    ${whereCondition}
    ORDER BY ${vectorColumn} <=> $${paramOffset + 1}::vector
    LIMIT $${paramOffset + 2}
  `;

  const result = await query<T & { similarity: number }>(
    sql,
    [...baseParams, vectorStr, limit]
  );

  return result.rows;
}

/**
 * Upsert with vector embedding
 */
export async function upsertWithVector(
  table: string,
  data: Record<string, unknown>,
  vectorColumn: string,
  embedding: number[],
  conflictColumn: string = 'id'
): Promise<pg.QueryResult> {
  const columns = Object.keys(data);
  const values = Object.values(data);
  const vectorStr = `[${embedding.join(',')}]`;

  const placeholders = columns.map((_, i) => `$${i + 1}`);
  placeholders.push(`$${columns.length + 1}::vector`);

  const updateSet = columns
    .filter((col) => col !== conflictColumn)
    .map((col) => `${col} = EXCLUDED.${col}`)
    .join(', ');

  const sql = `
    INSERT INTO ${table} (${columns.join(', ')}, ${vectorColumn})
    VALUES (${placeholders.join(', ')})
    ON CONFLICT (${conflictColumn})
    DO UPDATE SET ${updateSet}, ${vectorColumn} = EXCLUDED.${vectorColumn}
    RETURNING *
  `;

  return query(sql, [...values, vectorStr]);
}

export default pool;
