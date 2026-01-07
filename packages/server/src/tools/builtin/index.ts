/**
 * Builtin Tools Index
 *
 * Exports all builtin tools and provides a function to register them all.
 */

import { toolRegistry } from '../registry';

// Tool classes
export { WebSearchTool } from './web-search.tool';
export { CalendarTool } from './calendar.tool';
export { WeatherTool } from './weather.tool';
export { CodeAssistantTool } from './code-assistant.tool';
export { NotesTool } from './notes.tool';
export { CalculatorTool } from './calculator.tool';

// Import tool classes for registration
import { WebSearchTool } from './web-search.tool';
import { CalendarTool } from './calendar.tool';
import { WeatherTool } from './weather.tool';
import { CodeAssistantTool } from './code-assistant.tool';
import { NotesTool } from './notes.tool';
import { CalculatorTool } from './calculator.tool';

/**
 * All builtin tool classes
 */
export const builtinToolClasses = [
  WebSearchTool,
  CalendarTool,
  WeatherTool,
  CodeAssistantTool,
  NotesTool,
  CalculatorTool,
] as const;

/**
 * Tool categories available in builtin tools
 */
export const builtinCategories = [
  'search',
  'productivity',
  'code',
] as const;

/**
 * Register all builtin tools with the registry
 *
 * @returns Promise that resolves when all tools are registered
 */
export async function registerBuiltinTools(): Promise<void> {
  const registrationPromises = builtinToolClasses.map(async (ToolClass) => {
    const tool = new ToolClass();
    try {
      await toolRegistry.registerTool(tool, 'builtin');
      console.log(`Registered builtin tool: ${tool.name}`);
    } catch (error) {
      // Tool might already be registered
      if (
        error instanceof Error &&
        error.message.includes('already registered')
      ) {
        console.log(`Tool already registered: ${tool.name}`);
      } else {
        throw error;
      }
    }
  });

  await Promise.all(registrationPromises);
}

/**
 * Create instances of all builtin tools without registering
 *
 * @returns Array of tool instances
 */
export function createBuiltinTools() {
  return builtinToolClasses.map((ToolClass) => new ToolClass());
}

/**
 * Get builtin tool by name
 *
 * @param name - Tool name
 * @returns Tool class or undefined
 */
export function getBuiltinToolClass(name: string) {
  const toolMap: Record<string, typeof builtinToolClasses[number]> = {
    'web-search': WebSearchTool,
    calendar: CalendarTool,
    weather: WeatherTool,
    'code-assistant': CodeAssistantTool,
    notes: NotesTool,
    calculator: CalculatorTool,
  };

  return toolMap[name];
}

export default {
  registerBuiltinTools,
  createBuiltinTools,
  getBuiltinToolClass,
  builtinToolClasses,
  builtinCategories,
};
