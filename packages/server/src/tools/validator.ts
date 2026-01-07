/**
 * Tool Input/Output Validation with Zod
 *
 * Provides validation utilities for tool parameters and results.
 */

import { z, ZodError, ZodSchema } from 'zod';
import type { ZodIssue } from 'zod';
import { ToolContextSchema } from '@ash/shared';
import type { ToolValidationError, ToolContext } from '@ash/shared';
import type { ToolResult } from './base/tool.base.js';

/**
 * Validation result wrapper
 */
export interface ValidationResult<T> {
  success: boolean;
  data?: T;
  errors?: ToolValidationError[];
}

/**
 * Convert Zod issues to ToolValidationError format
 */
export function zodIssuesToValidationErrors(
  issues: ZodIssue[]
): ToolValidationError[] {
  return issues.map((issue) => ({
    parameter: issue.path.join('.'),
    message: issue.message,
    expected: issue.code === 'invalid_type' ? issue.expected : undefined,
    received: issue.code === 'invalid_type' ? issue.received : undefined,
  }));
}

/**
 * Validate input against a Zod schema
 *
 * @param schema - Zod schema to validate against
 * @param input - Input to validate
 * @returns Validation result with data or errors
 */
export function validateInput<T>(
  schema: ZodSchema<T>,
  input: unknown
): ValidationResult<T> {
  const result = schema.safeParse(input);

  if (result.success) {
    return {
      success: true,
      data: result.data,
    };
  }

  return {
    success: false,
    errors: zodIssuesToValidationErrors(result.error.issues),
  };
}

/**
 * Validate tool context
 *
 * @param context - Context to validate
 * @returns Validation result with data or errors
 */
export function validateContext(
  context: unknown
): ValidationResult<ToolContext> {
  return validateInput(ToolContextSchema, context);
}

/**
 * Tool result validation schema
 */
export const ToolResultValidationSchema = z.object({
  success: z.boolean(),
  data: z.unknown().optional(),
  error: z
    .object({
      code: z.string(),
      message: z.string(),
      details: z.unknown().optional(),
    })
    .optional(),
  displayContent: z
    .object({
      type: z.enum(['text', 'markdown', 'html', 'json', 'table', 'chart']),
      content: z.union([z.string(), z.record(z.unknown())]),
      title: z.string().optional(),
    })
    .optional(),
  metadata: z
    .object({
      cached: z.boolean().optional(),
      truncated: z.boolean().optional(),
      executionTimeMs: z.number().optional(),
      source: z.string().optional(),
    })
    .optional(),
});

/**
 * Validate tool result
 *
 * @param result - Result to validate
 * @returns Validation result with data or errors
 */
export function validateToolResult(
  result: unknown
): ValidationResult<ToolResult> {
  return validateInput(ToolResultValidationSchema, result);
}

/**
 * Create a validation error result
 */
export function createValidationErrorResult(
  errors: ToolValidationError[]
): ToolResult {
  return {
    success: false,
    error: {
      code: 'VALIDATION_ERROR',
      message: 'Input validation failed',
      details: errors,
    },
  };
}

/**
 * Create a schema validation error result from ZodError
 */
export function createZodErrorResult(error: ZodError): ToolResult {
  return createValidationErrorResult(
    zodIssuesToValidationErrors(error.issues)
  );
}

/**
 * Sanitize input to remove potentially dangerous content
 *
 * @param input - Input to sanitize
 * @param options - Sanitization options
 * @returns Sanitized input
 */
export function sanitizeInput(
  input: Record<string, unknown>,
  options: {
    maxStringLength?: number;
    maxArrayLength?: number;
    maxObjectDepth?: number;
    removeNullUndefined?: boolean;
    trimStrings?: boolean;
  } = {}
): Record<string, unknown> {
  const {
    maxStringLength = 10000,
    maxArrayLength = 1000,
    maxObjectDepth = 10,
    removeNullUndefined = true,
    trimStrings = true,
  } = options;

  const sanitize = (
    value: unknown,
    depth: number = 0
  ): unknown => {
    if (depth > maxObjectDepth) {
      return '[Max depth exceeded]';
    }

    if (value === null || value === undefined) {
      return removeNullUndefined ? undefined : value;
    }

    if (typeof value === 'string') {
      let sanitized = value;
      if (trimStrings) {
        sanitized = sanitized.trim();
      }
      if (sanitized.length > maxStringLength) {
        sanitized = sanitized.substring(0, maxStringLength) + '...[truncated]';
      }
      return sanitized;
    }

    if (typeof value === 'number' || typeof value === 'boolean') {
      return value;
    }

    if (Array.isArray(value)) {
      const sanitized = value
        .slice(0, maxArrayLength)
        .map((item) => sanitize(item, depth + 1))
        .filter((item) => item !== undefined);
      return sanitized;
    }

    if (typeof value === 'object') {
      const sanitized: Record<string, unknown> = {};
      for (const [key, val] of Object.entries(value)) {
        const sanitizedVal = sanitize(val, depth + 1);
        if (sanitizedVal !== undefined) {
          sanitized[key] = sanitizedVal;
        }
      }
      return sanitized;
    }

    return value;
  };

  return sanitize(input) as Record<string, unknown>;
}

/**
 * Coerce input values to expected types where possible
 *
 * @param input - Input to coerce
 * @param schema - Schema with expected types
 * @returns Coerced input
 */
export function coerceInput(
  input: Record<string, unknown>,
  schema: ZodSchema
): Record<string, unknown> {
  // Get the schema shape if it's an object schema
  const def = schema._def;
  if (def.typeName !== 'ZodObject') {
    return input;
  }

  const shape = def.shape();
  const coerced: Record<string, unknown> = { ...input };

  for (const [key, fieldSchema] of Object.entries(shape)) {
    const value = input[key];
    if (value === undefined) continue;

    const fieldDef = (fieldSchema as ZodSchema)._def;
    const typeName = fieldDef.typeName;

    // Handle optional/nullable wrappers
    let innerTypeName = typeName;
    let innerDef = fieldDef;
    if (typeName === 'ZodOptional' || typeName === 'ZodNullable') {
      innerDef = fieldDef.innerType._def;
      innerTypeName = innerDef.typeName;
    }

    // Coerce based on expected type
    switch (innerTypeName) {
      case 'ZodNumber':
        if (typeof value === 'string') {
          const num = parseFloat(value);
          if (!isNaN(num)) {
            coerced[key] = num;
          }
        }
        break;

      case 'ZodBoolean':
        if (typeof value === 'string') {
          if (value.toLowerCase() === 'true') coerced[key] = true;
          if (value.toLowerCase() === 'false') coerced[key] = false;
        }
        if (typeof value === 'number') {
          coerced[key] = value !== 0;
        }
        break;

      case 'ZodArray':
        if (typeof value === 'string') {
          try {
            const parsed = JSON.parse(value);
            if (Array.isArray(parsed)) {
              coerced[key] = parsed;
            }
          } catch {
            // Keep original value
          }
        }
        break;

      case 'ZodObject':
        if (typeof value === 'string') {
          try {
            const parsed = JSON.parse(value);
            if (typeof parsed === 'object' && parsed !== null) {
              coerced[key] = parsed;
            }
          } catch {
            // Keep original value
          }
        }
        break;
    }
  }

  return coerced;
}

/**
 * Validate and sanitize input in one step
 */
export function validateAndSanitize<T>(
  schema: ZodSchema<T>,
  input: unknown,
  sanitizeOptions?: Parameters<typeof sanitizeInput>[1]
): ValidationResult<T> {
  // First sanitize if input is an object
  const sanitized =
    typeof input === 'object' && input !== null
      ? sanitizeInput(input as Record<string, unknown>, sanitizeOptions)
      : input;

  // Then validate
  return validateInput(schema, sanitized);
}

/**
 * Create a strict validation function that throws on failure
 */
export function createStrictValidator<T>(
  schema: ZodSchema<T>
): (input: unknown) => T {
  return (input: unknown): T => {
    const result = validateInput(schema, input);
    if (!result.success) {
      const errorMessages = result.errors
        ?.map((e) => `${e.parameter}: ${e.message}`)
        .join(', ');
      throw new Error(`Validation failed: ${errorMessages}`);
    }
    return result.data!;
  };
}

export default {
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
};
