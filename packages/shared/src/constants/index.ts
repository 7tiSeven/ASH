/**
 * Shared constants for CRIP/ASH
 *
 * This module exports all constant values used across the application.
 */

/**
 * Orb visual states representing different AI states
 */
export const OrbState = {
  IDLE: 'idle',
  LISTENING: 'listening',
  THINKING: 'thinking',
  SPEAKING: 'speaking',
  PROCESSING: 'processing',
  ERROR: 'error',
  SUCCESS: 'success',
  WAITING: 'waiting',
  CONNECTING: 'connecting',
  DISCONNECTED: 'disconnected',
} as const;

export type OrbState = (typeof OrbState)[keyof typeof OrbState];

/**
 * All possible orb states as an array
 */
export const ORB_STATES = Object.values(OrbState);

/**
 * Memory type constants matching the schema
 */
export const MemoryTypeConstants = {
  FACT: 'fact',
  PREFERENCE: 'preference',
  EXPERIENCE: 'experience',
  RELATIONSHIP: 'relationship',
  GOAL: 'goal',
  SKILL: 'skill',
  CONTEXT: 'context',
  INSTRUCTION: 'instruction',
  EMOTIONAL: 'emotional',
  TEMPORAL: 'temporal',
} as const;

export type MemoryTypeConstant = (typeof MemoryTypeConstants)[keyof typeof MemoryTypeConstants];

/**
 * All memory types as an array
 */
export const MEMORY_TYPES = Object.values(MemoryTypeConstants);

/**
 * Memory importance levels
 */
export const MemoryImportanceLevel = {
  CRITICAL: 'critical',
  HIGH: 'high',
  MEDIUM: 'medium',
  LOW: 'low',
} as const;

export type MemoryImportanceLevel = (typeof MemoryImportanceLevel)[keyof typeof MemoryImportanceLevel];

/**
 * All importance levels as an array
 */
export const MEMORY_IMPORTANCE_LEVELS = Object.values(MemoryImportanceLevel);

/**
 * Message roles
 */
export const MessageRole = {
  USER: 'user',
  ASSISTANT: 'assistant',
  SYSTEM: 'system',
  TOOL: 'tool',
} as const;

export type MessageRoleConstant = (typeof MessageRole)[keyof typeof MessageRole];

/**
 * Conversation status values
 */
export const ConversationStatus = {
  ACTIVE: 'active',
  ARCHIVED: 'archived',
  DELETED: 'deleted',
} as const;

export type ConversationStatusConstant = (typeof ConversationStatus)[keyof typeof ConversationStatus];

/**
 * User status values
 */
export const UserStatus = {
  ACTIVE: 'active',
  INACTIVE: 'inactive',
  SUSPENDED: 'suspended',
  PENDING_VERIFICATION: 'pending_verification',
} as const;

export type UserStatusConstant = (typeof UserStatus)[keyof typeof UserStatus];

/**
 * Tool categories
 */
export const ToolCategory = {
  SEARCH: 'search',
  WEB: 'web',
  FILE: 'file',
  CODE: 'code',
  COMMUNICATION: 'communication',
  PRODUCTIVITY: 'productivity',
  MEDIA: 'media',
  DATA: 'data',
  SYSTEM: 'system',
  CUSTOM: 'custom',
} as const;

export type ToolCategoryConstant = (typeof ToolCategory)[keyof typeof ToolCategory];

/**
 * Tool execution status values
 */
export const ToolExecutionStatus = {
  PENDING: 'pending',
  RUNNING: 'running',
  SUCCESS: 'success',
  ERROR: 'error',
  TIMEOUT: 'timeout',
  CANCELLED: 'cancelled',
  RATE_LIMITED: 'rate_limited',
} as const;

export type ToolExecutionStatusConstant = (typeof ToolExecutionStatus)[keyof typeof ToolExecutionStatus];

/**
 * Communication style options
 */
export const CommunicationFormality = {
  CASUAL: 'casual',
  BALANCED: 'balanced',
  FORMAL: 'formal',
} as const;

export const CommunicationVerbosity = {
  CONCISE: 'concise',
  BALANCED: 'balanced',
  DETAILED: 'detailed',
} as const;

export const TechnicalLevel = {
  BEGINNER: 'beginner',
  INTERMEDIATE: 'intermediate',
  ADVANCED: 'advanced',
  EXPERT: 'expert',
} as const;

export const HumorPreference = {
  NONE: 'none',
  LIGHT: 'light',
  MODERATE: 'moderate',
  FREQUENT: 'frequent',
} as const;

export const EmotionalTone = {
  NEUTRAL: 'neutral',
  WARM: 'warm',
  EMPATHETIC: 'empathetic',
  ENTHUSIASTIC: 'enthusiastic',
} as const;

/**
 * Default values
 */
export const DEFAULTS = {
  /** Default language for users */
  LANGUAGE: 'en',
  /** Default theme */
  THEME: 'system',
  /** Default data retention in days */
  DATA_RETENTION_DAYS: 90,
  /** Default memory search limit */
  MEMORY_SEARCH_LIMIT: 10,
  /** Default memory min score */
  MEMORY_MIN_SCORE: 0.5,
  /** Default tool timeout in milliseconds */
  TOOL_TIMEOUT_MS: 30000,
  /** Default max retries for tool execution */
  TOOL_MAX_RETRIES: 3,
  /** Default backoff in milliseconds */
  TOOL_BACKOFF_MS: 1000,
  /** Default backoff multiplier */
  TOOL_BACKOFF_MULTIPLIER: 2,
} as const;

/**
 * Limits and constraints
 */
export const LIMITS = {
  /** Maximum display name length */
  MAX_DISPLAY_NAME_LENGTH: 100,
  /** Maximum message content length */
  MAX_MESSAGE_LENGTH: 100000,
  /** Maximum conversation title length */
  MAX_CONVERSATION_TITLE_LENGTH: 200,
  /** Maximum number of tags per conversation */
  MAX_TAGS_PER_CONVERSATION: 20,
  /** Maximum memory content length */
  MAX_MEMORY_CONTENT_LENGTH: 10000,
  /** Maximum search results */
  MAX_SEARCH_RESULTS: 100,
  /** Minimum search results */
  MIN_SEARCH_RESULTS: 1,
  /** Maximum file size in bytes (10MB) */
  MAX_FILE_SIZE_BYTES: 10 * 1024 * 1024,
  /** Maximum number of memories per user */
  MAX_MEMORIES_PER_USER: 10000,
  /** Maximum conversation messages to load */
  MAX_CONVERSATION_MESSAGES: 1000,
} as const;

/**
 * API and service configuration
 */
export const API_CONFIG = {
  /** API version */
  VERSION: 'v1',
  /** Default page size for pagination */
  DEFAULT_PAGE_SIZE: 20,
  /** Maximum page size for pagination */
  MAX_PAGE_SIZE: 100,
  /** Request timeout in milliseconds */
  REQUEST_TIMEOUT_MS: 30000,
  /** WebSocket heartbeat interval in milliseconds */
  WS_HEARTBEAT_INTERVAL_MS: 30000,
  /** WebSocket reconnect delay in milliseconds */
  WS_RECONNECT_DELAY_MS: 1000,
  /** Maximum WebSocket reconnect attempts */
  WS_MAX_RECONNECT_ATTEMPTS: 5,
} as const;

/**
 * Event names for pub/sub
 */
export const Events = {
  // Message events
  MESSAGE_CREATED: 'message:created',
  MESSAGE_UPDATED: 'message:updated',
  MESSAGE_DELETED: 'message:deleted',
  MESSAGE_STREAMING: 'message:streaming',

  // Conversation events
  CONVERSATION_CREATED: 'conversation:created',
  CONVERSATION_UPDATED: 'conversation:updated',
  CONVERSATION_DELETED: 'conversation:deleted',
  CONVERSATION_ARCHIVED: 'conversation:archived',

  // Memory events
  MEMORY_CREATED: 'memory:created',
  MEMORY_UPDATED: 'memory:updated',
  MEMORY_DELETED: 'memory:deleted',
  MEMORY_EXTRACTED: 'memory:extracted',

  // Tool events
  TOOL_CALL_STARTED: 'tool:call_started',
  TOOL_CALL_COMPLETED: 'tool:call_completed',
  TOOL_CALL_FAILED: 'tool:call_failed',
  TOOL_CALL_STREAMING: 'tool:call_streaming',

  // User events
  USER_CREATED: 'user:created',
  USER_UPDATED: 'user:updated',
  USER_DELETED: 'user:deleted',
  USER_STATUS_CHANGED: 'user:status_changed',

  // Orb events
  ORB_STATE_CHANGED: 'orb:state_changed',

  // Connection events
  CONNECTION_ESTABLISHED: 'connection:established',
  CONNECTION_LOST: 'connection:lost',
  CONNECTION_RECONNECTING: 'connection:reconnecting',
  CONNECTION_RECONNECTED: 'connection:reconnected',
} as const;

export type EventName = (typeof Events)[keyof typeof Events];

/**
 * Error codes
 */
export const ErrorCodes = {
  // General errors
  UNKNOWN_ERROR: 'UNKNOWN_ERROR',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  NOT_FOUND: 'NOT_FOUND',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  RATE_LIMITED: 'RATE_LIMITED',

  // User errors
  USER_NOT_FOUND: 'USER_NOT_FOUND',
  USER_ALREADY_EXISTS: 'USER_ALREADY_EXISTS',
  INVALID_USER_STATUS: 'INVALID_USER_STATUS',

  // Conversation errors
  CONVERSATION_NOT_FOUND: 'CONVERSATION_NOT_FOUND',
  CONVERSATION_ARCHIVED: 'CONVERSATION_ARCHIVED',

  // Message errors
  MESSAGE_NOT_FOUND: 'MESSAGE_NOT_FOUND',
  MESSAGE_TOO_LONG: 'MESSAGE_TOO_LONG',

  // Memory errors
  MEMORY_NOT_FOUND: 'MEMORY_NOT_FOUND',
  MEMORY_LIMIT_EXCEEDED: 'MEMORY_LIMIT_EXCEEDED',
  MEMORY_EXTRACTION_FAILED: 'MEMORY_EXTRACTION_FAILED',

  // Tool errors
  TOOL_NOT_FOUND: 'TOOL_NOT_FOUND',
  TOOL_EXECUTION_FAILED: 'TOOL_EXECUTION_FAILED',
  TOOL_TIMEOUT: 'TOOL_TIMEOUT',
  TOOL_RATE_LIMITED: 'TOOL_RATE_LIMITED',
  TOOL_VALIDATION_ERROR: 'TOOL_VALIDATION_ERROR',

  // AI errors
  AI_SERVICE_UNAVAILABLE: 'AI_SERVICE_UNAVAILABLE',
  AI_CONTEXT_TOO_LONG: 'AI_CONTEXT_TOO_LONG',
  AI_RESPONSE_ERROR: 'AI_RESPONSE_ERROR',
} as const;

export type ErrorCode = (typeof ErrorCodes)[keyof typeof ErrorCodes];
