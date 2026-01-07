/**
 * OpenAI API Service Wrapper
 *
 * Provides high-level methods for interacting with OpenAI API.
 */

import type OpenAI from 'openai';
import type {
  ChatCompletionMessageParam,
  ChatCompletionTool,
  ChatCompletionChunk,
} from 'openai/resources/chat/completions';
import { openai, modelConfig } from '../../config/openai.js';
import { logger } from '../../utils/logger.js';
import { AIServiceError } from '../../middleware/error.middleware.js';

/**
 * Chat completion options
 */
export interface ChatCompletionOptions {
  model?: string;
  messages: ChatCompletionMessageParam[];
  maxTokens?: number;
  temperature?: number;
  topP?: number;
  frequencyPenalty?: number;
  presencePenalty?: number;
  stop?: string[];
  tools?: ChatCompletionTool[];
  toolChoice?: 'auto' | 'none' | { type: 'function'; function: { name: string } };
  responseFormat?: { type: 'text' | 'json_object' };
  user?: string;
}

/**
 * Streaming callback type
 */
export type StreamCallback = (chunk: ChatCompletionChunk) => void;

/**
 * Create a chat completion
 */
export async function createChatCompletion(
  options: ChatCompletionOptions
): Promise<OpenAI.Chat.Completions.ChatCompletion> {
  const startTime = Date.now();

  try {
    const response = await openai.chat.completions.create({
      model: options.model ?? modelConfig.chat,
      messages: options.messages,
      max_tokens: options.maxTokens ?? modelConfig.maxTokens,
      temperature: options.temperature ?? modelConfig.temperature,
      top_p: options.topP,
      frequency_penalty: options.frequencyPenalty,
      presence_penalty: options.presencePenalty,
      stop: options.stop,
      tools: options.tools,
      tool_choice: options.toolChoice,
      response_format: options.responseFormat,
      user: options.user,
    });

    const duration = Date.now() - startTime;
    logger.debug({
      model: options.model ?? modelConfig.chat,
      duration,
      promptTokens: response.usage?.prompt_tokens,
      completionTokens: response.usage?.completion_tokens,
    }, 'Chat completion created');

    return response;
  } catch (error) {
    logger.error({ error }, 'Failed to create chat completion');
    throw new AIServiceError('Failed to generate AI response', error);
  }
}

/**
 * Create a streaming chat completion
 */
export async function createStreamingChatCompletion(
  options: ChatCompletionOptions,
  onChunk: StreamCallback
): Promise<{ content: string; toolCalls: OpenAI.Chat.Completions.ChatCompletionMessageToolCall[] }> {
  const startTime = Date.now();
  let fullContent = '';
  const toolCalls: OpenAI.Chat.Completions.ChatCompletionMessageToolCall[] = [];
  const toolCallsMap = new Map<number, OpenAI.Chat.Completions.ChatCompletionMessageToolCall>();

  try {
    const stream = await openai.chat.completions.create({
      model: options.model ?? modelConfig.chat,
      messages: options.messages,
      max_tokens: options.maxTokens ?? modelConfig.maxTokens,
      temperature: options.temperature ?? modelConfig.temperature,
      top_p: options.topP,
      frequency_penalty: options.frequencyPenalty,
      presence_penalty: options.presencePenalty,
      stop: options.stop,
      tools: options.tools,
      tool_choice: options.toolChoice,
      response_format: options.responseFormat,
      user: options.user,
      stream: true,
    });

    for await (const chunk of stream) {
      onChunk(chunk);

      // Accumulate content
      const delta = chunk.choices[0]?.delta;
      if (delta?.content) {
        fullContent += delta.content;
      }

      // Accumulate tool calls
      if (delta?.tool_calls) {
        for (const toolCallDelta of delta.tool_calls) {
          const index = toolCallDelta.index;

          if (!toolCallsMap.has(index)) {
            toolCallsMap.set(index, {
              id: toolCallDelta.id ?? '',
              type: 'function',
              function: {
                name: toolCallDelta.function?.name ?? '',
                arguments: '',
              },
            });
          }

          const existing = toolCallsMap.get(index)!;
          if (toolCallDelta.id) {
            existing.id = toolCallDelta.id;
          }
          if (toolCallDelta.function?.name) {
            existing.function.name = toolCallDelta.function.name;
          }
          if (toolCallDelta.function?.arguments) {
            existing.function.arguments += toolCallDelta.function.arguments;
          }
        }
      }
    }

    // Convert map to array
    toolCalls.push(...Array.from(toolCallsMap.values()));

    const duration = Date.now() - startTime;
    logger.debug({
      model: options.model ?? modelConfig.chat,
      duration,
      contentLength: fullContent.length,
      toolCallCount: toolCalls.length,
    }, 'Streaming chat completion finished');

    return { content: fullContent, toolCalls };
  } catch (error) {
    logger.error({ error }, 'Failed to create streaming chat completion');
    throw new AIServiceError('Failed to generate streaming AI response', error);
  }
}

/**
 * Create embeddings for text
 */
export async function createEmbedding(
  input: string | string[],
  model?: string
): Promise<number[][]> {
  const startTime = Date.now();

  try {
    const response = await openai.embeddings.create({
      model: model ?? modelConfig.embedding,
      input,
    });

    const duration = Date.now() - startTime;
    logger.debug({
      model: model ?? modelConfig.embedding,
      duration,
      inputCount: Array.isArray(input) ? input.length : 1,
    }, 'Embeddings created');

    return response.data.map((d) => d.embedding);
  } catch (error) {
    logger.error({ error }, 'Failed to create embeddings');
    throw new AIServiceError('Failed to create embeddings', error);
  }
}

/**
 * Transcription result with detected language
 */
export interface TranscriptionResult {
  text: string;
  language?: string;
}

/**
 * Transcribe audio using Whisper
 * Uses verbose_json to detect language and improve accuracy
 */
export async function transcribeAudio(
  file: File | Blob,
  options?: {
    language?: string;
    prompt?: string;
  }
): Promise<TranscriptionResult> {
  const startTime = Date.now();

  try {
    // Use verbose_json to get detected language
    const response = await openai.audio.transcriptions.create({
      file: file as File,
      model: 'whisper-1',
      language: options?.language,
      prompt: options?.prompt,
      response_format: 'verbose_json',
    });

    const duration = Date.now() - startTime;
    const detectedLanguage = (response as { language?: string }).language;

    // Log full response for debugging translation issue
    logger.info({
      duration,
      detectedLanguage,
      textLength: response.text?.length,
      textPreview: response.text?.substring(0, 100),
      fullResponse: JSON.stringify(response).substring(0, 500),
    }, 'Audio transcribed - FULL DEBUG');

    return {
      text: response.text,
      language: detectedLanguage,
    };
  } catch (error) {
    logger.error({ error }, 'Failed to transcribe audio');
    throw new AIServiceError('Failed to transcribe audio', error);
  }
}

/**
 * Generate speech from text using TTS
 */
export async function synthesizeSpeech(
  text: string,
  options?: {
    model?: 'tts-1' | 'tts-1-hd';
    voice?: 'alloy' | 'echo' | 'fable' | 'onyx' | 'nova' | 'shimmer';
    speed?: number;
    responseFormat?: 'mp3' | 'opus' | 'aac' | 'flac';
  }
): Promise<Buffer> {
  const startTime = Date.now();

  try {
    const response = await openai.audio.speech.create({
      model: options?.model ?? 'tts-1',
      voice: options?.voice ?? 'alloy',
      input: text,
      speed: options?.speed,
      response_format: options?.responseFormat ?? 'mp3',
    });

    const duration = Date.now() - startTime;
    logger.debug({ duration, textLength: text.length }, 'Speech synthesized');

    return Buffer.from(await response.arrayBuffer());
  } catch (error) {
    logger.error({ error }, 'Failed to synthesize speech');
    throw new AIServiceError('Failed to synthesize speech', error);
  }
}

/**
 * Moderate content for safety
 */
export async function moderateContent(
  input: string
): Promise<OpenAI.Moderations.ModerationCreateResponse> {
  try {
    const response = await openai.moderations.create({
      input,
    });

    logger.debug({
      flagged: response.results[0]?.flagged,
    }, 'Content moderated');

    return response;
  } catch (error) {
    logger.error({ error }, 'Failed to moderate content');
    throw new AIServiceError('Failed to moderate content', error);
  }
}

export default {
  createChatCompletion,
  createStreamingChatCompletion,
  createEmbedding,
  transcribeAudio,
  synthesizeSpeech,
  moderateContent,
};
