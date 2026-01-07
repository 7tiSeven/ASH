/**
 * Tool Executor
 *
 * Handles execution of tools with validation, error handling, and logging.
 */

import { v4 as uuidv4 } from 'uuid';
import { ZodError } from 'zod';
import type { ToolContext, ToolExecutionStatus } from '@ash/shared';
import { BaseTool } from './base/tool.base.js';
import type { ToolResult } from './base/tool.base.js';
import { toolRegistry } from './registry.js';
import {
  validateContext,
  createZodErrorResult,
  coerceInput,
  sanitizeInput,
} from './validator.js';

/**
 * Tool call for batch execution
 */
export interface ToolCall {
  id?: string;
  toolName: string;
  input: Record<string, unknown>;
}

/**
 * Execution result with metadata
 */
export interface ExecutionResult {
  toolCallId: string;
  toolName: string;
  status: ToolExecutionStatus;
  result: ToolResult;
  executionTimeMs: number;
  timestamp: string;
  retryCount: number;
}

/**
 * Executor options
 */
export interface ExecutorOptions {
  /**
   * Whether to validate input before execution
   */
  validateInput?: boolean;

  /**
   * Whether to sanitize input
   */
  sanitizeInput?: boolean;

  /**
   * Whether to coerce input types
   */
  coerceTypes?: boolean;

  /**
   * Whether to update usage stats after execution
   */
  trackUsage?: boolean;

  /**
   * Custom logger function
   */
  logger?: (level: 'info' | 'warn' | 'error', message: string, data?: unknown) => void;

  /**
   * Retry configuration
   */
  retry?: {
    maxRetries: number;
    backoffMs: number;
    backoffMultiplier: number;
    retryableErrors?: string[];
  };
}

/**
 * Default executor options
 */
const defaultOptions: Required<ExecutorOptions> = {
  validateInput: true,
  sanitizeInput: true,
  coerceTypes: true,
  trackUsage: true,
  logger: (level, message, data) => {
    const timestamp = new Date().toISOString();
    console[level](`[${timestamp}] [ToolExecutor] ${message}`, data || '');
  },
  retry: {
    maxRetries: 3,
    backoffMs: 1000,
    backoffMultiplier: 2,
    retryableErrors: ['TIMEOUT', 'RATE_LIMITED', 'NETWORK_ERROR'],
  },
};

/**
 * Tool Executor class
 */
export class ToolExecutor {
  private options: Required<ExecutorOptions>;

  constructor(options: ExecutorOptions = {}) {
    this.options = { ...defaultOptions, ...options };
  }

  /**
   * Execute a single tool
   *
   * @param toolName - Name of the tool to execute
   * @param input - Input parameters
   * @param context - Execution context
   * @returns Execution result
   */
  async execute(
    toolName: string,
    input: Record<string, unknown>,
    context: ToolContext
  ): Promise<ExecutionResult> {
    const toolCallId = uuidv4();
    const startTime = Date.now();
    let retryCount = 0;

    this.log('info', `Executing tool: ${toolName}`, { toolCallId, input });

    // Get the tool
    const tool = toolRegistry.getTool(toolName);
    if (!tool) {
      return this.createErrorResult(
        toolCallId,
        toolName,
        'TOOL_NOT_FOUND',
        `Tool '${toolName}' is not registered`,
        startTime,
        retryCount
      );
    }

    // Check if tool is enabled
    if (!tool.enabled) {
      return this.createErrorResult(
        toolCallId,
        toolName,
        'TOOL_DISABLED',
        `Tool '${toolName}' is currently disabled`,
        startTime,
        retryCount
      );
    }

    // Check if tool is deprecated
    if (tool.deprecated) {
      this.log('warn', `Tool '${toolName}' is deprecated`, {
        message: tool.deprecationMessage,
      });
    }

    // Validate context
    const contextValidation = validateContext(context);
    if (!contextValidation.success) {
      return this.createErrorResult(
        toolCallId,
        toolName,
        'INVALID_CONTEXT',
        'Invalid execution context',
        startTime,
        retryCount,
        contextValidation.errors
      );
    }

    // Process input
    let processedInput = input;

    if (this.options.sanitizeInput) {
      processedInput = sanitizeInput(processedInput);
    }

    if (this.options.coerceTypes) {
      processedInput = coerceInput(processedInput, tool.parameters);
    }

    // Validate input
    if (this.options.validateInput) {
      const inputValidation = tool.safeValidateInput(processedInput);
      if (!inputValidation.success) {
        return {
          toolCallId,
          toolName,
          status: 'error',
          result: createZodErrorResult(inputValidation.error),
          executionTimeMs: Date.now() - startTime,
          timestamp: new Date().toISOString(),
          retryCount,
        };
      }
      processedInput = inputValidation.data;
    }

    // Execute with retry logic
    return this.executeWithRetry(
      tool,
      toolCallId,
      processedInput,
      context,
      startTime
    );
  }

  /**
   * Execute with retry logic
   */
  private async executeWithRetry(
    tool: BaseTool,
    toolCallId: string,
    input: Record<string, unknown>,
    context: ToolContext,
    startTime: number
  ): Promise<ExecutionResult> {
    const { maxRetries, backoffMs, backoffMultiplier, retryableErrors } =
      this.options.retry;

    let lastError: Error | undefined;
    let retryCount = 0;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        // Execute the tool
        const timeout = context.timeout || 30000;
        const result = await this.executeWithTimeout(
          () => tool.execute(input, context),
          timeout
        );

        // Success
        const executionTimeMs = Date.now() - startTime;

        if (this.options.trackUsage) {
          toolRegistry.updateUsageStats(
            tool.name,
            result.success,
            executionTimeMs
          );
        }

        this.log('info', `Tool execution completed: ${tool.name}`, {
          toolCallId,
          success: result.success,
          executionTimeMs,
        });

        return {
          toolCallId,
          toolName: tool.name,
          status: result.success ? 'success' : 'error',
          result,
          executionTimeMs,
          timestamp: new Date().toISOString(),
          retryCount,
        };
      } catch (error) {
        lastError = error as Error;
        const errorCode = this.getErrorCode(error);

        // Check if error is retryable
        if (
          retryableErrors.includes(errorCode) &&
          attempt < maxRetries
        ) {
          retryCount++;
          const delay = backoffMs * Math.pow(backoffMultiplier, attempt);

          this.log('warn', `Retrying tool execution: ${tool.name}`, {
            toolCallId,
            attempt: attempt + 1,
            maxRetries,
            delay,
            error: lastError.message,
          });

          await this.sleep(delay);
          continue;
        }

        // Non-retryable error or max retries reached
        break;
      }
    }

    // All retries failed
    const executionTimeMs = Date.now() - startTime;

    if (this.options.trackUsage) {
      toolRegistry.updateUsageStats(tool.name, false, executionTimeMs);
    }

    this.log('error', `Tool execution failed: ${tool.name}`, {
      toolCallId,
      error: lastError?.message,
      retryCount,
    });

    return {
      toolCallId,
      toolName: tool.name,
      status: 'error',
      result: {
        success: false,
        error: {
          code: this.getErrorCode(lastError),
          message: lastError?.message || 'Unknown error',
          details: lastError,
        },
      },
      executionTimeMs,
      timestamp: new Date().toISOString(),
      retryCount,
    };
  }

  /**
   * Execute many tools in batch
   *
   * @param calls - Array of tool calls
   * @param context - Execution context (shared for all)
   * @param options - Batch execution options
   * @returns Array of execution results
   */
  async executeMany(
    calls: ToolCall[],
    context: ToolContext,
    options: {
      parallel?: boolean;
      stopOnError?: boolean;
      maxConcurrency?: number;
    } = {}
  ): Promise<ExecutionResult[]> {
    const { parallel = true, stopOnError = false, maxConcurrency = 10 } = options;

    this.log('info', `Executing batch of ${calls.length} tools`, {
      parallel,
      stopOnError,
      maxConcurrency,
    });

    if (!parallel) {
      // Sequential execution
      const results: ExecutionResult[] = [];

      for (const call of calls) {
        const result = await this.execute(call.toolName, call.input, context);
        results.push(result);

        if (stopOnError && result.status === 'error') {
          this.log('warn', 'Batch execution stopped due to error', {
            toolName: call.toolName,
            error: result.result.error,
          });
          break;
        }
      }

      return results;
    }

    // Parallel execution with concurrency limit
    const results: ExecutionResult[] = [];
    const executing: Promise<void>[] = [];

    for (const call of calls) {
      const promise = (async () => {
        const result = await this.execute(call.toolName, call.input, context);
        results.push(result);
      })();

      executing.push(promise);

      // Wait if at max concurrency
      if (executing.length >= maxConcurrency) {
        await Promise.race(executing);
        // Remove completed promises
        for (let i = executing.length - 1; i >= 0; i--) {
          // Check if promise is resolved by racing with resolved promise
          const status = await Promise.race([
            executing[i].then(() => 'resolved'),
            Promise.resolve('pending'),
          ]);
          if (status === 'resolved') {
            executing.splice(i, 1);
          }
        }
      }
    }

    // Wait for remaining
    await Promise.all(executing);

    return results;
  }

  /**
   * Execute with timeout
   */
  private async executeWithTimeout<T>(
    fn: () => Promise<T>,
    timeoutMs: number
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        reject(new Error('TIMEOUT'));
      }, timeoutMs);

      fn()
        .then((result) => {
          clearTimeout(timeoutId);
          resolve(result);
        })
        .catch((error) => {
          clearTimeout(timeoutId);
          reject(error);
        });
    });
  }

  /**
   * Create an error result
   */
  private createErrorResult(
    toolCallId: string,
    toolName: string,
    code: string,
    message: string,
    startTime: number,
    retryCount: number,
    details?: unknown
  ): ExecutionResult {
    this.log('error', message, { toolCallId, code, details });

    return {
      toolCallId,
      toolName,
      status: 'error',
      result: {
        success: false,
        error: { code, message, details },
      },
      executionTimeMs: Date.now() - startTime,
      timestamp: new Date().toISOString(),
      retryCount,
    };
  }

  /**
   * Get error code from error object
   */
  private getErrorCode(error: unknown): string {
    if (error instanceof Error) {
      if (error.message === 'TIMEOUT') return 'TIMEOUT';
      if (error.message.includes('rate limit')) return 'RATE_LIMITED';
      if (error.message.includes('network') || error.message.includes('fetch'))
        return 'NETWORK_ERROR';
    }
    return 'EXECUTION_ERROR';
  }

  /**
   * Log message
   */
  private log(
    level: 'info' | 'warn' | 'error',
    message: string,
    data?: unknown
  ): void {
    this.options.logger(level, message, data);
  }

  /**
   * Sleep for a duration
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

// Export singleton instance
export const toolExecutor = new ToolExecutor();

// Export class for custom instances
export { ToolExecutor as ToolExecutorClass };

export default toolExecutor;
