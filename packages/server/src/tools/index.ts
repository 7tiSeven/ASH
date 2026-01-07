/**
 * ASH Tool Plugin System
 *
 * Extensible tool framework for AI assistant capabilities.
 *
 * This module provides:
 * - BaseTool: Abstract base class for creating tools
 * - ToolRegistry: Central registry for tool management
 * - ToolExecutor: Execution engine with validation and error handling
 * - Validator: Input/output validation utilities
 * - Builtin Tools: Pre-built tools for common tasks
 *
 * @example
 * ```typescript
 * import { BaseTool, toolRegistry, toolExecutor, registerBuiltinTools } from './tools';
 *
 * // Register all builtin tools
 * await registerBuiltinTools();
 *
 * // Execute a tool
 * const result = await toolExecutor.execute(
 *   'calculator',
 *   { operation: 'add', numbers: [1, 2, 3] },
 *   context
 * );
 *
 * // Get OpenAI function definitions
 * const functions = toolRegistry.getToolsForOpenAI();
 * ```
 */

// Base tool class and types
import { BaseTool } from './base/index.js';
export { BaseTool };
export type {
  ToolResult,
  ToolLifecycleHooks,
  OpenAIFunctionDefinition,
  OpenAIFunctionParameter,
  ToolExample,
} from './base/index.js';

// Tool registry
import { toolRegistry, ToolRegistry } from './registry.js';
export { toolRegistry, ToolRegistry };
export type { PluginManifest, ToolSuggestion } from './registry.js';

// Tool executor
import { toolExecutor, ToolExecutorClass } from './executor.js';
export { toolExecutor, ToolExecutorClass };
export type { ToolCall, ExecutionResult, ExecutorOptions } from './executor.js';

// Validation utilities
export {
  validateInput,
  validateContext,
  validateToolResult,
  createValidationErrorResult,
  createZodErrorResult,
  sanitizeInput,
  coerceInput,
  validateAndSanitize,
  createStrictValidator,
  zodIssuesToValidationErrors,
  ToolResultValidationSchema,
} from './validator.js';
export type { ValidationResult } from './validator.js';

// Builtin tools
export {
  WebSearchTool,
  CalendarTool,
  WeatherTool,
  CodeAssistantTool,
  NotesTool,
  CalculatorTool,
  registerBuiltinTools,
  createBuiltinTools,
  getBuiltinToolClass,
  builtinToolClasses,
  builtinCategories,
} from './builtin/index.js';

// Re-export shared types
export type {
  ToolCategory,
  ToolContext,
  ToolExecutionMode,
  ToolExecutionStatus,
  ToolPermissions,
  ToolRateLimit,
  ToolValidationError,
} from '@ash/shared';

/**
 * Initialize the tool system with all builtin tools
 *
 * @returns Promise that resolves when initialization is complete
 */
export async function initializeToolSystem(): Promise<void> {
  const { registerBuiltinTools } = await import('./builtin');
  await registerBuiltinTools();
  console.log('Tool system initialized with builtin tools');
}

/**
 * Tool system configuration options
 */
export interface ToolSystemConfig {
  /**
   * Whether to register builtin tools on initialization
   */
  registerBuiltins?: boolean;

  /**
   * Custom logger function
   */
  logger?: (level: 'info' | 'warn' | 'error', message: string, data?: unknown) => void;

  /**
   * Paths to external plugins to load
   */
  externalPlugins?: string[];

  /**
   * Default execution options
   */
  executionDefaults?: {
    timeout?: number;
    maxRetries?: number;
    validateInput?: boolean;
    sanitizeInput?: boolean;
  };
}

/**
 * Configure and initialize the tool system
 *
 * @param config - Configuration options
 * @returns Promise that resolves when configuration is complete
 */
export async function configureToolSystem(
  config: ToolSystemConfig = {}
): Promise<void> {
  const {
    registerBuiltins = true,
    externalPlugins = [],
    logger,
  } = config;

  if (logger) {
    // Would configure logger here
    logger('info', 'Configuring tool system', config);
  }

  // Register builtin tools if requested
  if (registerBuiltins) {
    await initializeToolSystem();
  }

  // Load external plugins
  for (const pluginPath of externalPlugins) {
    try {
      await toolRegistry.loadExternalPlugin(pluginPath);
      logger?.('info', `Loaded external plugin: ${pluginPath}`);
    } catch (error) {
      logger?.('error', `Failed to load plugin: ${pluginPath}`, error);
    }
  }
}

// Default export for convenient importing
export default {
  BaseTool,
  toolRegistry,
  toolExecutor,
  initializeToolSystem,
  configureToolSystem,
};
