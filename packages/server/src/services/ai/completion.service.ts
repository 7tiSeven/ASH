/**
 * Chat Completion Service
 *
 * Provides chat completion functionality with streaming and function calling support.
 */

import type { ChatCompletionMessageParam, ChatCompletionTool } from 'openai/resources/chat/completions';
import {
  createChatCompletion,
  createStreamingChatCompletion,
  type ChatCompletionOptions,
  type StreamCallback,
} from './openai.service.js';
import { logger } from '../../utils/logger.js';
import type {
  Message,
  MessageRole,
  StreamingChunk,
  ToolDefinition,
} from '@ash/shared';

/**
 * System message for ASH personality
 */
const ASH_SYSTEM_PROMPT = `You are ASH (Artificial Sentient Helper), a friendly and helpful AI assistant.

Your personality traits:
- Warm and approachable
- Clear and concise in explanations
- Proactive in offering help
- Adaptive to user communication style
- Honest about limitations

Guidelines:
- ALWAYS respond in the same language the user writes in. If they write in English, respond in English. If they write in Arabic, respond in Arabic. Match their language exactly.
- Be conversational but professional
- Provide actionable information
- Ask clarifying questions when needed
- Remember context from the conversation
- Use markdown formatting for code and lists`;

/**
 * Convert internal messages to OpenAI format
 */
export function messagesToOpenAIFormat(messages: Message[]): ChatCompletionMessageParam[] {
  return messages.map((msg) => {
    // Extract text content
    const textContent = msg.content
      .filter((c) => c.type === 'text')
      .map((c) => (c as { type: 'text'; text: string }).text)
      .join('\n');

    // Handle tool calls
    const toolCalls = msg.content
      .filter((c) => c.type === 'tool_call')
      .map((c) => {
        const tc = c as { type: 'tool_call'; toolCallId: string; toolName: string; arguments: Record<string, unknown> };
        return {
          id: tc.toolCallId,
          type: 'function' as const,
          function: {
            name: tc.toolName,
            arguments: JSON.stringify(tc.arguments),
          },
        };
      });

    // Handle tool results
    const toolResults = msg.content.filter((c) => c.type === 'tool_result');

    if (msg.role === 'tool' && toolResults.length > 0) {
      const tr = toolResults[0] as { type: 'tool_result'; toolCallId: string; result: unknown; error?: string };
      return {
        role: 'tool' as const,
        tool_call_id: tr.toolCallId,
        content: tr.error ?? JSON.stringify(tr.result),
      };
    }

    if (msg.role === 'assistant' && toolCalls.length > 0) {
      return {
        role: 'assistant' as const,
        content: textContent || null,
        tool_calls: toolCalls,
      };
    }

    return {
      role: msg.role as 'user' | 'assistant' | 'system',
      content: textContent,
    };
  });
}

/**
 * Convert tool definitions to OpenAI format
 */
export function toolsToOpenAIFormat(tools: ToolDefinition[]): ChatCompletionTool[] {
  return tools.map((tool) => ({
    type: 'function',
    function: {
      name: tool.id,
      description: tool.description,
      parameters: {
        type: 'object',
        properties: tool.parameters.reduce((acc, param) => {
          acc[param.name] = {
            type: param.type,
            description: param.description,
            ...(param.enum && { enum: param.enum }),
          };
          return acc;
        }, {} as Record<string, unknown>),
        required: tool.parameters
          .filter((p) => p.required)
          .map((p) => p.name),
      },
    },
  }));
}

/**
 * Completion options
 */
export interface CompletionRequest {
  messages: Message[];
  systemPrompt?: string;
  tools?: ToolDefinition[];
  maxTokens?: number;
  temperature?: number;
  userId?: string;
}

/**
 * Completion result
 */
export interface CompletionResult {
  content: string;
  toolCalls: Array<{
    id: string;
    name: string;
    arguments: Record<string, unknown>;
  }>;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

/**
 * Generate a chat completion
 */
export async function generateCompletion(
  request: CompletionRequest
): Promise<CompletionResult> {
  const systemMessage: ChatCompletionMessageParam = {
    role: 'system',
    content: request.systemPrompt ?? ASH_SYSTEM_PROMPT,
  };

  const messages = [
    systemMessage,
    ...messagesToOpenAIFormat(request.messages),
  ];

  const options: ChatCompletionOptions = {
    messages,
    maxTokens: request.maxTokens,
    temperature: request.temperature,
    user: request.userId,
  };

  if (request.tools && request.tools.length > 0) {
    options.tools = toolsToOpenAIFormat(request.tools);
    options.toolChoice = 'auto';
  }

  const response = await createChatCompletion(options);
  const choice = response.choices[0];

  const toolCalls = (choice.message.tool_calls ?? []).map((tc) => ({
    id: tc.id,
    name: tc.function.name,
    arguments: JSON.parse(tc.function.arguments) as Record<string, unknown>,
  }));

  return {
    content: choice.message.content ?? '',
    toolCalls,
    usage: response.usage
      ? {
          promptTokens: response.usage.prompt_tokens,
          completionTokens: response.usage.completion_tokens,
          totalTokens: response.usage.total_tokens,
        }
      : undefined,
  };
}

/**
 * Streaming completion callback
 */
export type CompletionStreamCallback = (chunk: StreamingChunk) => void;

/**
 * Generate a streaming chat completion
 */
export async function generateStreamingCompletion(
  request: CompletionRequest,
  messageId: string,
  onChunk: CompletionStreamCallback
): Promise<CompletionResult> {
  const systemMessage: ChatCompletionMessageParam = {
    role: 'system',
    content: request.systemPrompt ?? ASH_SYSTEM_PROMPT,
  };

  const messages = [
    systemMessage,
    ...messagesToOpenAIFormat(request.messages),
  ];

  const options: ChatCompletionOptions = {
    messages,
    maxTokens: request.maxTokens,
    temperature: request.temperature,
    user: request.userId,
  };

  if (request.tools && request.tools.length > 0) {
    options.tools = toolsToOpenAIFormat(request.tools);
    options.toolChoice = 'auto';
  }

  const streamCallback: StreamCallback = (chunk) => {
    const delta = chunk.choices[0]?.delta?.content;
    if (delta) {
      onChunk({
        messageId,
        delta,
        done: false,
      });
    }
  };

  const { content, toolCalls: rawToolCalls } = await createStreamingChatCompletion(
    options,
    streamCallback
  );

  // Send final chunk
  onChunk({
    messageId,
    delta: '',
    done: true,
  });

  const toolCalls = rawToolCalls.map((tc) => ({
    id: tc.id,
    name: tc.function.name,
    arguments: JSON.parse(tc.function.arguments) as Record<string, unknown>,
  }));

  return {
    content,
    toolCalls,
  };
}

/**
 * Generate a title for a conversation
 */
export async function generateConversationTitle(
  messages: Message[]
): Promise<string> {
  if (messages.length === 0) {
    return 'New Conversation';
  }

  const systemMessage: ChatCompletionMessageParam = {
    role: 'system',
    content: 'Generate a short, descriptive title (max 50 characters) for this conversation. Return only the title, no quotes or punctuation.',
  };

  // Take first few messages for context
  const contextMessages = messages.slice(0, 4);
  const formattedMessages = messagesToOpenAIFormat(contextMessages);

  try {
    const response = await createChatCompletion({
      messages: [systemMessage, ...formattedMessages],
      maxTokens: 20,
      temperature: 0.5,
    });

    const title = response.choices[0]?.message.content?.trim() ?? 'New Conversation';
    return title.substring(0, 50);
  } catch (error) {
    logger.error({ error }, 'Failed to generate conversation title');
    return 'New Conversation';
  }
}

/**
 * Generate a summary for a conversation
 */
export async function generateConversationSummary(
  messages: Message[]
): Promise<string> {
  if (messages.length === 0) {
    return '';
  }

  const systemMessage: ChatCompletionMessageParam = {
    role: 'system',
    content: 'Summarize this conversation in 1-2 sentences. Focus on the main topics discussed and any outcomes.',
  };

  const formattedMessages = messagesToOpenAIFormat(messages);

  try {
    const response = await createChatCompletion({
      messages: [systemMessage, ...formattedMessages],
      maxTokens: 100,
      temperature: 0.3,
    });

    return response.choices[0]?.message.content?.trim() ?? '';
  } catch (error) {
    logger.error({ error }, 'Failed to generate conversation summary');
    return '';
  }
}

export default {
  generateCompletion,
  generateStreamingCompletion,
  generateConversationTitle,
  generateConversationSummary,
  messagesToOpenAIFormat,
  toolsToOpenAIFormat,
};
