/**
 * WebSocket Setup
 *
 * Configures WebSocket support for real-time communication.
 */

import type { FastifyInstance } from 'fastify';
import type { WebSocket } from 'ws';
import { v4 as uuidv4 } from 'uuid';
import {
  handleWsMessage,
  registerClient,
  unregisterClient,
  WsMessageType,
} from './handlers/chat.handler.js';
import { logger } from '../utils/logger.js';
import { API_CONFIG } from '@ash/shared';

/**
 * WebSocket connection options
 */
interface WsConnectionOptions {
  userId?: string;
  token?: string;
}

/**
 * Parse query parameters from WebSocket request
 */
function parseConnectionOptions(url: string): WsConnectionOptions {
  try {
    const urlObj = new URL(url, 'http://localhost');
    return {
      userId: urlObj.searchParams.get('userId') ?? undefined,
      token: urlObj.searchParams.get('token') ?? undefined,
    };
  } catch {
    return {};
  }
}

/**
 * Register WebSocket routes
 */
export async function registerWebSocket(app: FastifyInstance): Promise<void> {
  // WebSocket route for chat
  app.get('/ws', { websocket: true }, (socket: WebSocket, request) => {
    const connectionId = uuidv4();
    const options = parseConnectionOptions(request.url);

    // For now, use a default user ID if not provided
    // In production, this should be authenticated
    const userId = options.userId ?? 'default-user';

    logger.info({
      connectionId,
      userId,
      url: request.url,
    }, 'WebSocket connection established');

    // Register client
    const context = registerClient(connectionId, socket, userId);

    // Send connection confirmation
    socket.send(JSON.stringify({
      type: 'connection:established',
      payload: {
        connectionId,
        userId,
      },
      timestamp: new Date().toISOString(),
    }));

    // Handle incoming messages
    socket.on('message', async (data) => {
      try {
        const message = data.toString();
        await handleWsMessage(context, message);
      } catch (error) {
        logger.error({ error, connectionId }, 'WebSocket message error');
        socket.send(JSON.stringify({
          type: WsMessageType.CHAT_ERROR,
          payload: { error: 'Internal server error' },
          timestamp: new Date().toISOString(),
        }));
      }
    });

    // Handle connection close
    socket.on('close', (code, reason) => {
      logger.info({
        connectionId,
        userId,
        code,
        reason: reason.toString(),
      }, 'WebSocket connection closed');
      unregisterClient(connectionId);
    });

    // Handle errors
    socket.on('error', (error) => {
      logger.error({ error, connectionId }, 'WebSocket error');
      unregisterClient(connectionId);
    });

    // Setup heartbeat
    const heartbeatInterval = setInterval(() => {
      if (socket.readyState === socket.OPEN) {
        socket.ping();
      } else {
        clearInterval(heartbeatInterval);
      }
    }, API_CONFIG.WS_HEARTBEAT_INTERVAL_MS);

    socket.on('pong', () => {
      logger.trace({ connectionId }, 'WebSocket pong received');
    });

    // Cleanup on close
    socket.on('close', () => {
      clearInterval(heartbeatInterval);
    });
  });

  logger.info('WebSocket routes registered');
}

export default registerWebSocket;
