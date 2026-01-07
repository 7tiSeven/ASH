/**
 * Tool Registry
 *
 * Central registry for all tools in the ASH system.
 * Handles registration, retrieval, and plugin loading.
 */

import { readFile, access } from 'fs/promises';
import { join, resolve } from 'path';
import type { ToolCategory } from '@ash/shared';
import { BaseTool } from './base/tool.base.js';
import type { OpenAIFunctionDefinition, ToolResult } from './base/tool.base.js';

/**
 * Plugin manifest schema
 */
export interface PluginManifest {
  name: string;
  version: string;
  description: string;
  author?: string;
  homepage?: string;
  license?: string;
  main: string; // Entry point file
  tools: string[]; // Array of tool class exports
  dependencies?: Record<string, string>;
  permissions?: string[];
  configuration?: {
    name: string;
    type: 'string' | 'number' | 'boolean';
    description: string;
    required?: boolean;
    default?: unknown;
  }[];
}

/**
 * Registered tool entry
 */
interface RegisteredTool {
  tool: BaseTool;
  registeredAt: Date;
  source: 'builtin' | 'plugin' | 'external';
  pluginName?: string;
  usageStats: {
    totalCalls: number;
    successCount: number;
    errorCount: number;
    avgExecutionTimeMs: number;
  };
}

/**
 * Tool suggestion result
 */
export interface ToolSuggestion {
  toolName: string;
  displayName: string;
  description: string;
  relevanceScore: number;
  matchReason: string;
}

/**
 * Tool registry singleton
 */
class ToolRegistry {
  private tools: Map<string, RegisteredTool> = new Map();
  private loadedPlugins: Map<string, PluginManifest> = new Map();
  private categoryIndex: Map<ToolCategory, Set<string>> = new Map();
  private tagIndex: Map<string, Set<string>> = new Map();

  /**
   * Register a tool
   *
   * @param tool - Tool instance to register
   * @param source - Source of the tool
   * @param pluginName - Name of the plugin if external
   */
  async registerTool(
    tool: BaseTool,
    source: 'builtin' | 'plugin' | 'external' = 'builtin',
    pluginName?: string
  ): Promise<void> {
    // Check if tool already exists
    if (this.tools.has(tool.name)) {
      throw new Error(`Tool '${tool.name}' is already registered`);
    }

    // Validate tool has required properties
    if (!tool.name || !tool.displayName || !tool.description) {
      throw new Error('Tool must have name, displayName, and description');
    }

    // Call onInstall lifecycle hook
    await tool.onInstall();

    // Register the tool
    this.tools.set(tool.name, {
      tool,
      registeredAt: new Date(),
      source,
      pluginName,
      usageStats: {
        totalCalls: 0,
        successCount: 0,
        errorCount: 0,
        avgExecutionTimeMs: 0,
      },
    });

    // Index by category
    if (!this.categoryIndex.has(tool.category)) {
      this.categoryIndex.set(tool.category, new Set());
    }
    this.categoryIndex.get(tool.category)!.add(tool.name);

    // Index by tags
    for (const tag of tool.tags) {
      if (!this.tagIndex.has(tag)) {
        this.tagIndex.set(tag, new Set());
      }
      this.tagIndex.get(tag)!.add(tool.name);
    }
  }

  /**
   * Unregister a tool
   *
   * @param name - Name of the tool to unregister
   */
  async unregisterTool(name: string): Promise<void> {
    const entry = this.tools.get(name);
    if (!entry) {
      throw new Error(`Tool '${name}' is not registered`);
    }

    // Call onUninstall lifecycle hook
    await entry.tool.onUninstall();

    // Remove from category index
    const categoryTools = this.categoryIndex.get(entry.tool.category);
    if (categoryTools) {
      categoryTools.delete(name);
    }

    // Remove from tag index
    for (const tag of entry.tool.tags) {
      const tagTools = this.tagIndex.get(tag);
      if (tagTools) {
        tagTools.delete(name);
      }
    }

    // Remove from main registry
    this.tools.delete(name);
  }

  /**
   * Get a tool by name
   *
   * @param name - Tool name
   * @returns Tool instance or undefined
   */
  getTool(name: string): BaseTool | undefined {
    return this.tools.get(name)?.tool;
  }

  /**
   * Get all registered tools
   *
   * @returns Array of all tools
   */
  getAllTools(): BaseTool[] {
    return Array.from(this.tools.values()).map((entry) => entry.tool);
  }

  /**
   * Get tools by category
   *
   * @param category - Tool category
   * @returns Array of tools in the category
   */
  getToolsByCategory(category: ToolCategory): BaseTool[] {
    const toolNames = this.categoryIndex.get(category);
    if (!toolNames) return [];

    return Array.from(toolNames)
      .map((name) => this.getTool(name))
      .filter((tool): tool is BaseTool => tool !== undefined);
  }

  /**
   * Get tools by tag
   *
   * @param tag - Tag to search for
   * @returns Array of tools with the tag
   */
  getToolsByTag(tag: string): BaseTool[] {
    const toolNames = this.tagIndex.get(tag);
    if (!toolNames) return [];

    return Array.from(toolNames)
      .map((name) => this.getTool(name))
      .filter((tool): tool is BaseTool => tool !== undefined);
  }

  /**
   * Get only enabled tools
   *
   * @returns Array of enabled tools
   */
  getEnabledTools(): BaseTool[] {
    return this.getAllTools().filter((tool) => tool.enabled);
  }

  /**
   * Convert all tools to OpenAI function format
   *
   * @param enabledOnly - Only include enabled tools
   * @returns Array of OpenAI function definitions
   */
  getToolsForOpenAI(enabledOnly = true): OpenAIFunctionDefinition[] {
    const tools = enabledOnly ? this.getEnabledTools() : this.getAllTools();
    return tools.map((tool) => tool.toOpenAIFunction());
  }

  /**
   * Load an external plugin from a manifest file
   *
   * @param manifestPath - Path to plugin manifest.json
   */
  async loadExternalPlugin(manifestPath: string): Promise<void> {
    // Resolve to absolute path
    const absolutePath = resolve(manifestPath);

    // Check if manifest exists
    try {
      await access(absolutePath);
    } catch {
      throw new Error(`Plugin manifest not found: ${absolutePath}`);
    }

    // Read and parse manifest
    const manifestContent = await readFile(absolutePath, 'utf-8');
    let manifest: PluginManifest;

    try {
      manifest = JSON.parse(manifestContent);
    } catch {
      throw new Error(`Invalid JSON in plugin manifest: ${absolutePath}`);
    }

    // Validate manifest
    this.validateManifest(manifest);

    // Check if plugin is already loaded
    if (this.loadedPlugins.has(manifest.name)) {
      throw new Error(`Plugin '${manifest.name}' is already loaded`);
    }

    // Load the main entry point
    const pluginDir = join(absolutePath, '..');
    const entryPoint = join(pluginDir, manifest.main);

    try {
      await access(entryPoint);
    } catch {
      throw new Error(`Plugin entry point not found: ${entryPoint}`);
    }

    // Dynamic import the plugin
    const pluginModule = await import(entryPoint);

    // Register each tool from the plugin
    for (const toolExport of manifest.tools) {
      const ToolClass = pluginModule[toolExport];

      if (!ToolClass) {
        throw new Error(
          `Tool class '${toolExport}' not found in plugin '${manifest.name}'`
        );
      }

      const tool = new ToolClass();

      if (!(tool instanceof BaseTool)) {
        throw new Error(
          `'${toolExport}' in plugin '${manifest.name}' must extend BaseTool`
        );
      }

      await this.registerTool(tool, 'plugin', manifest.name);
    }

    // Store loaded plugin
    this.loadedPlugins.set(manifest.name, manifest);
  }

  /**
   * Unload an external plugin
   *
   * @param pluginName - Name of the plugin to unload
   */
  async unloadPlugin(pluginName: string): Promise<void> {
    const manifest = this.loadedPlugins.get(pluginName);
    if (!manifest) {
      throw new Error(`Plugin '${pluginName}' is not loaded`);
    }

    // Find and unregister all tools from this plugin
    for (const [name, entry] of this.tools.entries()) {
      if (entry.pluginName === pluginName) {
        await this.unregisterTool(name);
      }
    }

    // Remove plugin from loaded list
    this.loadedPlugins.delete(pluginName);
  }

  /**
   * Validate plugin manifest
   */
  private validateManifest(manifest: PluginManifest): void {
    const required = ['name', 'version', 'description', 'main', 'tools'];

    for (const field of required) {
      if (!(field in manifest)) {
        throw new Error(`Plugin manifest missing required field: ${field}`);
      }
    }

    if (!Array.isArray(manifest.tools) || manifest.tools.length === 0) {
      throw new Error('Plugin manifest must have at least one tool');
    }
  }

  /**
   * Suggest relevant tools for a query (AI-powered suggestions)
   *
   * @param query - User query or intent
   * @returns Array of tool suggestions sorted by relevance
   */
  suggestMissingTools(query: string): ToolSuggestion[] {
    const suggestions: ToolSuggestion[] = [];
    const queryLower = query.toLowerCase();
    const queryWords = queryLower.split(/\s+/);

    for (const tool of this.getAllTools()) {
      if (!tool.enabled) continue;

      let relevanceScore = 0;
      const matchReasons: string[] = [];

      // Check name match
      if (tool.name.toLowerCase().includes(queryLower)) {
        relevanceScore += 10;
        matchReasons.push('name match');
      }

      // Check display name match
      if (tool.displayName.toLowerCase().includes(queryLower)) {
        relevanceScore += 8;
        matchReasons.push('display name match');
      }

      // Check description match
      const descLower = tool.description.toLowerCase();
      for (const word of queryWords) {
        if (word.length > 2 && descLower.includes(word)) {
          relevanceScore += 2;
          matchReasons.push(`description contains '${word}'`);
        }
      }

      // Check tag match
      for (const tag of tool.tags) {
        const tagLower = tag.toLowerCase();
        if (queryLower.includes(tagLower) || tagLower.includes(queryLower)) {
          relevanceScore += 5;
          matchReasons.push(`tag match: ${tag}`);
        }
      }

      // Check category match
      if (queryLower.includes(tool.category.toLowerCase())) {
        relevanceScore += 4;
        matchReasons.push(`category match: ${tool.category}`);
      }

      // Check example inputs
      for (const example of tool.examples) {
        if (example.description.toLowerCase().includes(queryLower)) {
          relevanceScore += 3;
          matchReasons.push('example match');
          break;
        }
      }

      // Add to suggestions if relevant
      if (relevanceScore > 0) {
        suggestions.push({
          toolName: tool.name,
          displayName: tool.displayName,
          description: tool.description,
          relevanceScore,
          matchReason: matchReasons.join(', '),
        });
      }
    }

    // Sort by relevance score (descending)
    return suggestions.sort((a, b) => b.relevanceScore - a.relevanceScore);
  }

  /**
   * Update tool usage statistics
   *
   * @param toolName - Name of the tool
   * @param success - Whether the execution was successful
   * @param executionTimeMs - Execution time in milliseconds
   */
  updateUsageStats(
    toolName: string,
    success: boolean,
    executionTimeMs: number
  ): void {
    const entry = this.tools.get(toolName);
    if (!entry) return;

    const stats = entry.usageStats;
    stats.totalCalls++;

    if (success) {
      stats.successCount++;
    } else {
      stats.errorCount++;
    }

    // Update rolling average execution time
    stats.avgExecutionTimeMs =
      (stats.avgExecutionTimeMs * (stats.totalCalls - 1) + executionTimeMs) /
      stats.totalCalls;
  }

  /**
   * Get usage statistics for a tool
   *
   * @param toolName - Name of the tool
   * @returns Usage statistics or undefined
   */
  getUsageStats(toolName: string) {
    return this.tools.get(toolName)?.usageStats;
  }

  /**
   * Get all loaded plugins
   *
   * @returns Map of plugin names to manifests
   */
  getLoadedPlugins(): Map<string, PluginManifest> {
    return new Map(this.loadedPlugins);
  }

  /**
   * Check if a tool is registered
   *
   * @param name - Tool name
   * @returns True if registered
   */
  hasTool(name: string): boolean {
    return this.tools.has(name);
  }

  /**
   * Get registry statistics
   */
  getStats() {
    const byCategory: Record<string, number> = {};
    for (const [category, tools] of this.categoryIndex) {
      byCategory[category] = tools.size;
    }

    const bySource: Record<string, number> = {
      builtin: 0,
      plugin: 0,
      external: 0,
    };
    for (const entry of this.tools.values()) {
      bySource[entry.source]++;
    }

    return {
      totalTools: this.tools.size,
      enabledTools: this.getEnabledTools().length,
      loadedPlugins: this.loadedPlugins.size,
      byCategory,
      bySource,
    };
  }

  /**
   * Clear all registered tools (mainly for testing)
   */
  async clear(): Promise<void> {
    // Uninstall all tools
    for (const [name] of this.tools) {
      await this.unregisterTool(name);
    }

    this.loadedPlugins.clear();
    this.categoryIndex.clear();
    this.tagIndex.clear();
  }
}

// Export singleton instance
export const toolRegistry = new ToolRegistry();

// Export class for testing
export { ToolRegistry };

export default toolRegistry;
