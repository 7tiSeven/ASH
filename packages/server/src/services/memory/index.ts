/**
 * Memory and Personality Services
 *
 * This module provides the core memory and personality system for ASH,
 * enabling persistent context, user understanding, and personalized interactions.
 */

// Memory Service
export {
  createMemory,
  searchMemories,
  getMemories,
  updateMemory,
  deleteMemory,
  extractMemoriesFromConversation,
  decayUnusedMemories,
  getMemoryById,
  type MemorySearchOptions,
  type MemoryFilterOptions,
} from './memory.service.js';

// Personality Service
export {
  getProfile,
  updateProfile,
  analyzeConversation,
  learnFromInteraction,
  resetProfile,
  deleteProfile,
  type PersonalityProfileUpdates,
  type ConversationAnalysis,
  type LearningObservation,
} from './personality.service.js';

// Context Service
export {
  assembleContext,
  getRelevantMemories,
  buildSystemPrompt,
  estimateTokens,
  truncateContext,
  getContextSummary,
  type AssembledContext,
  type ContextAssemblyOptions,
} from './context.service.js';

// Default exports for convenience
import memoryService from './memory.service.js';
import personalityService from './personality.service.js';
import contextService from './context.service.js';

export { memoryService, personalityService, contextService };

export default {
  memory: memoryService,
  personality: personalityService,
  context: contextService,
};
