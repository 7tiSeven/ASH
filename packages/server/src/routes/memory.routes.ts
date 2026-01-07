/**
 * Memory Routes
 *
 * CRUD operations and semantic search for memories.
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import {
  type Memory,
  type MemorySearchQuery,
  type CreateMemoryInput,
  type UpdateMemoryInput,
  CreateMemoryInputSchema,
  UpdateMemoryInputSchema,
  MemorySearchQuerySchema,
  MemoryTypeSchema,
  MemoryImportanceSchema,
} from '@ash/shared';
import { query, vectorSearch, transaction } from '../config/database.js';
import { generateEmbedding, EMBEDDING_DIMENSIONS } from '../services/ai/embedding.service.js';
import { NotFoundError, ValidationError } from '../middleware/error.middleware.js';
import { logger } from '../utils/logger.js';

/**
 * Request params with memory ID
 */
const MemoryIdParams = z.object({
  id: z.string().uuid(),
});

/**
 * Register memory routes
 */
export async function registerMemoryRoutes(app: FastifyInstance): Promise<void> {
  /**
   * Create a new memory
   */
  app.post('/memories', async (request: FastifyRequest, reply: FastifyReply) => {
    const body = CreateMemoryInputSchema.parse(request.body);

    // Generate embedding for the memory content
    const embeddingResult = await generateEmbedding(body.content);

    const id = uuidv4();
    const now = new Date().toISOString();

    const memory: Memory = {
      id,
      userId: body.userId,
      type: body.type,
      content: body.content,
      summary: body.summary,
      importance: body.importance ?? 'medium',
      status: 'active',
      source: body.source,
      embedding: {
        model: embeddingResult.model,
        vector: embeddingResult.embedding,
        dimensions: embeddingResult.dimensions,
      },
      metadata: {
        accessCount: 0,
        reinforcementCount: 0,
        contradictionCount: 0,
        tags: body.tags,
      },
      expiresAt: body.expiresAt,
      createdAt: now,
      updatedAt: now,
    };

    // Insert into database
    const vectorStr = `[${embeddingResult.embedding.join(',')}]`;
    await query(
      `INSERT INTO memories (
        id, user_id, type, content, summary, importance, status,
        source, embedding, metadata, expires_at, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::vector, $10, $11, $12, $13)`,
      [
        memory.id,
        memory.userId,
        memory.type,
        memory.content,
        memory.summary,
        memory.importance,
        memory.status,
        JSON.stringify(memory.source),
        vectorStr,
        JSON.stringify(memory.metadata),
        memory.expiresAt,
        memory.createdAt,
        memory.updatedAt,
      ]
    );

    logger.info({ memoryId: id, userId: body.userId }, 'Memory created');
    return reply.status(201).send(memory);
  });

  /**
   * Get a memory by ID
   */
  app.get('/memories/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = MemoryIdParams.parse(request.params);

    const result = await query<{
      id: string;
      user_id: string;
      type: string;
      content: string;
      summary: string | null;
      importance: string;
      status: string;
      source: object;
      metadata: object;
      expires_at: string | null;
      created_at: string;
      updated_at: string;
    }>(
      `SELECT id, user_id, type, content, summary, importance, status,
              source, metadata, expires_at, created_at, updated_at
       FROM memories WHERE id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      throw new NotFoundError('Memory', id);
    }

    const row = result.rows[0];
    const memory: Omit<Memory, 'embedding'> = {
      id: row.id,
      userId: row.user_id,
      type: row.type as Memory['type'],
      content: row.content,
      summary: row.summary ?? undefined,
      importance: row.importance as Memory['importance'],
      status: row.status as Memory['status'],
      source: row.source as Memory['source'],
      metadata: row.metadata as Memory['metadata'],
      expiresAt: row.expires_at ?? undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };

    // Update access count
    await query(
      `UPDATE memories SET
        metadata = jsonb_set(metadata, '{accessCount}', ((metadata->>'accessCount')::int + 1)::text::jsonb),
        metadata = jsonb_set(metadata, '{lastAccessedAt}', to_jsonb($2::text))
       WHERE id = $1`,
      [id, new Date().toISOString()]
    );

    return reply.send(memory);
  });

  /**
   * Update a memory
   */
  app.patch('/memories/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = MemoryIdParams.parse(request.params);
    const updates = UpdateMemoryInputSchema.parse(request.body);

    // Check if memory exists
    const existing = await query(
      'SELECT id, content FROM memories WHERE id = $1',
      [id]
    );

    if (existing.rows.length === 0) {
      throw new NotFoundError('Memory', id);
    }

    const now = new Date().toISOString();
    const setClauses: string[] = ['updated_at = $2'];
    const values: unknown[] = [id, now];
    let paramIndex = 3;

    // Build dynamic update
    if (updates.content !== undefined) {
      // Regenerate embedding if content changed
      const embeddingResult = await generateEmbedding(updates.content);
      const vectorStr = `[${embeddingResult.embedding.join(',')}]`;
      setClauses.push(`content = $${paramIndex}`);
      values.push(updates.content);
      paramIndex++;
      setClauses.push(`embedding = $${paramIndex}::vector`);
      values.push(vectorStr);
      paramIndex++;
    }

    if (updates.summary !== undefined) {
      setClauses.push(`summary = $${paramIndex}`);
      values.push(updates.summary);
      paramIndex++;
    }

    if (updates.importance !== undefined) {
      setClauses.push(`importance = $${paramIndex}`);
      values.push(updates.importance);
      paramIndex++;
    }

    if (updates.status !== undefined) {
      setClauses.push(`status = $${paramIndex}`);
      values.push(updates.status);
      paramIndex++;
    }

    if (updates.tags !== undefined) {
      setClauses.push(`metadata = jsonb_set(metadata, '{tags}', $${paramIndex}::jsonb)`);
      values.push(JSON.stringify(updates.tags));
      paramIndex++;
    }

    if (updates.expiresAt !== undefined) {
      setClauses.push(`expires_at = $${paramIndex}`);
      values.push(updates.expiresAt);
      paramIndex++;
    }

    const sql = `UPDATE memories SET ${setClauses.join(', ')} WHERE id = $1 RETURNING *`;
    const result = await query(sql, values);

    logger.info({ memoryId: id }, 'Memory updated');
    return reply.send(result.rows[0]);
  });

  /**
   * Delete a memory
   */
  app.delete('/memories/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = MemoryIdParams.parse(request.params);

    const result = await query(
      'DELETE FROM memories WHERE id = $1 RETURNING id',
      [id]
    );

    if (result.rows.length === 0) {
      throw new NotFoundError('Memory', id);
    }

    logger.info({ memoryId: id }, 'Memory deleted');
    return reply.status(204).send();
  });

  /**
   * Search memories semantically
   */
  app.post('/memories/search', async (request: FastifyRequest, reply: FastifyReply) => {
    const searchQuery = MemorySearchQuerySchema.parse(request.body);

    // If no query text, return recent memories
    if (!searchQuery.query) {
      const result = await query<{
        id: string;
        user_id: string;
        type: string;
        content: string;
        summary: string | null;
        importance: string;
        status: string;
        source: object;
        metadata: object;
        created_at: string;
        updated_at: string;
      }>(
        `SELECT id, user_id, type, content, summary, importance, status,
                source, metadata, created_at, updated_at
         FROM memories
         WHERE user_id = $1
           AND status = 'active'
         ORDER BY created_at DESC
         LIMIT $2 OFFSET $3`,
        [searchQuery.userId, searchQuery.limit, searchQuery.offset]
      );

      return reply.send({
        results: result.rows.map((row) => ({
          memory: {
            id: row.id,
            userId: row.user_id,
            type: row.type,
            content: row.content,
            summary: row.summary,
            importance: row.importance,
            status: row.status,
            source: row.source,
            metadata: row.metadata,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
          },
          score: 1.0,
          matchType: 'exact' as const,
        })),
        total: result.rows.length,
      });
    }

    // Generate embedding for search query
    const embeddingResult = await generateEmbedding(searchQuery.query);
    const vectorStr = `[${embeddingResult.embedding.join(',')}]`;

    // Build where clause
    const conditions: string[] = ['user_id = $1'];
    const params: unknown[] = [searchQuery.userId];
    let paramIndex = 2;

    if (!searchQuery.includeArchived) {
      conditions.push("status = 'active'");
    }

    if (searchQuery.types && searchQuery.types.length > 0) {
      conditions.push(`type = ANY($${paramIndex})`);
      params.push(searchQuery.types);
      paramIndex++;
    }

    if (searchQuery.importance && searchQuery.importance.length > 0) {
      conditions.push(`importance = ANY($${paramIndex})`);
      params.push(searchQuery.importance);
      paramIndex++;
    }

    // Vector similarity search
    const sql = `
      SELECT id, user_id, type, content, summary, importance, status,
             source, metadata, created_at, updated_at,
             1 - (embedding <=> $${paramIndex}::vector) as similarity
      FROM memories
      WHERE ${conditions.join(' AND ')}
        AND 1 - (embedding <=> $${paramIndex}::vector) >= $${paramIndex + 1}
      ORDER BY embedding <=> $${paramIndex}::vector
      LIMIT $${paramIndex + 2}
      OFFSET $${paramIndex + 3}
    `;

    params.push(vectorStr, searchQuery.minScore, searchQuery.limit, searchQuery.offset);

    const result = await query<{
      id: string;
      user_id: string;
      type: string;
      content: string;
      summary: string | null;
      importance: string;
      status: string;
      source: object;
      metadata: object;
      created_at: string;
      updated_at: string;
      similarity: number;
    }>(sql, params);

    const searchResults = result.rows.map((row) => ({
      memory: {
        id: row.id,
        userId: row.user_id,
        type: row.type,
        content: row.content,
        summary: row.summary,
        importance: row.importance,
        status: row.status,
        source: row.source,
        metadata: row.metadata,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      },
      score: row.similarity,
      matchType: 'semantic' as const,
    }));

    logger.debug({
      userId: searchQuery.userId,
      query: searchQuery.query,
      resultCount: searchResults.length,
    }, 'Memory search completed');

    return reply.send({
      results: searchResults,
      total: searchResults.length,
    });
  });

  /**
   * List memories for a user
   */
  app.get('/memories', async (request: FastifyRequest, reply: FastifyReply) => {
    const queryParams = z.object({
      userId: z.string().uuid(),
      type: MemoryTypeSchema.optional(),
      importance: MemoryImportanceSchema.optional(),
      limit: z.coerce.number().min(1).max(100).default(20),
      offset: z.coerce.number().min(0).default(0),
    }).parse(request.query);

    const conditions: string[] = ['user_id = $1', "status = 'active'"];
    const params: unknown[] = [queryParams.userId];
    let paramIndex = 2;

    if (queryParams.type) {
      conditions.push(`type = $${paramIndex}`);
      params.push(queryParams.type);
      paramIndex++;
    }

    if (queryParams.importance) {
      conditions.push(`importance = $${paramIndex}`);
      params.push(queryParams.importance);
      paramIndex++;
    }

    const result = await query<{
      id: string;
      user_id: string;
      type: string;
      content: string;
      summary: string | null;
      importance: string;
      status: string;
      source: object;
      metadata: object;
      created_at: string;
      updated_at: string;
    }>(
      `SELECT id, user_id, type, content, summary, importance, status,
              source, metadata, created_at, updated_at
       FROM memories
       WHERE ${conditions.join(' AND ')}
       ORDER BY importance DESC, created_at DESC
       LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
      [...params, queryParams.limit, queryParams.offset]
    );

    // Get total count
    const countResult = await query<{ count: string }>(
      `SELECT COUNT(*) as count FROM memories WHERE ${conditions.join(' AND ')}`,
      params
    );

    return reply.send({
      memories: result.rows.map((row) => ({
        id: row.id,
        userId: row.user_id,
        type: row.type,
        content: row.content,
        summary: row.summary,
        importance: row.importance,
        status: row.status,
        source: row.source,
        metadata: row.metadata,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      })),
      total: parseInt(countResult.rows[0].count, 10),
      limit: queryParams.limit,
      offset: queryParams.offset,
    });
  });

  logger.info('Memory routes registered');
}

export default registerMemoryRoutes;
