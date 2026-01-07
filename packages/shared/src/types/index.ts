/**
 * Shared types for CRIP
 *
 * This module exports all type definitions and Zod schemas
 * for use across the application.
 */

// User types
export {
  // Schemas
  PersonalityTraitsSchema,
  CommunicationStyleSchema,
  InterestSchema,
  PersonalityProfileSchema,
  UserPreferencesSchema,
  UserStatusSchema,
  UserSchema,
  CreateUserInputSchema,
  UpdateUserInputSchema,
  // Types
  type PersonalityTraits,
  type CommunicationStyle,
  type Interest,
  type PersonalityProfile,
  type UserPreferences,
  type UserStatus,
  type User,
  type CreateUserInput,
  type UpdateUserInput,
} from './user';

// Message types
export {
  // Schemas
  MessageRoleSchema,
  MessageContentTypeSchema,
  TextContentSchema,
  ImageContentSchema,
  AudioContentSchema,
  FileContentSchema,
  CodeContentSchema,
  ToolCallContentSchema,
  ToolResultContentSchema,
  MessageContentSchema,
  MessageStatusSchema,
  MessageMetadataSchema,
  MessageSchema,
  ConversationStatusSchema,
  ConversationMetadataSchema,
  ConversationSchema,
  ConversationWithMessagesSchema,
  CreateMessageInputSchema,
  CreateConversationInputSchema,
  StreamingChunkSchema,
  // Types
  type MessageRole,
  type MessageContentType,
  type TextContent,
  type ImageContent,
  type AudioContent,
  type FileContent,
  type CodeContent,
  type ToolCallContent,
  type ToolResultContent,
  type MessageContent,
  type MessageStatus,
  type MessageMetadata,
  type Message,
  type ConversationStatus,
  type ConversationMetadata,
  type Conversation,
  type ConversationWithMessages,
  type CreateMessageInput,
  type CreateConversationInput,
  type StreamingChunk,
} from './message';

// Memory types
export {
  // Schemas
  MemoryTypeSchema,
  MemoryImportanceSchema,
  MemoryStatusSchema,
  MemorySourceSchema,
  MemoryEmbeddingSchema,
  MemoryMetadataSchema,
  MemorySchema,
  MemorySearchResultSchema,
  MemorySearchQuerySchema,
  CreateMemoryInputSchema,
  UpdateMemoryInputSchema,
  MemoryExtractionRequestSchema,
  MemoryExtractionResultSchema,
  MemoryConsolidationResultSchema,
  // Types
  type MemoryType,
  type MemoryImportance,
  type MemoryStatus,
  type MemorySource,
  type MemoryEmbedding,
  type MemoryMetadata,
  type Memory,
  type MemorySearchResult,
  type MemorySearchQuery,
  type CreateMemoryInput,
  type UpdateMemoryInput,
  type MemoryExtractionRequest,
  type MemoryExtractionResult,
  type MemoryConsolidationResult,
} from './memory';

// Tool types
export {
  // Schemas
  ToolParameterTypeSchema,
  ToolParameterSchema,
  ToolCategorySchema,
  ToolExecutionModeSchema,
  ToolPermissionsSchema,
  ToolRateLimitSchema,
  ToolDefinitionSchema,
  ToolExecutionStatusSchema,
  ToolResultSchema,
  ToolContextSchema,
  ToolCallRequestSchema,
  ToolRegistryEntrySchema,
  ToolStreamChunkSchema,
  ToolValidationErrorSchema,
  // Types
  type ToolParameterType,
  type ToolParameter,
  type ToolCategory,
  type ToolExecutionMode,
  type ToolPermissions,
  type ToolRateLimit,
  type ToolDefinition,
  type ToolExecutionStatus,
  type ToolResult,
  type ToolContext,
  type ToolCallRequest,
  type ToolRegistryEntry,
  type ToolStreamChunk,
  type ToolValidationError,
} from './tool';
