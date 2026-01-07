/**
 * Abstract base class for all ASH tools
 *
 * This provides the foundation for the extensible tool plugin system.
 * All tools must extend this class and implement the required methods.
 */

import { z, ZodSchema, ZodObject } from 'zod';
import type { ZodRawShape } from 'zod';
import type {
  ToolCategory,
  ToolContext,
  ToolExecutionMode,
  ToolPermissions,
  ToolRateLimit,
} from '@ash/shared';

/**
 * Extended tool result with display content for chat rendering
 */
export interface ToolResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  displayContent?: {
    type: 'text' | 'markdown' | 'html' | 'json' | 'table' | 'chart';
    content: string | Record<string, unknown>;
    title?: string;
  };
  metadata?: {
    cached?: boolean;
    truncated?: boolean;
    executionTimeMs?: number;
    source?: string;
  };
}

/**
 * Tool lifecycle hooks
 */
export interface ToolLifecycleHooks {
  /**
   * Called when the tool is installed/registered
   */
  onInstall?(): Promise<void>;

  /**
   * Called when the tool is uninstalled/unregistered
   */
  onUninstall?(): Promise<void>;

  /**
   * Validate tool credentials (API keys, tokens, etc.)
   */
  validateCredentials?(): Promise<{ valid: boolean; message?: string }>;
}

/**
 * Tool parameter definition for OpenAI function format
 */
export interface OpenAIFunctionParameter {
  type: string;
  description?: string;
  enum?: string[];
  items?: OpenAIFunctionParameter;
  properties?: Record<string, OpenAIFunctionParameter>;
  required?: string[];
  default?: unknown;
  minimum?: number;
  maximum?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
}

/**
 * OpenAI function definition format
 */
export interface OpenAIFunctionDefinition {
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, OpenAIFunctionParameter>;
    required?: string[];
  };
}

/**
 * Tool example for documentation and AI understanding
 */
export interface ToolExample {
  description: string;
  input: Record<string, unknown>;
  output: unknown;
}

/**
 * Abstract base class for all tools
 *
 * @template TInput - The input schema type
 * @template TOutput - The output data type
 */
export abstract class BaseTool<
  TInput extends ZodRawShape = ZodRawShape,
  TOutput = unknown,
> implements ToolLifecycleHooks {
  /**
   * Unique identifier for the tool (lowercase, hyphenated)
   */
  abstract readonly name: string;

  /**
   * Human-readable display name
   */
  abstract readonly displayName: string;

  /**
   * Description for AI understanding and user documentation
   */
  abstract readonly description: string;

  /**
   * Tool category for organization
   */
  abstract readonly category: ToolCategory;

  /**
   * Semantic version of the tool
   */
  readonly version: string = '1.0.0';

  /**
   * Zod schema for input validation
   */
  abstract readonly parameters: ZodObject<TInput>;

  /**
   * Execution mode
   */
  readonly executionMode: ToolExecutionMode = 'sync';

  /**
   * Permission requirements
   */
  readonly permissions: ToolPermissions = {
    requiresNetwork: false,
    requiresFileSystem: false,
    requiresUserApproval: false,
    scopes: [],
  };

  /**
   * Rate limiting configuration
   */
  readonly rateLimit?: ToolRateLimit;

  /**
   * Usage examples
   */
  readonly examples: ToolExample[] = [];

  /**
   * Tags for categorization and search
   */
  readonly tags: string[] = [];

  /**
   * Whether the tool is deprecated
   */
  readonly deprecated: boolean = false;

  /**
   * Deprecation message if applicable
   */
  readonly deprecationMessage?: string;

  /**
   * Whether the tool is enabled
   */
  enabled: boolean = true;

  /**
   * Execute the tool with validated input
   *
   * @param input - Validated input parameters
   * @param context - Execution context
   * @returns Tool result with success/error and display content
   */
  abstract execute(
    input: z.infer<ZodObject<TInput>>,
    context: ToolContext
  ): Promise<ToolResult<TOutput>>;

  /**
   * Optional: Called when the tool is installed/registered
   */
  async onInstall(): Promise<void> {
    // Override in subclass if needed
  }

  /**
   * Optional: Called when the tool is uninstalled/unregistered
   */
  async onUninstall(): Promise<void> {
    // Override in subclass if needed
  }

  /**
   * Optional: Validate tool credentials
   */
  async validateCredentials(): Promise<{ valid: boolean; message?: string }> {
    return { valid: true };
  }

  /**
   * Validate input against the parameter schema
   *
   * @param input - Raw input to validate
   * @returns Validated input or throws ZodError
   */
  validateInput(input: unknown): z.infer<ZodObject<TInput>> {
    return this.parameters.parse(input);
  }

  /**
   * Safe validation that returns result instead of throwing
   *
   * @param input - Raw input to validate
   * @returns Zod safe parse result
   */
  safeValidateInput(
    input: unknown
  ): z.SafeParseReturnType<unknown, z.infer<ZodObject<TInput>>> {
    return this.parameters.safeParse(input);
  }

  /**
   * Convert to OpenAI function format
   *
   * @returns OpenAI function definition
   */
  toOpenAIFunction(): OpenAIFunctionDefinition {
    const zodToOpenAI = (
      schema: ZodSchema,
      key?: string
    ): OpenAIFunctionParameter => {
      const def = schema._def;
      const typeName = def.typeName;

      // Handle different Zod types
      switch (typeName) {
        case 'ZodString':
          return {
            type: 'string',
            description: def.description,
            minLength: def.checks?.find(
              (c: { kind: string }) => c.kind === 'min'
            )?.value,
            maxLength: def.checks?.find(
              (c: { kind: string }) => c.kind === 'max'
            )?.value,
            pattern: def.checks?.find(
              (c: { kind: string }) => c.kind === 'regex'
            )?.regex?.source,
          };

        case 'ZodNumber':
          return {
            type: 'number',
            description: def.description,
            minimum: def.checks?.find(
              (c: { kind: string }) => c.kind === 'min'
            )?.value,
            maximum: def.checks?.find(
              (c: { kind: string }) => c.kind === 'max'
            )?.value,
          };

        case 'ZodBoolean':
          return {
            type: 'boolean',
            description: def.description,
          };

        case 'ZodEnum':
          return {
            type: 'string',
            description: def.description,
            enum: def.values,
          };

        case 'ZodArray':
          return {
            type: 'array',
            description: def.description,
            items: zodToOpenAI(def.type),
          };

        case 'ZodObject':
          const properties: Record<string, OpenAIFunctionParameter> = {};
          const shape = def.shape();
          const requiredFields: string[] = [];

          for (const [propKey, propSchema] of Object.entries(shape)) {
            properties[propKey] = zodToOpenAI(propSchema as ZodSchema, propKey);

            // Check if field is required (not optional, not nullable, no default)
            const propDef = (propSchema as ZodSchema)._def;
            if (
              propDef.typeName !== 'ZodOptional' &&
              propDef.typeName !== 'ZodNullable' &&
              !propDef.defaultValue
            ) {
              requiredFields.push(propKey);
            }
          }

          return {
            type: 'object',
            description: def.description,
            properties,
            required: requiredFields.length > 0 ? requiredFields : undefined,
          };

        case 'ZodOptional':
        case 'ZodNullable':
          return zodToOpenAI(def.innerType, key);

        case 'ZodDefault':
          const innerResult = zodToOpenAI(def.innerType, key);
          innerResult.default = def.defaultValue();
          return innerResult;

        case 'ZodUnion':
          // For unions, we try to simplify to basic types
          const unionTypes = def.options.map(
            (opt: ZodSchema) => zodToOpenAI(opt).type
          );
          return {
            type: unionTypes[0] || 'string',
            description: def.description,
          };

        default:
          return {
            type: 'string',
            description: def.description,
          };
      }
    };

    const paramResult = zodToOpenAI(this.parameters);

    return {
      name: this.name,
      description: this.description,
      parameters: {
        type: 'object',
        properties: paramResult.properties || {},
        required: paramResult.required,
      },
    };
  }

  /**
   * Create a success result
   */
  protected success(
    data: TOutput,
    displayContent?: ToolResult<TOutput>['displayContent'],
    metadata?: ToolResult<TOutput>['metadata']
  ): ToolResult<TOutput> {
    return {
      success: true,
      data,
      displayContent,
      metadata,
    };
  }

  /**
   * Create an error result
   */
  protected error(
    code: string,
    message: string,
    details?: unknown
  ): ToolResult<TOutput> {
    return {
      success: false,
      error: {
        code,
        message,
        details,
      },
    };
  }

  /**
   * Get tool definition for serialization
   */
  toDefinition() {
    return {
      id: this.name,
      name: this.displayName,
      description: this.description,
      category: this.category,
      version: this.version,
      executionMode: this.executionMode,
      permissions: this.permissions,
      rateLimit: this.rateLimit,
      examples: this.examples,
      tags: this.tags,
      deprecated: this.deprecated,
      deprecationMessage: this.deprecationMessage,
      enabled: this.enabled,
    };
  }
}

export default BaseTool;
