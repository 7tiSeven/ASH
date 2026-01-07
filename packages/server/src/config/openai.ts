/**
 * OpenAI Client Configuration
 *
 * Provides configured OpenAI client instance for AI services.
 */

import OpenAI from 'openai';
import { config } from './index.js';
import { logger } from '../utils/logger.js';

/**
 * OpenAI client instance
 */
export const openai = new OpenAI({
  apiKey: config.openai.apiKey,
  organization: config.openai.organization,
  timeout: 60000, // 60 second timeout
  maxRetries: 3,
});

/**
 * Default model configuration
 */
export const modelConfig = {
  chat: config.openai.model,
  embedding: config.openai.embeddingModel,
  maxTokens: config.openai.maxTokens,
  temperature: config.openai.temperature,
};

/**
 * Verify OpenAI API connection
 */
export async function verifyOpenAIConnection(): Promise<boolean> {
  try {
    const models = await openai.models.list();
    const hasAccess = models.data.some(
      (model) => model.id === modelConfig.chat || model.id.startsWith('gpt-')
    );

    if (hasAccess) {
      logger.info({ model: modelConfig.chat }, 'OpenAI API connection verified');
      return true;
    } else {
      logger.warn('OpenAI API connected but model access may be limited');
      return true;
    }
  } catch (error) {
    logger.error({ error }, 'Failed to verify OpenAI API connection');
    return false;
  }
}

/**
 * Estimate token count (rough approximation)
 * For accurate counts, use tiktoken library
 */
export function estimateTokens(text: string): number {
  // Rough estimation: ~4 characters per token
  return Math.ceil(text.length / 4);
}

/**
 * Check if content exceeds token limit
 */
export function exceedsTokenLimit(text: string, limit?: number): boolean {
  const maxTokens = limit ?? modelConfig.maxTokens;
  return estimateTokens(text) > maxTokens;
}

export default openai;
