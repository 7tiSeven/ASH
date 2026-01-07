/**
 * Embedding Service
 *
 * Provides text embedding functionality using OpenAI's ada-002 model.
 */

import { createEmbedding } from './openai.service.js';
import { logger } from '../../utils/logger.js';

/**
 * Default embedding model
 */
export const EMBEDDING_MODEL = 'text-embedding-ada-002';

/**
 * Embedding dimensions for ada-002
 */
export const EMBEDDING_DIMENSIONS = 1536;

/**
 * Maximum input tokens for embedding (8191 for ada-002)
 */
export const MAX_INPUT_TOKENS = 8191;

/**
 * Embedding result
 */
export interface EmbeddingResult {
  text: string;
  embedding: number[];
  model: string;
  dimensions: number;
}

/**
 * Generate embedding for a single text
 */
export async function generateEmbedding(text: string): Promise<EmbeddingResult> {
  // Truncate if too long (rough estimate: 4 chars per token)
  const maxChars = MAX_INPUT_TOKENS * 4;
  const truncatedText = text.length > maxChars ? text.substring(0, maxChars) : text;

  if (text.length > maxChars) {
    logger.warn({
      originalLength: text.length,
      truncatedLength: truncatedText.length,
    }, 'Text truncated for embedding');
  }

  const embeddings = await createEmbedding(truncatedText, EMBEDDING_MODEL);

  return {
    text: truncatedText,
    embedding: embeddings[0],
    model: EMBEDDING_MODEL,
    dimensions: EMBEDDING_DIMENSIONS,
  };
}

/**
 * Generate embeddings for multiple texts in batch
 */
export async function generateEmbeddings(texts: string[]): Promise<EmbeddingResult[]> {
  if (texts.length === 0) {
    return [];
  }

  // Process in batches of 100 (OpenAI limit)
  const batchSize = 100;
  const results: EmbeddingResult[] = [];

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);

    // Truncate each text
    const maxChars = MAX_INPUT_TOKENS * 4;
    const truncatedBatch = batch.map((text) =>
      text.length > maxChars ? text.substring(0, maxChars) : text
    );

    const embeddings = await createEmbedding(truncatedBatch, EMBEDDING_MODEL);

    for (let j = 0; j < truncatedBatch.length; j++) {
      results.push({
        text: truncatedBatch[j],
        embedding: embeddings[j],
        model: EMBEDDING_MODEL,
        dimensions: EMBEDDING_DIMENSIONS,
      });
    }

    logger.debug({
      batchStart: i,
      batchEnd: i + batch.length,
      totalTexts: texts.length,
    }, 'Processed embedding batch');
  }

  return results;
}

/**
 * Calculate cosine similarity between two embeddings
 */
export function cosineSimilarity(a: number[], b: number[]): number {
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

/**
 * Find most similar embeddings from a list
 */
export function findSimilar(
  query: number[],
  candidates: Array<{ id: string; embedding: number[] }>,
  topK: number = 10,
  minScore: number = 0
): Array<{ id: string; score: number }> {
  const scored = candidates.map((candidate) => ({
    id: candidate.id,
    score: cosineSimilarity(query, candidate.embedding),
  }));

  return scored
    .filter((item) => item.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}

/**
 * Compute average embedding from multiple embeddings
 */
export function averageEmbedding(embeddings: number[][]): number[] {
  if (embeddings.length === 0) {
    return [];
  }

  const dimensions = embeddings[0].length;
  const result = new Array(dimensions).fill(0);

  for (const embedding of embeddings) {
    for (let i = 0; i < dimensions; i++) {
      result[i] += embedding[i];
    }
  }

  // Normalize
  for (let i = 0; i < dimensions; i++) {
    result[i] /= embeddings.length;
  }

  return result;
}

/**
 * Normalize an embedding vector to unit length
 */
export function normalizeEmbedding(embedding: number[]): number[] {
  let magnitude = 0;
  for (const value of embedding) {
    magnitude += value * value;
  }
  magnitude = Math.sqrt(magnitude);

  if (magnitude === 0) {
    return embedding;
  }

  return embedding.map((value) => value / magnitude);
}

export default {
  generateEmbedding,
  generateEmbeddings,
  cosineSimilarity,
  findSimilar,
  averageEmbedding,
  normalizeEmbedding,
  EMBEDDING_MODEL,
  EMBEDDING_DIMENSIONS,
  MAX_INPUT_TOKENS,
};
