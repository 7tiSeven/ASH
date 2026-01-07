import { z } from 'zod';

/**
 * Message role in the conversation
 */
export const MessageRoleSchema = z.enum([
  'user',
  'assistant',
  'system',
  'tool',
]);

export type MessageRole = z.infer<typeof MessageRoleSchema>;

/**
 * Message content types
 */
export const MessageContentTypeSchema = z.enum([
  'text',
  'image',
  'audio',
  'file',
  'code',
  'tool_call',
  'tool_result',
]);

export type MessageContentType = z.infer<typeof MessageContentTypeSchema>;

/**
 * Text content block
 */
export const TextContentSchema = z.object({
  type: z.literal('text'),
  text: z.string(),
});

export type TextContent = z.infer<typeof TextContentSchema>;

/**
 * Image content block
 */
export const ImageContentSchema = z.object({
  type: z.literal('image'),
  url: z.string().url(),
  alt: z.string().optional(),
  width: z.number().optional(),
  height: z.number().optional(),
});

export type ImageContent = z.infer<typeof ImageContentSchema>;

/**
 * Audio content block
 */
export const AudioContentSchema = z.object({
  type: z.literal('audio'),
  url: z.string().url(),
  duration: z.number().optional().describe('Duration in seconds'),
  transcript: z.string().optional(),
});

export type AudioContent = z.infer<typeof AudioContentSchema>;

/**
 * File content block
 */
export const FileContentSchema = z.object({
  type: z.literal('file'),
  url: z.string().url(),
  filename: z.string(),
  mimeType: z.string(),
  size: z.number().describe('File size in bytes'),
});

export type FileContent = z.infer<typeof FileContentSchema>;

/**
 * Code content block
 */
export const CodeContentSchema = z.object({
  type: z.literal('code'),
  code: z.string(),
  language: z.string().optional(),
  filename: z.string().optional(),
});

export type CodeContent = z.infer<typeof CodeContentSchema>;

/**
 * Tool call content block
 */
export const ToolCallContentSchema = z.object({
  type: z.literal('tool_call'),
  toolCallId: z.string(),
  toolName: z.string(),
  arguments: z.record(z.unknown()),
});

export type ToolCallContent = z.infer<typeof ToolCallContentSchema>;

/**
 * Tool result content block
 */
export const ToolResultContentSchema = z.object({
  type: z.literal('tool_result'),
  toolCallId: z.string(),
  result: z.unknown(),
  error: z.string().optional(),
});

export type ToolResultContent = z.infer<typeof ToolResultContentSchema>;

/**
 * Union of all content types
 */
export const MessageContentSchema = z.discriminatedUnion('type', [
  TextContentSchema,
  ImageContentSchema,
  AudioContentSchema,
  FileContentSchema,
  CodeContentSchema,
  ToolCallContentSchema,
  ToolResultContentSchema,
]);

export type MessageContent = z.infer<typeof MessageContentSchema>;

/**
 * Message status
 */
export const MessageStatusSchema = z.enum([
  'pending',
  'streaming',
  'complete',
  'error',
  'cancelled',
]);

export type MessageStatus = z.infer<typeof MessageStatusSchema>;

/**
 * Message metadata
 */
export const MessageMetadataSchema = z.object({
  modelId: z.string().optional().describe('AI model used for generation'),
  tokenCount: z.number().optional().describe('Total tokens in message'),
  promptTokens: z.number().optional().describe('Tokens in prompt'),
  completionTokens: z.number().optional().describe('Tokens in completion'),
  latencyMs: z.number().optional().describe('Response latency in milliseconds'),
  toolCalls: z.array(z.string()).optional().describe('Tool call IDs in this message'),
  referencedMemories: z.array(z.string()).optional().describe('Memory IDs referenced'),
  sentiment: z.enum(['positive', 'neutral', 'negative']).optional(),
  topics: z.array(z.string()).optional().describe('Topics discussed in message'),
  language: z.string().optional().describe('Detected language'),
});

export type MessageMetadata = z.infer<typeof MessageMetadataSchema>;

/**
 * Complete message entity
 */
export const MessageSchema = z.object({
  id: z.string().uuid().describe('Unique message identifier'),
  conversationId: z.string().uuid().describe('Parent conversation ID'),
  role: MessageRoleSchema.describe('Message author role'),
  content: z.array(MessageContentSchema).describe('Message content blocks'),
  status: MessageStatusSchema.default('complete'),
  metadata: MessageMetadataSchema.optional(),
  parentId: z.string().uuid().optional().describe('Parent message ID for threading'),
  createdAt: z.string().datetime().describe('Creation timestamp'),
  updatedAt: z.string().datetime().optional().describe('Last update timestamp'),
});

export type Message = z.infer<typeof MessageSchema>;

/**
 * Conversation status
 */
export const ConversationStatusSchema = z.enum([
  'active',
  'archived',
  'deleted',
]);

export type ConversationStatus = z.infer<typeof ConversationStatusSchema>;

/**
 * Conversation metadata
 */
export const ConversationMetadataSchema = z.object({
  totalMessages: z.number().default(0),
  totalTokens: z.number().default(0),
  lastModelUsed: z.string().optional(),
  topics: z.array(z.string()).optional(),
  sentiment: z.enum(['positive', 'neutral', 'negative', 'mixed']).optional(),
  language: z.string().optional(),
  memoryExtractions: z.number().default(0).describe('Number of memories extracted'),
});

export type ConversationMetadata = z.infer<typeof ConversationMetadataSchema>;

/**
 * Complete conversation entity
 */
export const ConversationSchema = z.object({
  id: z.string().uuid().describe('Unique conversation identifier'),
  userId: z.string().uuid().describe('Owner user ID'),
  title: z.string().optional().describe('Conversation title'),
  summary: z.string().optional().describe('AI-generated summary'),
  status: ConversationStatusSchema.default('active'),
  metadata: ConversationMetadataSchema.default({}),
  tags: z.array(z.string()).default([]),
  pinnedAt: z.string().datetime().optional().describe('Pin timestamp'),
  createdAt: z.string().datetime().describe('Creation timestamp'),
  updatedAt: z.string().datetime().describe('Last update timestamp'),
  lastMessageAt: z.string().datetime().optional().describe('Last message timestamp'),
});

export type Conversation = z.infer<typeof ConversationSchema>;

/**
 * Conversation with messages
 */
export const ConversationWithMessagesSchema = ConversationSchema.extend({
  messages: z.array(MessageSchema),
});

export type ConversationWithMessages = z.infer<typeof ConversationWithMessagesSchema>;

/**
 * Create message input
 */
export const CreateMessageInputSchema = z.object({
  conversationId: z.string().uuid(),
  role: MessageRoleSchema,
  content: z.array(MessageContentSchema).min(1),
  parentId: z.string().uuid().optional(),
});

export type CreateMessageInput = z.infer<typeof CreateMessageInputSchema>;

/**
 * Create conversation input
 */
export const CreateConversationInputSchema = z.object({
  userId: z.string().uuid(),
  title: z.string().optional(),
  tags: z.array(z.string()).optional(),
});

export type CreateConversationInput = z.infer<typeof CreateConversationInputSchema>;

/**
 * Streaming message chunk
 */
export const StreamingChunkSchema = z.object({
  messageId: z.string().uuid(),
  delta: z.string(),
  done: z.boolean().default(false),
  metadata: MessageMetadataSchema.partial().optional(),
});

export type StreamingChunk = z.infer<typeof StreamingChunkSchema>;
