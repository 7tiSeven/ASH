/**
 * Chat Routes
 *
 * Chat message streaming and conversation CRUD operations.
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import {
  type Message,
  type Conversation,
  type ConversationWithMessages,
  CreateConversationInputSchema,
  CreateMessageInputSchema,
  ConversationStatusSchema,
} from '@ash/shared';
import { query, transaction } from '../config/database.js';
import {
  generateStreamingCompletion,
  generateConversationTitle,
  generateConversationSummary,
  type CompletionRequest,
} from '../services/ai/completion.service.js';
import { assembleContext } from '../services/memory/context.service.js';
import { extractMemoriesFromConversation } from '../services/memory/memory.service.js';
import { learnFromInteraction } from '../services/memory/personality.service.js';
import { toolRegistry, toolExecutor } from '../tools/index.js';
import type { ToolContext } from '@ash/shared';
import { NotFoundError, ValidationError } from '../middleware/error.middleware.js';
import { logger } from '../utils/logger.js';

/**
 * Request params with conversation ID
 */
const ConversationIdParams = z.object({
  id: z.string().uuid(),
});

/**
 * Chat message request schema
 */
const ChatMessageRequestSchema = z.object({
  conversationId: z.string().uuid(),
  content: z.string().min(1),
  parentId: z.string().uuid().optional(),
});

/**
 * Register chat routes
 */
export async function registerChatRoutes(app: FastifyInstance): Promise<void> {
  // === Conversation Routes ===

  /**
   * Create a new conversation
   */
  app.post('/conversations', async (request: FastifyRequest, reply: FastifyReply) => {
    const body = CreateConversationInputSchema.parse(request.body);

    const id = uuidv4();
    const now = new Date().toISOString();

    const conversation: Conversation = {
      id,
      userId: body.userId,
      title: body.title,
      status: 'active',
      metadata: {
        totalMessages: 0,
        totalTokens: 0,
        memoryExtractions: 0,
      },
      tags: body.tags ?? [],
      createdAt: now,
      updatedAt: now,
    };

    await query(
      `INSERT INTO conversations (
        id, user_id, title, status, metadata, tags, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        conversation.id,
        conversation.userId,
        conversation.title,
        conversation.status,
        JSON.stringify(conversation.metadata),
        conversation.tags,
        conversation.createdAt,
        conversation.updatedAt,
      ]
    );

    logger.info({ conversationId: id, userId: body.userId }, 'Conversation created');
    return reply.status(201).send(conversation);
  });

  /**
   * Get a conversation by ID
   */
  app.get('/conversations/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = ConversationIdParams.parse(request.params);

    const result = await query<{
      id: string;
      user_id: string;
      title: string | null;
      summary: string | null;
      status: string;
      metadata: object;
      tags: string[];
      pinned_at: string | null;
      created_at: string;
      updated_at: string;
      last_message_at: string | null;
    }>(
      `SELECT * FROM conversations WHERE id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      throw new NotFoundError('Conversation', id);
    }

    const row = result.rows[0];
    const conversation: Conversation = {
      id: row.id,
      userId: row.user_id,
      title: row.title ?? undefined,
      summary: row.summary ?? undefined,
      status: row.status as Conversation['status'],
      metadata: row.metadata as Conversation['metadata'],
      tags: row.tags,
      pinnedAt: row.pinned_at ?? undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      lastMessageAt: row.last_message_at ?? undefined,
    };

    return reply.send(conversation);
  });

  /**
   * Get conversation with messages
   */
  app.get('/conversations/:id/messages', async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = ConversationIdParams.parse(request.params);

    const queryParams = z.object({
      limit: z.coerce.number().min(1).max(100).default(50),
      before: z.string().datetime().optional(),
    }).parse(request.query);

    // Get conversation
    const convResult = await query<{
      id: string;
      user_id: string;
      title: string | null;
      summary: string | null;
      status: string;
      metadata: object;
      tags: string[];
      created_at: string;
      updated_at: string;
    }>(
      `SELECT * FROM conversations WHERE id = $1`,
      [id]
    );

    if (convResult.rows.length === 0) {
      throw new NotFoundError('Conversation', id);
    }

    // Get messages
    let messageQuery = `
      SELECT id, conversation_id, role, content, status, metadata,
             parent_id, created_at, updated_at
      FROM messages
      WHERE conversation_id = $1
    `;
    const params: unknown[] = [id];

    if (queryParams.before) {
      messageQuery += ` AND created_at < $2`;
      params.push(queryParams.before);
    }

    messageQuery += ` ORDER BY created_at DESC LIMIT $${params.length + 1}`;
    params.push(queryParams.limit);

    const msgResult = await query<{
      id: string;
      conversation_id: string;
      role: string;
      content: object[];
      status: string;
      metadata: object | null;
      parent_id: string | null;
      created_at: string;
      updated_at: string | null;
    }>(messageQuery, params);

    const row = convResult.rows[0];
    const conversation: ConversationWithMessages = {
      id: row.id,
      userId: row.user_id,
      title: row.title ?? undefined,
      summary: row.summary ?? undefined,
      status: row.status as Conversation['status'],
      metadata: row.metadata as Conversation['metadata'],
      tags: row.tags,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      messages: msgResult.rows.reverse().map((msg) => ({
        id: msg.id,
        conversationId: msg.conversation_id,
        role: msg.role as Message['role'],
        content: msg.content as Message['content'],
        status: msg.status as Message['status'],
        metadata: msg.metadata as Message['metadata'],
        parentId: msg.parent_id ?? undefined,
        createdAt: msg.created_at,
        updatedAt: msg.updated_at ?? undefined,
      })),
    };

    return reply.send(conversation);
  });

  /**
   * Update a conversation
   */
  app.patch('/conversations/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = ConversationIdParams.parse(request.params);

    const updates = z.object({
      title: z.string().optional(),
      status: ConversationStatusSchema.optional(),
      tags: z.array(z.string()).optional(),
      pinnedAt: z.string().datetime().nullable().optional(),
    }).parse(request.body);

    // Check if conversation exists
    const existing = await query('SELECT id FROM conversations WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      throw new NotFoundError('Conversation', id);
    }

    const setClauses: string[] = ['updated_at = $2'];
    const values: unknown[] = [id, new Date().toISOString()];
    let paramIndex = 3;

    if (updates.title !== undefined) {
      setClauses.push(`title = $${paramIndex}`);
      values.push(updates.title);
      paramIndex++;
    }

    if (updates.status !== undefined) {
      setClauses.push(`status = $${paramIndex}`);
      values.push(updates.status);
      paramIndex++;
    }

    if (updates.tags !== undefined) {
      setClauses.push(`tags = $${paramIndex}`);
      values.push(updates.tags);
      paramIndex++;
    }

    if (updates.pinnedAt !== undefined) {
      setClauses.push(`pinned_at = $${paramIndex}`);
      values.push(updates.pinnedAt);
      paramIndex++;
    }

    const result = await query(
      `UPDATE conversations SET ${setClauses.join(', ')} WHERE id = $1 RETURNING *`,
      values
    );

    logger.info({ conversationId: id }, 'Conversation updated');
    return reply.send(result.rows[0]);
  });

  /**
   * Delete a conversation
   */
  app.delete('/conversations/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = ConversationIdParams.parse(request.params);

    const result = await query(
      `UPDATE conversations SET status = 'deleted', updated_at = $2 WHERE id = $1 RETURNING id`,
      [id, new Date().toISOString()]
    );

    if (result.rows.length === 0) {
      throw new NotFoundError('Conversation', id);
    }

    logger.info({ conversationId: id }, 'Conversation deleted');
    return reply.status(204).send();
  });

  /**
   * List conversations for a user
   */
  app.get('/conversations', async (request: FastifyRequest, reply: FastifyReply) => {
    const queryParams = z.object({
      userId: z.string().uuid(),
      status: ConversationStatusSchema.optional(),
      limit: z.coerce.number().min(1).max(100).default(20),
      offset: z.coerce.number().min(0).default(0),
    }).parse(request.query);

    const conditions: string[] = ['user_id = $1', "status != 'deleted'"];
    const params: unknown[] = [queryParams.userId];
    let paramIndex = 2;

    if (queryParams.status) {
      conditions.push(`status = $${paramIndex}`);
      params.push(queryParams.status);
      paramIndex++;
    }

    const result = await query<{
      id: string;
      user_id: string;
      title: string | null;
      summary: string | null;
      status: string;
      metadata: object;
      tags: string[];
      pinned_at: string | null;
      created_at: string;
      updated_at: string;
      last_message_at: string | null;
    }>(
      `SELECT * FROM conversations
       WHERE ${conditions.join(' AND ')}
       ORDER BY pinned_at DESC NULLS LAST, last_message_at DESC NULLS LAST, created_at DESC
       LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
      [...params, queryParams.limit, queryParams.offset]
    );

    const countResult = await query<{ count: string }>(
      `SELECT COUNT(*) as count FROM conversations WHERE ${conditions.join(' AND ')}`,
      params
    );

    return reply.send({
      conversations: result.rows.map((row) => ({
        id: row.id,
        userId: row.user_id,
        title: row.title,
        summary: row.summary,
        status: row.status,
        metadata: row.metadata,
        tags: row.tags,
        pinnedAt: row.pinned_at,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        lastMessageAt: row.last_message_at,
      })),
      total: parseInt(countResult.rows[0].count, 10),
      limit: queryParams.limit,
      offset: queryParams.offset,
    });
  });

  // === Chat Message Routes ===

  /**
   * Send a chat message and get streaming response
   */
  app.post('/chat/message', async (request: FastifyRequest, reply: FastifyReply) => {
    const body = ChatMessageRequestSchema.parse(request.body);

    // Check if conversation exists
    const convResult = await query<{ id: string; user_id: string }>(
      'SELECT id, user_id FROM conversations WHERE id = $1',
      [body.conversationId]
    );

    if (convResult.rows.length === 0) {
      throw new NotFoundError('Conversation', body.conversationId);
    }

    const userId = convResult.rows[0].user_id;

    // Create user message
    const userMessageId = uuidv4();
    const now = new Date().toISOString();

    await query(
      `INSERT INTO messages (id, conversation_id, role, content, status, parent_id, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        userMessageId,
        body.conversationId,
        'user',
        JSON.stringify([{ type: 'text', text: body.content }]),
        'complete',
        body.parentId,
        now,
      ]
    );

    // Get conversation history
    const historyResult = await query<{
      id: string;
      conversation_id: string;
      role: string;
      content: object[];
      status: string;
      created_at: string;
    }>(
      `SELECT id, conversation_id, role, content, status, created_at
       FROM messages
       WHERE conversation_id = $1 AND status = 'complete'
       ORDER BY created_at ASC
       LIMIT 50`,
      [body.conversationId]
    );

    const messages: Message[] = historyResult.rows.map((row) => ({
      id: row.id,
      conversationId: row.conversation_id,
      role: row.role as Message['role'],
      content: row.content as Message['content'],
      status: row.status as Message['status'],
      createdAt: row.created_at,
    }));

    // Add the new user message
    messages.push({
      id: userMessageId,
      conversationId: body.conversationId,
      role: 'user',
      content: [{ type: 'text', text: body.content }],
      status: 'complete',
      createdAt: now,
    });

    // Create assistant message
    const assistantMessageId = uuidv4();

    // Set up SSE response - add CORS headers manually since reply.raw bypasses Fastify's CORS middleware
    const origin = request.headers.origin || 'http://localhost:3000';
    reply.raw.setHeader('Access-Control-Allow-Origin', origin);
    reply.raw.setHeader('Access-Control-Allow-Credentials', 'true');
    reply.raw.setHeader('Content-Type', 'text/event-stream');
    reply.raw.setHeader('Cache-Control', 'no-cache');
    reply.raw.setHeader('Connection', 'keep-alive');

    // Send user message event
    reply.raw.write(`data: ${JSON.stringify({
      type: 'user_message',
      messageId: userMessageId,
    })}\n\n`);

    // Send assistant message start event
    reply.raw.write(`data: ${JSON.stringify({
      type: 'assistant_start',
      messageId: assistantMessageId,
    })}\n\n`);

    try {
      // === PHASE 1: MEMORY INTEGRATION ===
      // Assemble context with memories and personality before generating response
      let systemPrompt: string | undefined;

      try {
        const context = await assembleContext(
          userId,
          body.content,
          messages
        );
        systemPrompt = context.systemPrompt;

        logger.debug({
          userId,
          memoryCount: context.memories.length,
          profileConfidence: context.profile.confidence,
          tokenEstimate: context.contextTokenEstimate,
        }, 'Context assembled for chat');
      } catch (contextError) {
        // Log but don't fail - fallback to default prompt
        logger.warn({ error: contextError, userId }, 'Failed to assemble context, using default');
      }

      // === PHASE 2: TOOL INTEGRATION ===
      // Get available tools from registry
      const availableTools = toolRegistry.getToolsForOpenAI();

      // Convert to ToolDefinition format expected by completion service
      const tools = availableTools.map((t) => ({
        id: t.name,
        name: t.name,
        description: t.description,
        parameters: Object.entries(t.parameters.properties).map(([name, prop]: [string, any]) => ({
          name,
          type: prop.type,
          description: prop.description,
          required: t.parameters.required?.includes(name) ?? false,
          enum: prop.enum,
        })),
        category: 'utility' as const,
        version: '1.0.0',
      }));

      const onChunk = (chunk: { messageId: string; delta: string; done: boolean }) => {
        if (chunk.delta) {
          reply.raw.write(`data: ${JSON.stringify({
            type: 'chunk',
            messageId: chunk.messageId,
            delta: chunk.delta,
          })}\n\n`);
        }
      };

      // Tool execution loop - keep calling until no more tool calls
      let currentMessages = [...messages];
      let finalContent = '';
      let iterationCount = 0;
      const maxIterations = 10; // Prevent infinite loops

      while (iterationCount < maxIterations) {
        iterationCount++;

        const completionRequest: CompletionRequest = {
          messages: currentMessages,
          userId,
          systemPrompt,
          tools: tools.length > 0 ? tools : undefined,
        };

        const result = await generateStreamingCompletion(
          completionRequest,
          assistantMessageId,
          onChunk
        );

        finalContent = result.content;

        // If no tool calls, we're done
        if (!result.toolCalls || result.toolCalls.length === 0) {
          break;
        }

        // Execute tool calls
        logger.debug({
          toolCalls: result.toolCalls.map((tc) => tc.name),
          iterationCount,
        }, 'Executing tool calls');

        // Add assistant message with tool calls
        const assistantWithToolCalls: Message = {
          id: uuidv4(),
          conversationId: body.conversationId,
          role: 'assistant',
          content: [
            ...(result.content ? [{ type: 'text' as const, text: result.content }] : []),
            ...result.toolCalls.map((tc) => ({
              type: 'tool_call' as const,
              toolCallId: tc.id,
              toolName: tc.name,
              arguments: tc.arguments,
            })),
          ],
          status: 'complete' as const,
          createdAt: new Date().toISOString(),
        };
        currentMessages.push(assistantWithToolCalls);

        // Execute each tool and add results
        for (const toolCall of result.toolCalls) {
          // Send tool start event to client
          reply.raw.write(`data: ${JSON.stringify({
            type: 'tool_start',
            toolCallId: toolCall.id,
            toolName: toolCall.name,
            arguments: toolCall.arguments,
          })}\n\n`);

          // Create tool context
          const toolContext: ToolContext = {
            userId,
            conversationId: body.conversationId,
            messageId: assistantMessageId,
            timestamp: new Date().toISOString(),
          };

          // Execute the tool
          const executionResult = await toolExecutor.execute(
            toolCall.name,
            toolCall.arguments,
            toolContext
          );

          // Send tool complete event to client
          reply.raw.write(`data: ${JSON.stringify({
            type: 'tool_complete',
            toolCallId: toolCall.id,
            toolName: toolCall.name,
            success: executionResult.result.success,
            result: executionResult.result.data,
            error: executionResult.result.error,
          })}\n\n`);

          logger.debug({
            toolName: toolCall.name,
            success: executionResult.result.success,
            executionTimeMs: executionResult.executionTimeMs,
          }, 'Tool execution completed');

          // Add tool result message
          const toolResultMessage: Message = {
            id: uuidv4(),
            conversationId: body.conversationId,
            role: 'tool',
            content: [
              {
                type: 'tool_result' as const,
                toolCallId: toolCall.id,
                result: executionResult.result.data,
                error: executionResult.result.error?.message,
              },
            ],
            status: 'complete' as const,
            createdAt: new Date().toISOString(),
          };
          currentMessages.push(toolResultMessage);
        }
      }

      if (iterationCount >= maxIterations) {
        logger.warn({ conversationId: body.conversationId }, 'Tool execution loop reached max iterations');
      }

      // Save assistant message
      await query(
        `INSERT INTO messages (id, conversation_id, role, content, status, parent_id, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          assistantMessageId,
          body.conversationId,
          'assistant',
          JSON.stringify([{ type: 'text', text: finalContent }]),
          'complete',
          userMessageId,
          new Date().toISOString(),
        ]
      );

      // Update conversation
      await query(
        `UPDATE conversations SET
          last_message_at = $2,
          updated_at = $2,
          metadata = jsonb_set(metadata, '{totalMessages}', ((metadata->>'totalMessages')::int + 2)::text::jsonb)
         WHERE id = $1`,
        [body.conversationId, new Date().toISOString()]
      );

      // Send completion event
      reply.raw.write(`data: ${JSON.stringify({
        type: 'complete',
        messageId: assistantMessageId,
        content: finalContent,
      })}\n\n`);

      reply.raw.write('data: [DONE]\n\n');
      reply.raw.end();

      logger.info({
        conversationId: body.conversationId,
        userMessageId,
        assistantMessageId,
      }, 'Chat message completed');

      // === PHASE 1: MEMORY EXTRACTION (async, non-blocking) ===
      // Extract memories and learn from this interaction in background
      setImmediate(async () => {
        try {
          // Create message objects for memory extraction
          const userMsg: Message = {
            id: userMessageId,
            conversationId: body.conversationId,
            role: 'user',
            content: [{ type: 'text', text: body.content }],
            status: 'complete',
            createdAt: now,
          };

          const assistantMsg: Message = {
            id: assistantMessageId,
            conversationId: body.conversationId,
            role: 'assistant',
            content: [{ type: 'text', text: finalContent }],
            status: 'complete',
            createdAt: new Date().toISOString(),
          };

          // Learn from this interaction (updates personality profile)
          const observations = await learnFromInteraction(userId, userMsg, assistantMsg);

          if (observations.length > 0) {
            logger.debug({
              userId,
              observationCount: observations.length,
              types: observations.map((o) => o.type),
            }, 'Learned from interaction');
          }

          // Extract memories every few messages (not every single one to save API calls)
          // Get current message count for this conversation
          const countResult = await query<{ count: string }>(
            'SELECT COUNT(*) as count FROM messages WHERE conversation_id = $1',
            [body.conversationId]
          );
          const messageCount = parseInt(countResult.rows[0]?.count ?? '0', 10);

          // Extract memories every 6 messages (3 exchanges)
          if (messageCount > 0 && messageCount % 6 === 0) {
            const extractionResult = await extractMemoriesFromConversation(
              userId,
              [...messages, userMsg, assistantMsg],
              body.conversationId
            );

            if (extractionResult.memoriesCreated.length > 0 || extractionResult.memoriesUpdated.length > 0) {
              logger.info({
                userId,
                conversationId: body.conversationId,
                memoriesCreated: extractionResult.memoriesCreated.length,
                memoriesUpdated: extractionResult.memoriesUpdated.length,
              }, 'Memories extracted from conversation');

              // Update conversation metadata
              await query(
                `UPDATE conversations SET
                  metadata = jsonb_set(metadata, '{memoryExtractions}', ((metadata->>'memoryExtractions')::int + 1)::text::jsonb)
                 WHERE id = $1`,
                [body.conversationId]
              );
            }
          }
        } catch (memoryError) {
          // Log but don't fail - memory extraction is non-critical
          logger.warn({ error: memoryError, userId }, 'Failed to extract memories');
        }
      });
    } catch (error) {
      logger.error({ error, conversationId: body.conversationId }, 'Chat message failed');

      reply.raw.write(`data: ${JSON.stringify({
        type: 'error',
        error: 'Failed to generate response',
      })}\n\n`);
      reply.raw.end();
    }
  });

  /**
   * Generate title for a conversation
   */
  app.post('/conversations/:id/generate-title', async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = ConversationIdParams.parse(request.params);

    // Get conversation messages
    const msgResult = await query<{
      id: string;
      conversation_id: string;
      role: string;
      content: object[];
      status: string;
      created_at: string;
    }>(
      `SELECT id, conversation_id, role, content, status, created_at
       FROM messages
       WHERE conversation_id = $1 AND status = 'complete'
       ORDER BY created_at ASC
       LIMIT 10`,
      [id]
    );

    if (msgResult.rows.length === 0) {
      throw new ValidationError('Conversation has no messages');
    }

    const messages: Message[] = msgResult.rows.map((row) => ({
      id: row.id,
      conversationId: row.conversation_id,
      role: row.role as Message['role'],
      content: row.content as Message['content'],
      status: row.status as Message['status'],
      createdAt: row.created_at,
    }));

    const title = await generateConversationTitle(messages);

    // Update conversation
    await query(
      `UPDATE conversations SET title = $2, updated_at = $3 WHERE id = $1`,
      [id, title, new Date().toISOString()]
    );

    logger.info({ conversationId: id, title }, 'Conversation title generated');
    return reply.send({ title });
  });

  logger.info('Chat routes registered');
}

export default registerChatRoutes;
