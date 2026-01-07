import { z } from 'zod';

/**
 * Tool parameter types
 */
export const ToolParameterTypeSchema = z.enum([
  'string',
  'number',
  'boolean',
  'object',
  'array',
  'enum',
]);

export type ToolParameterType = z.infer<typeof ToolParameterTypeSchema>;

/**
 * Tool parameter definition
 */
export interface ToolParameter {
  name: string;
  type: ToolParameterType;
  description: string;
  required?: boolean;
  default?: unknown;
  enum?: string[];
  items?: ToolParameter;
  properties?: Record<string, ToolParameter>;
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  pattern?: string;
}

// Schema without recursive lazy for validation (use for shallow validation)
export const ToolParameterSchema: z.ZodType<ToolParameter> = z.object({
  name: z.string().describe('Parameter name'),
  type: ToolParameterTypeSchema.describe('Parameter type'),
  description: z.string().describe('Parameter description'),
  required: z.boolean().default(false).optional(),
  default: z.unknown().optional().describe('Default value'),
  enum: z.array(z.string()).optional().describe('Allowed values for enum type'),
  items: z.lazy(() => ToolParameterSchema).optional().describe('Array item schema'),
  properties: z.record(z.lazy(() => ToolParameterSchema)).optional().describe('Object properties'),
  minLength: z.number().optional().describe('Minimum length for strings/arrays'),
  maxLength: z.number().optional().describe('Maximum length for strings/arrays'),
  minimum: z.number().optional().describe('Minimum value for numbers'),
  maximum: z.number().optional().describe('Maximum value for numbers'),
  pattern: z.string().optional().describe('Regex pattern for strings'),
}) as z.ZodType<ToolParameter>;

/**
 * Tool category
 */
export const ToolCategorySchema = z.enum([
  'search',
  'web',
  'file',
  'code',
  'communication',
  'productivity',
  'media',
  'data',
  'system',
  'custom',
]);

export type ToolCategory = z.infer<typeof ToolCategorySchema>;

/**
 * Tool execution mode
 */
export const ToolExecutionModeSchema = z.enum([
  'sync',           // Synchronous execution
  'async',          // Asynchronous execution
  'streaming',      // Streaming results
  'background',     // Background execution with callbacks
]);

export type ToolExecutionMode = z.infer<typeof ToolExecutionModeSchema>;

/**
 * Tool permission requirements
 */
export const ToolPermissionsSchema = z.object({
  requiresNetwork: z.boolean().default(false),
  requiresFileSystem: z.boolean().default(false),
  requiresUserApproval: z.boolean().default(false),
  scopes: z.array(z.string()).optional().describe('Required permission scopes'),
});

export type ToolPermissions = z.infer<typeof ToolPermissionsSchema>;

/**
 * Tool rate limiting configuration
 */
export const ToolRateLimitSchema = z.object({
  maxCallsPerMinute: z.number().optional(),
  maxCallsPerHour: z.number().optional(),
  maxCallsPerDay: z.number().optional(),
  cooldownMs: z.number().optional().describe('Minimum time between calls'),
});

export type ToolRateLimit = z.infer<typeof ToolRateLimitSchema>;

/**
 * Complete tool definition
 */
export const ToolDefinitionSchema = z.object({
  id: z.string().describe('Unique tool identifier'),
  name: z.string().describe('Human-readable tool name'),
  description: z.string().describe('Tool description for AI understanding'),
  category: ToolCategorySchema.describe('Tool category'),
  version: z.string().default('1.0.0'),
  parameters: z.array(ToolParameterSchema).describe('Tool parameters'),
  executionMode: ToolExecutionModeSchema.default('sync'),
  permissions: ToolPermissionsSchema.default({}),
  rateLimit: ToolRateLimitSchema.optional(),
  examples: z.array(z.object({
    description: z.string(),
    input: z.record(z.unknown()),
    output: z.unknown(),
  })).optional().describe('Usage examples'),
  deprecated: z.boolean().default(false),
  deprecationMessage: z.string().optional(),
  tags: z.array(z.string()).default([]),
  enabled: z.boolean().default(true),
});

export type ToolDefinition = z.infer<typeof ToolDefinitionSchema>;

/**
 * Tool execution status
 */
export const ToolExecutionStatusSchema = z.enum([
  'pending',
  'running',
  'success',
  'error',
  'timeout',
  'cancelled',
  'rate_limited',
]);

export type ToolExecutionStatus = z.infer<typeof ToolExecutionStatusSchema>;

/**
 * Tool result
 */
export const ToolResultSchema = z.object({
  toolCallId: z.string().describe('Unique call identifier'),
  toolId: z.string().describe('Tool that was called'),
  status: ToolExecutionStatusSchema,
  result: z.unknown().optional().describe('Tool output'),
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
  }).optional().describe('Error information'),
  executionTimeMs: z.number().describe('Execution time in milliseconds'),
  metadata: z.object({
    retryCount: z.number().default(0),
    cached: z.boolean().default(false),
    truncated: z.boolean().default(false),
  }).optional(),
  timestamp: z.string().datetime(),
});

export type ToolResult = z.infer<typeof ToolResultSchema>;

/**
 * Tool execution context
 */
export const ToolContextSchema = z.object({
  userId: z.string().uuid().describe('User initiating the tool call'),
  conversationId: z.string().uuid().optional().describe('Current conversation'),
  messageId: z.string().uuid().optional().describe('Message containing tool call'),
  sessionId: z.string().optional().describe('Current session ID'),
  environment: z.enum(['development', 'staging', 'production']).default('production'),
  permissions: z.array(z.string()).describe('User permission scopes'),
  preferences: z.record(z.unknown()).optional().describe('User tool preferences'),
  timeout: z.number().default(30000).describe('Timeout in milliseconds'),
  retryConfig: z.object({
    maxRetries: z.number().default(3),
    backoffMs: z.number().default(1000),
    backoffMultiplier: z.number().default(2),
  }).optional(),
  metadata: z.record(z.unknown()).optional(),
});

export type ToolContext = z.infer<typeof ToolContextSchema>;

/**
 * Tool call request
 */
export const ToolCallRequestSchema = z.object({
  toolCallId: z.string().describe('Unique call identifier'),
  toolId: z.string().describe('Tool to execute'),
  arguments: z.record(z.unknown()).describe('Tool arguments'),
  context: ToolContextSchema,
});

export type ToolCallRequest = z.infer<typeof ToolCallRequestSchema>;

/**
 * Tool registry entry
 */
export const ToolRegistryEntrySchema = z.object({
  definition: ToolDefinitionSchema,
  handler: z.string().describe('Handler function path or identifier'),
  registeredAt: z.string().datetime(),
  lastUpdatedAt: z.string().datetime(),
  usageStats: z.object({
    totalCalls: z.number().default(0),
    successRate: z.number().min(0).max(1).default(1),
    avgExecutionTimeMs: z.number().default(0),
  }).optional(),
});

export type ToolRegistryEntry = z.infer<typeof ToolRegistryEntrySchema>;

/**
 * Tool streaming chunk
 */
export const ToolStreamChunkSchema = z.object({
  toolCallId: z.string(),
  chunkIndex: z.number(),
  data: z.unknown(),
  done: z.boolean().default(false),
  metadata: z.record(z.unknown()).optional(),
});

export type ToolStreamChunk = z.infer<typeof ToolStreamChunkSchema>;

/**
 * Tool validation error
 */
export const ToolValidationErrorSchema = z.object({
  parameter: z.string(),
  message: z.string(),
  expected: z.string().optional(),
  received: z.string().optional(),
});

export type ToolValidationError = z.infer<typeof ToolValidationErrorSchema>;
