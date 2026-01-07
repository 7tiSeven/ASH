import { z } from 'zod';

/**
 * Types of memories that can be stored
 */
export const MemoryTypeSchema = z.enum([
  'fact',           // Factual information about the user
  'preference',     // User preferences and likes/dislikes
  'experience',     // Past experiences or events
  'relationship',   // Information about relationships
  'goal',           // User goals and aspirations
  'skill',          // Skills and abilities
  'context',        // Contextual information
  'instruction',    // User instructions or preferences for AI behavior
  'emotional',      // Emotional states and triggers
  'temporal',       // Time-based information
]);

export type MemoryType = z.infer<typeof MemoryTypeSchema>;

/**
 * Memory importance levels
 */
export const MemoryImportanceSchema = z.enum([
  'critical',   // Must always be considered
  'high',       // Should be considered when relevant
  'medium',     // Consider when space allows
  'low',        // Consider occasionally
]);

export type MemoryImportance = z.infer<typeof MemoryImportanceSchema>;

/**
 * Memory status
 */
export const MemoryStatusSchema = z.enum([
  'active',
  'archived',
  'deprecated',
  'deleted',
]);

export type MemoryStatus = z.infer<typeof MemoryStatusSchema>;

/**
 * Memory source information
 */
export const MemorySourceSchema = z.object({
  conversationId: z.string().uuid().optional().describe('Originating conversation'),
  messageId: z.string().uuid().optional().describe('Originating message'),
  extractedAt: z.string().datetime().describe('When the memory was extracted'),
  extractionMethod: z.enum(['explicit', 'inferred', 'user_confirmed']).describe('How the memory was obtained'),
  confidence: z.number().min(0).max(1).describe('Extraction confidence score'),
});

export type MemorySource = z.infer<typeof MemorySourceSchema>;

/**
 * Memory embedding for vector search
 */
export const MemoryEmbeddingSchema = z.object({
  model: z.string().describe('Embedding model used'),
  vector: z.array(z.number()).describe('Embedding vector'),
  dimensions: z.number().describe('Vector dimensions'),
});

export type MemoryEmbedding = z.infer<typeof MemoryEmbeddingSchema>;

/**
 * Memory metadata
 */
export const MemoryMetadataSchema = z.object({
  accessCount: z.number().default(0).describe('Times this memory was accessed'),
  lastAccessedAt: z.string().datetime().optional().describe('Last access timestamp'),
  reinforcementCount: z.number().default(0).describe('Times this memory was reinforced'),
  contradictionCount: z.number().default(0).describe('Times this was contradicted'),
  relatedMemories: z.array(z.string().uuid()).optional().describe('Related memory IDs'),
  tags: z.array(z.string()).optional().describe('Memory tags'),
  entities: z.array(z.string()).optional().describe('Named entities in this memory'),
  temporalContext: z.string().optional().describe('Time context (e.g., "in 2023", "last summer")'),
});

export type MemoryMetadata = z.infer<typeof MemoryMetadataSchema>;

/**
 * Complete memory entity
 */
export const MemorySchema = z.object({
  id: z.string().uuid().describe('Unique memory identifier'),
  userId: z.string().uuid().describe('Owner user ID'),
  type: MemoryTypeSchema.describe('Memory category'),
  content: z.string().describe('Memory content'),
  summary: z.string().optional().describe('Short summary for quick reference'),
  importance: MemoryImportanceSchema.default('medium'),
  status: MemoryStatusSchema.default('active'),
  source: MemorySourceSchema.describe('Source information'),
  embedding: MemoryEmbeddingSchema.optional().describe('Vector embedding'),
  metadata: MemoryMetadataSchema.default({}),
  expiresAt: z.string().datetime().optional().describe('Expiration timestamp'),
  createdAt: z.string().datetime().describe('Creation timestamp'),
  updatedAt: z.string().datetime().describe('Last update timestamp'),
});

export type Memory = z.infer<typeof MemorySchema>;

/**
 * Memory search result
 */
export const MemorySearchResultSchema = z.object({
  memory: MemorySchema,
  score: z.number().min(0).max(1).describe('Relevance score'),
  matchType: z.enum(['semantic', 'keyword', 'exact']).describe('Type of match'),
});

export type MemorySearchResult = z.infer<typeof MemorySearchResultSchema>;

/**
 * Memory search query
 */
export const MemorySearchQuerySchema = z.object({
  userId: z.string().uuid(),
  query: z.string().optional().describe('Search query text'),
  types: z.array(MemoryTypeSchema).optional().describe('Filter by memory types'),
  importance: z.array(MemoryImportanceSchema).optional().describe('Filter by importance'),
  tags: z.array(z.string()).optional().describe('Filter by tags'),
  limit: z.number().min(1).max(100).default(10),
  offset: z.number().min(0).default(0),
  includeArchived: z.boolean().default(false),
  minScore: z.number().min(0).max(1).default(0.5),
});

export type MemorySearchQuery = z.infer<typeof MemorySearchQuerySchema>;

/**
 * Create memory input
 */
export const CreateMemoryInputSchema = z.object({
  userId: z.string().uuid(),
  type: MemoryTypeSchema,
  content: z.string().min(1),
  summary: z.string().optional(),
  importance: MemoryImportanceSchema.optional(),
  source: MemorySourceSchema,
  tags: z.array(z.string()).optional(),
  expiresAt: z.string().datetime().optional(),
});

export type CreateMemoryInput = z.infer<typeof CreateMemoryInputSchema>;

/**
 * Update memory input
 */
export const UpdateMemoryInputSchema = z.object({
  content: z.string().optional(),
  summary: z.string().optional(),
  importance: MemoryImportanceSchema.optional(),
  status: MemoryStatusSchema.optional(),
  tags: z.array(z.string()).optional(),
  expiresAt: z.string().datetime().nullable().optional(),
});

export type UpdateMemoryInput = z.infer<typeof UpdateMemoryInputSchema>;

/**
 * Memory extraction request
 */
export const MemoryExtractionRequestSchema = z.object({
  conversationId: z.string().uuid(),
  messageIds: z.array(z.string().uuid()).optional().describe('Specific messages to extract from'),
  forceExtraction: z.boolean().default(false).describe('Force extraction even if recently done'),
});

export type MemoryExtractionRequest = z.infer<typeof MemoryExtractionRequestSchema>;

/**
 * Memory extraction result
 */
export const MemoryExtractionResultSchema = z.object({
  memoriesCreated: z.array(MemorySchema),
  memoriesUpdated: z.array(MemorySchema),
  memoriesDeprecated: z.array(z.string().uuid()),
  extractionTimestamp: z.string().datetime(),
});

export type MemoryExtractionResult = z.infer<typeof MemoryExtractionResultSchema>;

/**
 * Memory consolidation (merging similar memories)
 */
export const MemoryConsolidationResultSchema = z.object({
  originalMemories: z.array(z.string().uuid()),
  consolidatedMemory: MemorySchema,
  reason: z.string().describe('Why these memories were consolidated'),
});

export type MemoryConsolidationResult = z.infer<typeof MemoryConsolidationResultSchema>;
