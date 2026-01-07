/**
 * @ash/shared - Shared types, constants, and utilities
 *
 * This package provides shared functionality across the ASH application.
 */

// Export all types (these are the canonical type definitions)
export * from './types';

// Export constants with renamed conflicting items
export {
  OrbState,
  ORB_STATES,
  MemoryTypeConstants,
  MemoryImportanceLevel,
  MEMORY_TYPES,
  MEMORY_IMPORTANCE_LEVELS,
  // Use Constants suffix to avoid conflict with type exports
  MessageRole as MessageRoleConst,
  ConversationStatus as ConversationStatusConst,
  UserStatus as UserStatusConst,
  ToolCategory as ToolCategoryConst,
  ToolExecutionStatus as ToolExecutionStatusConst,
  API_CONFIG,
  Events,
  ErrorCodes,
  DEFAULTS,
  LIMITS,
  CommunicationFormality,
  CommunicationVerbosity,
  TechnicalLevel,
  HumorPreference,
  EmotionalTone,
} from './constants';
export type {
  OrbState as OrbStateConst,
  MemoryTypeConstant,
  MemoryImportanceLevel as MemoryImportanceLevelType,
  MessageRoleConstant,
  ConversationStatusConstant,
  UserStatusConstant,
  ToolCategoryConstant,
  ToolExecutionStatusConstant,
  EventName,
  ErrorCode,
} from './constants';

// Export all utilities
export * from './utils';
