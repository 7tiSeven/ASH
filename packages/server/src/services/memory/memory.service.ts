/**
 * Memory Service
 *
 * Core memory service for ASH that manages storage, retrieval, and extraction
 * of memories from conversations. Uses pgvector for semantic search.
 */

import { v4 as uuidv4 } from 'uuid';
import {
  generateEmbedding,
  EMBEDDING_MODEL,
  EMBEDDING_DIMENSIONS,
} from '../ai/embedding.service.js';
import { createChatCompletion } from '../ai/openai.service.js';
import { logger } from '../../utils/logger.js';
import type {
  Memory,
  MemoryType,
  MemoryImportance,
  MemoryStatus,
  MemorySearchResult,
  CreateMemoryInput,
  UpdateMemoryInput,
  MemoryExtractionResult,
  Message,
} from '@ash/shared';

/**
 * Memory search options
 */
export interface MemorySearchOptions {
  types?: MemoryType[];
  importance?: MemoryImportance[];
  tags?: string[];
  limit?: number;
  offset?: number;
  includeArchived?: boolean;
  minScore?: number;
  dateFrom?: Date;
  dateTo?: Date;
}

/**
 * Memory filter options for getMemories
 */
export interface MemoryFilterOptions {
  types?: MemoryType[];
  importance?: MemoryImportance[];
  status?: MemoryStatus[];
  tags?: string[];
  limit?: number;
  offset?: number;
  dateFrom?: Date;
  dateTo?: Date;
  sortBy?: 'createdAt' | 'updatedAt' | 'importance' | 'accessCount';
  sortOrder?: 'asc' | 'desc';
}

/**
 * Extracted memory from conversation analysis
 */
interface ExtractedMemory {
  type: MemoryType;
  content: string;
  importance: number;
  confidence: number;
  tags?: string[];
  temporalContext?: string;
}

/**
 * In-memory storage for development (replace with PostgreSQL + pgvector in production)
 */
const memoryStore = new Map<string, Memory>();

/**
 * Create a new memory with embedding
 */
export async function createMemory(
  userId: string,
  content: string,
  type: MemoryType,
  metadata?: Partial<CreateMemoryInput>
): Promise<Memory> {
  const memoryLogger = logger.child({ service: 'memory', operation: 'create' });

  try {
    // Generate embedding for the memory content
    const embeddingResult = await generateEmbedding(content);

    const now = new Date().toISOString();
    const id = uuidv4();

    const memory: Memory = {
      id,
      userId,
      type,
      content,
      summary: metadata?.summary,
      importance: metadata?.importance ?? 'medium',
      status: 'active',
      source: metadata?.source ?? {
        extractedAt: now,
        extractionMethod: 'explicit',
        confidence: 1.0,
      },
      embedding: {
        model: embeddingResult.model,
        vector: embeddingResult.embedding,
        dimensions: embeddingResult.dimensions,
      },
      metadata: {
        accessCount: 0,
        reinforcementCount: 0,
        contradictionCount: 0,
        tags: metadata?.tags,
      },
      expiresAt: metadata?.expiresAt,
      createdAt: now,
      updatedAt: now,
    };

    // Store memory
    memoryStore.set(id, memory);

    memoryLogger.info({ memoryId: id, type, userId }, 'Memory created');

    return memory;
  } catch (error) {
    memoryLogger.error({ error, userId, type }, 'Failed to create memory');
    throw error;
  }
}

/**
 * Search memories using semantic similarity via pgvector
 */
export async function searchMemories(
  userId: string,
  query: string,
  options: MemorySearchOptions = {}
): Promise<MemorySearchResult[]> {
  const memoryLogger = logger.child({ service: 'memory', operation: 'search' });

  try {
    const {
      types,
      importance,
      tags,
      limit = 10,
      offset = 0,
      includeArchived = false,
      minScore = 0.5,
      dateFrom,
      dateTo,
    } = options;

    // Generate embedding for the query
    const queryEmbedding = await generateEmbedding(query);

    // Get all memories for user (in production, use pgvector similarity search)
    const userMemories = Array.from(memoryStore.values()).filter((m) => {
      if (m.userId !== userId) return false;
      if (!includeArchived && m.status !== 'active') return false;
      if (types && !types.includes(m.type)) return false;
      if (importance && !importance.includes(m.importance)) return false;
      if (tags && !tags.some((t) => m.metadata.tags?.includes(t))) return false;
      if (dateFrom && new Date(m.createdAt) < dateFrom) return false;
      if (dateTo && new Date(m.createdAt) > dateTo) return false;
      return true;
    });

    // Calculate cosine similarity for each memory
    const scoredMemories = userMemories
      .filter((m) => m.embedding)
      .map((memory) => {
        const score = cosineSimilarity(
          queryEmbedding.embedding,
          memory.embedding!.vector
        );
        return { memory, score };
      })
      .filter((item) => item.score >= minScore)
      .sort((a, b) => b.score - a.score)
      .slice(offset, offset + limit);

    // Update access counts and timestamps
    for (const { memory } of scoredMemories) {
      memory.metadata.accessCount++;
      memory.metadata.lastAccessedAt = new Date().toISOString();
      memoryStore.set(memory.id, memory);
    }

    const results: MemorySearchResult[] = scoredMemories.map(({ memory, score }) => ({
      memory,
      score,
      matchType: 'semantic',
    }));

    memoryLogger.debug({
      userId,
      query: query.substring(0, 100),
      resultsCount: results.length,
    }, 'Memory search completed');

    return results;
  } catch (error) {
    memoryLogger.error({ error, userId }, 'Failed to search memories');
    throw error;
  }
}

/**
 * Get memories by filters without semantic search
 */
export async function getMemories(
  userId: string,
  filters: MemoryFilterOptions = {}
): Promise<Memory[]> {
  const memoryLogger = logger.child({ service: 'memory', operation: 'get' });

  try {
    const {
      types,
      importance,
      status,
      tags,
      limit = 50,
      offset = 0,
      dateFrom,
      dateTo,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = filters;

    // Filter memories
    let memories = Array.from(memoryStore.values()).filter((m) => {
      if (m.userId !== userId) return false;
      if (types && !types.includes(m.type)) return false;
      if (importance && !importance.includes(m.importance)) return false;
      if (status && !status.includes(m.status)) return false;
      if (tags && !tags.some((t) => m.metadata.tags?.includes(t))) return false;
      if (dateFrom && new Date(m.createdAt) < dateFrom) return false;
      if (dateTo && new Date(m.createdAt) > dateTo) return false;
      return true;
    });

    // Sort memories
    memories.sort((a, b) => {
      let aVal: number | string;
      let bVal: number | string;

      switch (sortBy) {
        case 'updatedAt':
          aVal = a.updatedAt;
          bVal = b.updatedAt;
          break;
        case 'importance':
          const importanceOrder = { critical: 4, high: 3, medium: 2, low: 1 };
          aVal = importanceOrder[a.importance];
          bVal = importanceOrder[b.importance];
          break;
        case 'accessCount':
          aVal = a.metadata.accessCount;
          bVal = b.metadata.accessCount;
          break;
        default:
          aVal = a.createdAt;
          bVal = b.createdAt;
      }

      if (sortOrder === 'asc') {
        return aVal < bVal ? -1 : aVal > bVal ? 1 : 0;
      }
      return aVal > bVal ? -1 : aVal < bVal ? 1 : 0;
    });

    // Apply pagination
    memories = memories.slice(offset, offset + limit);

    memoryLogger.debug({
      userId,
      count: memories.length,
      filters: { types, importance, status },
    }, 'Memories retrieved');

    return memories;
  } catch (error) {
    memoryLogger.error({ error, userId }, 'Failed to get memories');
    throw error;
  }
}

/**
 * Update an existing memory
 */
export async function updateMemory(
  id: string,
  updates: UpdateMemoryInput
): Promise<Memory | null> {
  const memoryLogger = logger.child({ service: 'memory', operation: 'update' });

  try {
    const memory = memoryStore.get(id);
    if (!memory) {
      memoryLogger.warn({ memoryId: id }, 'Memory not found for update');
      return null;
    }

    const now = new Date().toISOString();

    // If content is being updated, regenerate embedding
    let newEmbedding = memory.embedding;
    if (updates.content && updates.content !== memory.content) {
      const embeddingResult = await generateEmbedding(updates.content);
      newEmbedding = {
        model: embeddingResult.model,
        vector: embeddingResult.embedding,
        dimensions: embeddingResult.dimensions,
      };
    }

    const updatedMemory: Memory = {
      ...memory,
      content: updates.content ?? memory.content,
      summary: updates.summary ?? memory.summary,
      importance: updates.importance ?? memory.importance,
      status: updates.status ?? memory.status,
      embedding: newEmbedding,
      metadata: {
        ...memory.metadata,
        tags: updates.tags ?? memory.metadata.tags,
      },
      expiresAt: updates.expiresAt !== undefined ? (updates.expiresAt ?? undefined) : memory.expiresAt,
      updatedAt: now,
    };

    memoryStore.set(id, updatedMemory);

    memoryLogger.info({ memoryId: id }, 'Memory updated');

    return updatedMemory;
  } catch (error) {
    memoryLogger.error({ error, memoryId: id }, 'Failed to update memory');
    throw error;
  }
}

/**
 * Delete a memory (soft delete by default)
 */
export async function deleteMemory(
  id: string,
  hardDelete: boolean = false
): Promise<boolean> {
  const memoryLogger = logger.child({ service: 'memory', operation: 'delete' });

  try {
    const memory = memoryStore.get(id);
    if (!memory) {
      memoryLogger.warn({ memoryId: id }, 'Memory not found for deletion');
      return false;
    }

    if (hardDelete) {
      memoryStore.delete(id);
      memoryLogger.info({ memoryId: id }, 'Memory hard deleted');
    } else {
      memory.status = 'deleted';
      memory.updatedAt = new Date().toISOString();
      memoryStore.set(id, memory);
      memoryLogger.info({ memoryId: id }, 'Memory soft deleted');
    }

    return true;
  } catch (error) {
    memoryLogger.error({ error, memoryId: id }, 'Failed to delete memory');
    throw error;
  }
}

/**
 * Extract memories from a conversation using OpenAI
 */
export async function extractMemoriesFromConversation(
  userId: string,
  messages: Message[],
  conversationId?: string
): Promise<MemoryExtractionResult> {
  const memoryLogger = logger.child({ service: 'memory', operation: 'extract' });

  try {
    if (messages.length === 0) {
      return {
        memoriesCreated: [],
        memoriesUpdated: [],
        memoriesDeprecated: [],
        extractionTimestamp: new Date().toISOString(),
      };
    }

    // Format conversation for analysis
    const conversationText = messages
      .map((m) => {
        const textContent = m.content
          .filter((c) => c.type === 'text')
          .map((c) => (c as { type: 'text'; text: string }).text)
          .join('\n');
        return `${m.role.toUpperCase()}: ${textContent}`;
      })
      .join('\n\n');

    // Use OpenAI to extract memories
    const extractionPrompt = `Analyze the following conversation and extract important information that should be remembered about the user. Focus on:
- Facts (personal information, occupation, location, etc.)
- Preferences (likes, dislikes, communication style)
- Experiences (past events, stories shared)
- Relationships (mentions of family, friends, colleagues)
- Skills (abilities, expertise, knowledge areas)
- Context (ongoing projects, current situations)
- Instructions (how the user wants to be helped)

For each piece of information, provide:
- type: one of [fact, preference, experience, relationship, skill, context, instruction]
- content: the memory content as a clear statement
- importance: a score from 0 to 1 (1 being most important)
- confidence: how confident you are this is accurate (0 to 1)
- tags: relevant tags for categorization
- temporalContext: any time-related context (optional)

Respond with a JSON array of extracted memories. Only extract genuinely important information, not trivial conversation details.

Conversation:
${conversationText}`;

    const response = await createChatCompletion({
      messages: [
        {
          role: 'system',
          content: 'You are a memory extraction assistant. Extract important user information from conversations. Respond only with valid JSON.',
        },
        {
          role: 'user',
          content: extractionPrompt,
        },
      ],
      responseFormat: { type: 'json_object' },
      temperature: 0.3,
      maxTokens: 2000,
    });

    const responseContent = response.choices[0]?.message.content ?? '{"memories": []}';
    let extractedMemories: ExtractedMemory[] = [];

    try {
      const parsed = JSON.parse(responseContent);
      extractedMemories = Array.isArray(parsed) ? parsed : (parsed.memories ?? []);
    } catch {
      memoryLogger.warn('Failed to parse memory extraction response');
      extractedMemories = [];
    }

    const memoriesCreated: Memory[] = [];
    const memoriesUpdated: Memory[] = [];
    const memoriesDeprecated: string[] = [];

    const now = new Date().toISOString();

    for (const extracted of extractedMemories) {
      // Skip low-confidence extractions
      if (extracted.confidence < 0.5) continue;

      // Check for existing similar memories
      const existingMemories = await searchMemories(userId, extracted.content, {
        types: [extracted.type],
        minScore: 0.85,
        limit: 5,
      });

      // Map importance score to MemoryImportance enum
      const importanceLevel: MemoryImportance =
        extracted.importance >= 0.9 ? 'critical' :
        extracted.importance >= 0.7 ? 'high' :
        extracted.importance >= 0.4 ? 'medium' : 'low';

      if (existingMemories.length > 0) {
        // Update existing memory with reinforcement
        const existing = existingMemories[0].memory;
        existing.metadata.reinforcementCount++;
        existing.updatedAt = now;
        memoryStore.set(existing.id, existing);
        memoriesUpdated.push(existing);
      } else {
        // Create new memory
        const memory = await createMemory(userId, extracted.content, extracted.type, {
          importance: importanceLevel,
          tags: extracted.tags,
          source: {
            conversationId,
            extractedAt: now,
            extractionMethod: 'inferred',
            confidence: extracted.confidence,
          },
        });

        memoriesCreated.push(memory);
      }
    }

    memoryLogger.info({
      userId,
      created: memoriesCreated.length,
      updated: memoriesUpdated.length,
      deprecated: memoriesDeprecated.length,
    }, 'Memory extraction completed');

    return {
      memoriesCreated,
      memoriesUpdated,
      memoriesDeprecated,
      extractionTimestamp: now,
    };
  } catch (error) {
    memoryLogger.error({ error, userId }, 'Failed to extract memories from conversation');
    throw error;
  }
}

/**
 * Decay unused memories over time
 * Call this periodically to reduce importance of stale memories
 */
export async function decayUnusedMemories(
  userId: string,
  decayDays: number = 30,
  decayFactor: number = 0.9
): Promise<number> {
  const memoryLogger = logger.child({ service: 'memory', operation: 'decay' });

  try {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - decayDays);

    let decayedCount = 0;
    const importanceOrder: MemoryImportance[] = ['critical', 'high', 'medium', 'low'];

    for (const memory of memoryStore.values()) {
      if (memory.userId !== userId) continue;
      if (memory.status !== 'active') continue;
      if (memory.importance === 'critical') continue; // Never decay critical memories

      const lastAccessed = memory.metadata.lastAccessedAt
        ? new Date(memory.metadata.lastAccessedAt)
        : new Date(memory.createdAt);

      if (lastAccessed < cutoffDate) {
        // Decrease importance level
        const currentIndex = importanceOrder.indexOf(memory.importance);
        if (currentIndex < importanceOrder.length - 1) {
          memory.importance = importanceOrder[currentIndex + 1];
          memory.updatedAt = new Date().toISOString();
          memoryStore.set(memory.id, memory);
          decayedCount++;
        }
      }
    }

    memoryLogger.info({ userId, decayedCount }, 'Memory decay completed');

    return decayedCount;
  } catch (error) {
    memoryLogger.error({ error, userId }, 'Failed to decay memories');
    throw error;
  }
}

/**
 * Get memory by ID
 */
export async function getMemoryById(id: string): Promise<Memory | null> {
  return memoryStore.get(id) ?? null;
}

/**
 * Calculate cosine similarity between two vectors
 */
function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error('Embedding dimensions must match');
  }

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  if (normA === 0 || normB === 0) {
    return 0;
  }

  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

export default {
  createMemory,
  searchMemories,
  getMemories,
  updateMemory,
  deleteMemory,
  extractMemoriesFromConversation,
  decayUnusedMemories,
  getMemoryById,
};
