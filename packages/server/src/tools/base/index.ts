/**
 * Base Tool Module
 *
 * Exports the abstract base class and related types for tool development.
 */

export { BaseTool } from './tool.base.js';

export type {
  ToolResult,
  ToolLifecycleHooks,
  OpenAIFunctionDefinition,
  OpenAIFunctionParameter,
  ToolExample,
} from './tool.base.js';

export { BaseTool as default } from './tool.base.js';
