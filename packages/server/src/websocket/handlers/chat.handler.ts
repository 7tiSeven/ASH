/**
 * WebSocket Chat Handler
 *
 * Handles real-time chat messages over WebSocket connections.
 */

import type { WebSocket } from 'ws';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import {
  generateStreamingCompletion,
  type CompletionRequest,
} from '../../services/ai/completion.service.js';
import { logger } from '../../utils/logger.js';
import {
  type Message,
  type StreamingChunk,
  CreateMessageInputSchema,
  MessageRoleSchema,
} from '@ash/shared';

/**
 * WebSocket message types
 */
export const WsMessageType = {
  CHAT_MESSAGE: 'chat:message',
  CHAT_STREAM_START: 'chat:stream_start',
  CHAT_STREAM_CHUNK: 'chat:stream_chunk',
  CHAT_STREAM_END: 'chat:stream_end',
  CHAT_ERROR: 'chat:error',
  PING: 'ping',
  PONG: 'pong',
} as const;

/**
 * Incoming WebSocket chat message schema
 */
const WsChatMessageSchema = z.object({
  type: z.literal(WsMessageType.CHAT_MESSAGE),
  payload: z.object({
    conversationId: z.string().uuid(),
    content: z.string().min(1),
    parentId: z.string().uuid().optional(),
  }),
});

/**
 * Outgoing WebSocket message format
 */
interface WsOutgoingMessage {
  type: string;
  payload: unknown;
  timestamp: string;
}

/**
 * Connected client context
 */
interface ClientContext {
  socket: WebSocket;
  userId: string;
  conversationHistory: Map<string, Message[]>;
}

/**
 * Active client connections
 */
const clients = new Map<string, ClientContext>();

/**
 * Send a message to a client
 */
function sendMessage(socket: WebSocket, message: WsOutgoingMessage): void {
  if (socket.readyState === socket.OPEN) {
    socket.send(JSON.stringify(message));
  }
}

/**
 * Send an error to a client
 */
function sendError(socket: WebSocket, error: string, details?: unknown): void {
  sendMessage(socket, {
    type: WsMessageType.CHAT_ERROR,
    payload: { error, details },
    timestamp: new Date().toISOString(),
  });
}

/**
 * Handle incoming chat message
 */
async function handleChatMessage(
  context: ClientContext,
  conversationId: string,
  content: string,
  parentId?: string
): Promise<void> {
  const { socket, userId } = context;

  // Create user message
  const userMessage: Message = {
    id: uuidv4(),
    conversationId,
    role: 'user',
    content: [{ type: 'text', text: content }],
    status: 'complete',
    parentId,
    createdAt: new Date().toISOString(),
  };

  // Get or create conversation history
  let history = context.conversationHistory.get(conversationId);
  if (!history) {
    history = [];
    context.conversationHistory.set(conversationId, history);
  }
  history.push(userMessage);

  // Create assistant message placeholder
  const assistantMessageId = uuidv4();
  const assistantMessage: Message = {
    id: assistantMessageId,
    conversationId,
    role: 'assistant',
    content: [],
    status: 'streaming',
    parentId: userMessage.id,
    createdAt: new Date().toISOString(),
  };

  // Send stream start
  sendMessage(socket, {
    type: WsMessageType.CHAT_STREAM_START,
    payload: {
      messageId: assistantMessageId,
      conversationId,
      parentId: userMessage.id,
    },
    timestamp: new Date().toISOString(),
  });

  try {
    // Generate streaming completion
    const request: CompletionRequest = {
      messages: history,
      userId,
    };

    const onChunk = (chunk: StreamingChunk) => {
      sendMessage(socket, {
        type: WsMessageType.CHAT_STREAM_CHUNK,
        payload: chunk,
        timestamp: new Date().toISOString(),
      });
    };

    const result = await generateStreamingCompletion(
      request,
      assistantMessageId,
      onChunk
    );

    // Update assistant message with final content
    assistantMessage.content = [{ type: 'text', text: result.content }];
    assistantMessage.status = 'complete';
    assistantMessage.updatedAt = new Date().toISOString();

    // Add tool calls if present
    if (result.toolCalls.length > 0) {
      for (const toolCall of result.toolCalls) {
        assistantMessage.content.push({
          type: 'tool_call',
          toolCallId: toolCall.id,
          toolName: toolCall.name,
          arguments: toolCall.arguments,
        });
      }
    }

    history.push(assistantMessage);

    // Send stream end
    sendMessage(socket, {
      type: WsMessageType.CHAT_STREAM_END,
      payload: {
        messageId: assistantMessageId,
        content: result.content,
        toolCalls: result.toolCalls,
      },
      timestamp: new Date().toISOString(),
    });

    logger.debug({
      conversationId,
      messageId: assistantMessageId,
      contentLength: result.content.length,
    }, 'Chat stream completed');
  } catch (error) {
    logger.error({ error, conversationId }, 'Chat stream failed');
    sendError(socket, 'Failed to generate response', {
      conversationId,
      messageId: assistantMessageId,
    });

    assistantMessage.status = 'error';
    assistantMessage.updatedAt = new Date().toISOString();
  }
}

/**
 * Parse and handle incoming WebSocket message
 */
export async function handleWsMessage(
  context: ClientContext,
  rawMessage: string
): Promise<void> {
  const { socket } = context;

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawMessage);
  } catch {
    sendError(socket, 'Invalid JSON message');
    return;
  }

  const message = parsed as { type?: string; payload?: unknown };

  // Handle ping
  if (message.type === WsMessageType.PING) {
    sendMessage(socket, {
      type: WsMessageType.PONG,
      payload: {},
      timestamp: new Date().toISOString(),
    });
    return;
  }

  // Handle chat message
  if (message.type === WsMessageType.CHAT_MESSAGE) {
    const result = WsChatMessageSchema.safeParse(message);
    if (!result.success) {
      sendError(socket, 'Invalid message format', result.error.errors);
      return;
    }

    const { conversationId, content, parentId } = result.data.payload;
    await handleChatMessage(context, conversationId, content, parentId);
    return;
  }

  sendError(socket, `Unknown message type: ${message.type}`);
}

/**
 * Register a new client connection
 */
export function registerClient(
  connectionId: string,
  socket: WebSocket,
  userId: string
): ClientContext {
  const context: ClientContext = {
    socket,
    userId,
    conversationHistory: new Map(),
  };

  clients.set(connectionId, context);
  logger.info({ connectionId, userId }, 'Client registered');

  return context;
}

/**
 * Unregister a client connection
 */
export function unregisterClient(connectionId: string): void {
  clients.delete(connectionId);
  logger.info({ connectionId }, 'Client unregistered');
}

/**
 * Get client context by connection ID
 */
export function getClient(connectionId: string): ClientContext | undefined {
  return clients.get(connectionId);
}

/**
 * Get all connected clients for a user
 */
export function getClientsByUserId(userId: string): ClientContext[] {
  return Array.from(clients.values()).filter((c) => c.userId === userId);
}

/**
 * Broadcast message to all clients of a user
 */
export function broadcastToUser(
  userId: string,
  message: WsOutgoingMessage
): void {
  const userClients = getClientsByUserId(userId);
  for (const client of userClients) {
    sendMessage(client.socket, message);
  }
}

export default {
  handleWsMessage,
  registerClient,
  unregisterClient,
  getClient,
  getClientsByUserId,
  broadcastToUser,
  WsMessageType,
};
