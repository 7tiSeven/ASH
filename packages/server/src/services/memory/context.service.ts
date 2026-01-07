/**
 * Context Service
 *
 * Assembles context for ASH prompts by combining personality profiles,
 * relevant memories, and conversation history into a comprehensive system prompt.
 */

import { searchMemories, getMemories } from './memory.service.js';
import { getProfile } from './personality.service.js';
import { logger } from '../../utils/logger.js';
import type {
  Memory,
  MemorySearchResult,
  PersonalityProfile,
  Message,
  ToolDefinition,
} from '@ash/shared';

/**
 * Assembled context for AI prompt
 */
export interface AssembledContext {
  systemPrompt: string;
  memories: MemorySearchResult[];
  profile: PersonalityProfile;
  contextTokenEstimate: number;
}

/**
 * Context assembly options
 */
export interface ContextAssemblyOptions {
  maxMemories?: number;
  maxContextTokens?: number;
  includeInstructions?: boolean;
  includePreferences?: boolean;
  includeFacts?: boolean;
  includeRelationships?: boolean;
  memoryMinScore?: number;
}

/**
 * System prompt sections
 */
interface PromptSections {
  identity: string;
  personality: string;
  communicationStyle: string;
  userContext: string;
  memories: string;
  instructions: string;
  tools: string;
}

/**
 * Base identity prompt for ASH
 */
const ASH_IDENTITY = `You are ASH (Artificial Sentient Helper), a personalized AI assistant with deep memory and understanding of each user you interact with.

Core Identity:
- You maintain persistent memory of past conversations and user preferences
- You adapt your communication style to match each user's preferences
- You proactively use relevant context from past interactions
- You build genuine rapport while maintaining appropriate boundaries
- You are honest about your capabilities and limitations`;

/**
 * Assemble complete context for a user's current message
 */
export async function assembleContext(
  userId: string,
  currentMessage: string,
  conversationHistory: Message[],
  tools?: ToolDefinition[],
  options: ContextAssemblyOptions = {}
): Promise<AssembledContext> {
  const contextLogger = logger.child({ service: 'context', operation: 'assemble' });

  try {
    const {
      maxMemories = 10,
      maxContextTokens = 4000,
      includeInstructions = true,
      includePreferences = true,
      includeFacts = true,
      includeRelationships = true,
      memoryMinScore = 0.4,
    } = options;

    // Fetch profile and relevant memories in parallel
    const [profile, relevantMemories] = await Promise.all([
      getProfile(userId),
      getRelevantMemories(userId, currentMessage, {
        limit: maxMemories,
        minScore: memoryMinScore,
        includeInstructions,
        includePreferences,
        includeFacts,
        includeRelationships,
      }),
    ]);

    // Build the system prompt
    const systemPrompt = buildSystemPrompt(profile, relevantMemories, tools);

    // Estimate token count (rough estimate: ~4 chars per token)
    const contextTokenEstimate = Math.ceil(systemPrompt.length / 4);

    contextLogger.debug({
      userId,
      memoryCount: relevantMemories.length,
      tokenEstimate: contextTokenEstimate,
    }, 'Context assembled');

    return {
      systemPrompt,
      memories: relevantMemories,
      profile,
      contextTokenEstimate,
    };
  } catch (error) {
    contextLogger.error({ error, userId }, 'Failed to assemble context');
    throw error;
  }
}

/**
 * Get relevant memories for a message using semantic search
 */
export async function getRelevantMemories(
  userId: string,
  message: string,
  options: {
    limit?: number;
    minScore?: number;
    includeInstructions?: boolean;
    includePreferences?: boolean;
    includeFacts?: boolean;
    includeRelationships?: boolean;
  } = {}
): Promise<MemorySearchResult[]> {
  const contextLogger = logger.child({ service: 'context', operation: 'getRelevantMemories' });

  try {
    const {
      limit = 10,
      minScore = 0.4,
      includeInstructions = true,
      includePreferences = true,
      includeFacts = true,
      includeRelationships = true,
    } = options;

    // Build type filter based on options
    const types: Array<'fact' | 'preference' | 'experience' | 'relationship' | 'skill' | 'context' | 'instruction' | 'goal' | 'emotional' | 'temporal'> = [];
    if (includeInstructions) types.push('instruction');
    if (includePreferences) types.push('preference');
    if (includeFacts) types.push('fact', 'skill', 'context');
    if (includeRelationships) types.push('relationship');

    // Search for semantically relevant memories
    const semanticResults = await searchMemories(userId, message, {
      types: types.length > 0 ? types : undefined,
      limit: Math.ceil(limit * 0.7), // 70% from semantic search
      minScore,
    });

    // Also fetch high-importance memories that should always be included
    const importantMemories = await getMemories(userId, {
      importance: ['critical', 'high'],
      types: ['instruction', 'preference'],
      limit: Math.ceil(limit * 0.3), // 30% from important memories
    });

    // Combine and deduplicate
    const memoryMap = new Map<string, MemorySearchResult>();

    // Add semantic results first (they have scores)
    for (const result of semanticResults) {
      memoryMap.set(result.memory.id, result);
    }

    // Add important memories with a baseline score
    for (const memory of importantMemories) {
      if (!memoryMap.has(memory.id)) {
        memoryMap.set(memory.id, {
          memory,
          score: memory.importance === 'critical' ? 0.9 : 0.7,
          matchType: 'keyword',
        });
      }
    }

    // Sort by score and limit
    const results = Array.from(memoryMap.values())
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);

    contextLogger.debug({
      userId,
      semanticCount: semanticResults.length,
      importantCount: importantMemories.length,
      finalCount: results.length,
    }, 'Relevant memories retrieved');

    return results;
  } catch (error) {
    contextLogger.error({ error, userId }, 'Failed to get relevant memories');
    throw error;
  }
}

/**
 * Build the complete system prompt for ASH
 */
export function buildSystemPrompt(
  profile: PersonalityProfile,
  memories: MemorySearchResult[],
  tools?: ToolDefinition[]
): string {
  const sections: PromptSections = {
    identity: buildIdentitySection(),
    personality: buildPersonalitySection(profile),
    communicationStyle: buildCommunicationStyleSection(profile),
    userContext: buildUserContextSection(profile),
    memories: buildMemoriesSection(memories),
    instructions: buildInstructionsSection(memories),
    tools: buildToolsSection(tools),
  };

  // Combine all sections
  const prompt = [
    sections.identity,
    sections.personality,
    sections.communicationStyle,
    sections.userContext,
    sections.memories,
    sections.instructions,
    sections.tools,
  ]
    .filter((s) => s.length > 0)
    .join('\n\n');

  return prompt;
}

/**
 * Build the identity section of the prompt
 */
function buildIdentitySection(): string {
  return ASH_IDENTITY;
}

/**
 * Build the personality adaptation section
 */
function buildPersonalitySection(profile: PersonalityProfile): string {
  // Only include if we have meaningful confidence
  if (profile.confidence < 0.2) {
    return '';
  }

  const traits = profile.traits;
  const descriptions: string[] = [];

  // Describe notable traits
  if (traits.openness > 70) {
    descriptions.push('curious and open to exploring new ideas');
  } else if (traits.openness < 30) {
    descriptions.push('prefers practical and established approaches');
  }

  if (traits.conscientiousness > 70) {
    descriptions.push('appreciates organized and detailed information');
  } else if (traits.conscientiousness < 30) {
    descriptions.push('prefers flexible and spontaneous interactions');
  }

  if (traits.extraversion > 70) {
    descriptions.push('enjoys engaging and energetic conversations');
  } else if (traits.extraversion < 30) {
    descriptions.push('appreciates thoughtful and focused exchanges');
  }

  if (traits.agreeableness > 70) {
    descriptions.push('values harmony and supportive interactions');
  }

  if (descriptions.length === 0) {
    return '';
  }

  return `User Personality Understanding:
Based on past interactions, this user is ${descriptions.join(', ')}.
Adapt your responses accordingly while remaining authentic.`;
}

/**
 * Build the communication style section
 */
function buildCommunicationStyleSection(profile: PersonalityProfile): string {
  const style = profile.communicationStyle;
  const guidelines: string[] = [];

  // Formality
  if (style.formality === 'casual') {
    guidelines.push('Use a casual, friendly tone');
  } else if (style.formality === 'formal') {
    guidelines.push('Maintain a professional, formal tone');
  }

  // Verbosity
  if (style.verbosity === 'concise') {
    guidelines.push('Keep responses brief and to the point');
  } else if (style.verbosity === 'detailed') {
    guidelines.push('Provide comprehensive, detailed explanations');
  }

  // Technical level
  switch (style.technicalLevel) {
    case 'beginner':
      guidelines.push('Explain concepts simply, avoid jargon');
      break;
    case 'expert':
      guidelines.push('Use technical terminology freely, assume deep expertise');
      break;
    case 'advanced':
      guidelines.push('Use technical language when appropriate');
      break;
  }

  // Humor
  if (style.humorPreference === 'frequent') {
    guidelines.push('Feel free to include appropriate humor');
  } else if (style.humorPreference === 'none') {
    guidelines.push('Keep responses straightforward without humor');
  }

  // Emotional tone
  switch (style.emotionalTone) {
    case 'warm':
      guidelines.push('Be warm and personable');
      break;
    case 'empathetic':
      guidelines.push('Show empathy and understanding');
      break;
    case 'enthusiastic':
      guidelines.push('Be upbeat and encouraging');
      break;
  }

  if (guidelines.length === 0) {
    return '';
  }

  return `Communication Guidelines:
${guidelines.map((g) => `- ${g}`).join('\n')}`;
}

/**
 * Build the user context section (interests, goals, etc.)
 */
function buildUserContextSection(profile: PersonalityProfile): string {
  const sections: string[] = [];

  // Interests
  if (profile.interests.length > 0) {
    const topInterests = profile.interests
      .slice(0, 5)
      .map((i) => i.topic)
      .join(', ');
    sections.push(`Interests: ${topInterests}`);
  }

  // Goals
  if (profile.goals.length > 0) {
    const goals = profile.goals.slice(0, 3).join(', ');
    sections.push(`Current goals: ${goals}`);
  }

  // Values
  if (profile.values.length > 0) {
    const values = profile.values.slice(0, 3).join(', ');
    sections.push(`Values: ${values}`);
  }

  // Timezone
  if (profile.timezone) {
    sections.push(`Timezone: ${profile.timezone}`);
  }

  if (sections.length === 0) {
    return '';
  }

  return `User Context:
${sections.join('\n')}`;
}

/**
 * Build the memories section (facts, preferences, etc.)
 */
function buildMemoriesSection(memories: MemorySearchResult[]): string {
  // Filter out instruction-type memories (handled separately)
  const relevantMemories = memories.filter(
    (m) => m.memory.type !== 'instruction' && m.score >= 0.4
  );

  if (relevantMemories.length === 0) {
    return '';
  }

  // Group memories by type for better organization
  const grouped = new Map<string, string[]>();

  for (const { memory } of relevantMemories) {
    const typeLabel = getMemoryTypeLabel(memory.type);
    if (!grouped.has(typeLabel)) {
      grouped.set(typeLabel, []);
    }
    grouped.get(typeLabel)!.push(memory.content);
  }

  const sections: string[] = [];
  for (const [type, contents] of grouped) {
    sections.push(`${type}:\n${contents.map((c) => `- ${c}`).join('\n')}`);
  }

  return `Relevant Context from Past Interactions:
${sections.join('\n\n')}

Use this context naturally in your responses when relevant. Don't explicitly mention that you're using stored memories.`;
}

/**
 * Build the instructions section from instruction-type memories
 */
function buildInstructionsSection(memories: MemorySearchResult[]): string {
  const instructions = memories
    .filter((m) => m.memory.type === 'instruction')
    .map((m) => m.memory.content);

  if (instructions.length === 0) {
    return '';
  }

  return `User Instructions:
The user has provided these specific instructions for how they want to be helped:
${instructions.map((i) => `- ${i}`).join('\n')}

Follow these instructions when relevant.`;
}

/**
 * Build the tools section
 */
function buildToolsSection(tools?: ToolDefinition[]): string {
  if (!tools || tools.length === 0) {
    return '';
  }

  const toolDescriptions = tools
    .filter((t) => t.enabled)
    .map((t) => `- ${t.name}: ${t.description}`)
    .join('\n');

  return `Available Tools:
You have access to the following tools to help the user:
${toolDescriptions}

Use tools when they would help accomplish the user's request. Always explain what you're doing when using tools.`;
}

/**
 * Get a human-readable label for memory types
 */
function getMemoryTypeLabel(type: string): string {
  const labels: Record<string, string> = {
    fact: 'Known Facts',
    preference: 'Preferences',
    experience: 'Past Experiences',
    relationship: 'Relationships',
    skill: 'Skills & Expertise',
    context: 'Current Context',
    instruction: 'Instructions',
    goal: 'Goals',
    emotional: 'Emotional Context',
    temporal: 'Time-Related',
  };

  return labels[type] ?? 'Other';
}

/**
 * Estimate tokens for a text string
 */
export function estimateTokens(text: string): number {
  // Rough estimate: ~4 characters per token for English text
  return Math.ceil(text.length / 4);
}

/**
 * Truncate context to fit within token limit
 */
export function truncateContext(
  context: AssembledContext,
  maxTokens: number
): AssembledContext {
  if (context.contextTokenEstimate <= maxTokens) {
    return context;
  }

  const contextLogger = logger.child({ service: 'context', operation: 'truncate' });

  // Start removing lower-scored memories until we fit
  let truncatedMemories = [...context.memories];
  let systemPrompt = context.systemPrompt;
  let tokenEstimate = context.contextTokenEstimate;

  while (tokenEstimate > maxTokens && truncatedMemories.length > 0) {
    // Remove the lowest-scored memory
    truncatedMemories = truncatedMemories.slice(0, -1);

    // Rebuild system prompt with fewer memories
    systemPrompt = buildSystemPrompt(context.profile, truncatedMemories);
    tokenEstimate = estimateTokens(systemPrompt);
  }

  contextLogger.debug({
    originalTokens: context.contextTokenEstimate,
    truncatedTokens: tokenEstimate,
    originalMemories: context.memories.length,
    truncatedMemories: truncatedMemories.length,
  }, 'Context truncated to fit token limit');

  return {
    ...context,
    systemPrompt,
    memories: truncatedMemories,
    contextTokenEstimate: tokenEstimate,
  };
}

/**
 * Get a summary of the current context for debugging
 */
export function getContextSummary(context: AssembledContext): {
  profileConfidence: number;
  memoryCount: number;
  topMemoryTypes: string[];
  tokenEstimate: number;
  communicationStyle: string;
} {
  const topMemoryTypes = [...new Set(context.memories.map((m) => m.memory.type))];

  return {
    profileConfidence: context.profile.confidence,
    memoryCount: context.memories.length,
    topMemoryTypes,
    tokenEstimate: context.contextTokenEstimate,
    communicationStyle: context.profile.communicationStyle.formality,
  };
}

export default {
  assembleContext,
  getRelevantMemories,
  buildSystemPrompt,
  estimateTokens,
  truncateContext,
  getContextSummary,
};
