/**
 * Web Search Tool
 *
 * Performs web searches via SerpAPI or DuckDuckGo.
 */

import { z } from 'zod';
import type { ToolContext, ToolCategory } from '@ash/shared';
import { BaseTool } from '../base/tool.base.js';
import type { ToolResult } from '../base/tool.base.js';

/**
 * Search result item
 */
export interface SearchResultItem {
  title: string;
  link: string;
  snippet: string;
  position: number;
  source?: string;
  date?: string;
}

/**
 * Search result output
 */
export interface WebSearchOutput {
  query: string;
  totalResults: number;
  results: SearchResultItem[];
  searchEngine: 'serpapi' | 'duckduckgo';
  relatedSearches?: string[];
}

/**
 * Web Search Tool
 *
 * Searches the web using SerpAPI or DuckDuckGo as fallback.
 */
export class WebSearchTool extends BaseTool<
  {
    query: z.ZodString;
    numResults: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    searchType: z.ZodDefault<z.ZodOptional<z.ZodEnum<['web', 'news', 'images']>>>;
    region: z.ZodDefault<z.ZodOptional<z.ZodString>>;
    safeSearch: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
  },
  WebSearchOutput
> {
  readonly name = 'web-search';
  readonly displayName = 'Web Search';
  readonly description =
    'Search the web for information on any topic. Returns relevant web pages with titles, links, and snippets.';
  readonly category: ToolCategory = 'search';
  readonly version = '1.0.0';

  readonly parameters = z.object({
    query: z.string().min(1).max(500).describe('The search query'),
    numResults: z
      .number()
      .int()
      .min(1)
      .max(50)
      .optional()
      .default(10)
      .describe('Number of results to return'),
    searchType: z
      .enum(['web', 'news', 'images'])
      .optional()
      .default('web')
      .describe('Type of search'),
    region: z
      .string()
      .optional()
      .default('us')
      .describe('Region code for localized results (e.g., us, uk, de)'),
    safeSearch: z
      .boolean()
      .optional()
      .default(true)
      .describe('Enable safe search filtering'),
  });

  readonly permissions = {
    requiresNetwork: true,
    requiresFileSystem: false,
    requiresUserApproval: false,
    scopes: ['search:read'],
  };

  readonly rateLimit = {
    maxCallsPerMinute: 30,
    maxCallsPerHour: 500,
    maxCallsPerDay: 2000,
  };

  readonly examples = [
    {
      description: 'Search for weather information',
      input: { query: 'weather in New York today' },
      output: {
        query: 'weather in New York today',
        totalResults: 10,
        results: [{ title: 'Weather.com - New York Weather', link: '...', snippet: '...', position: 1 }],
        searchEngine: 'serpapi',
      },
    },
    {
      description: 'Search for recent news',
      input: { query: 'AI developments 2024', searchType: 'news', numResults: 5 },
      output: {
        query: 'AI developments 2024',
        totalResults: 5,
        results: [],
        searchEngine: 'serpapi',
      },
    },
  ];

  readonly tags = ['search', 'web', 'information', 'research'];

  async execute(
    input: z.infer<typeof this.parameters>,
    context: ToolContext
  ): Promise<ToolResult<WebSearchOutput>> {
    const { query, numResults, searchType, region, safeSearch } = input;

    try {
      // Try SerpAPI first
      const serpApiKey = process.env.SERPAPI_API_KEY;

      if (serpApiKey) {
        return await this.searchWithSerpAPI(
          query,
          numResults,
          searchType,
          region,
          safeSearch,
          serpApiKey
        );
      }

      // Fallback to DuckDuckGo
      return await this.searchWithDuckDuckGo(query, numResults, safeSearch);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error occurred';

      return this.error('SEARCH_FAILED', `Web search failed: ${errorMessage}`, {
        query,
        error,
      });
    }
  }

  /**
   * Search using SerpAPI
   */
  private async searchWithSerpAPI(
    query: string,
    numResults: number,
    searchType: 'web' | 'news' | 'images',
    region: string,
    safeSearch: boolean,
    apiKey: string
  ): Promise<ToolResult<WebSearchOutput>> {
    const params = new URLSearchParams({
      api_key: apiKey,
      q: query,
      num: numResults.toString(),
      gl: region,
      safe: safeSearch ? 'active' : 'off',
    });

    // Set engine based on search type
    if (searchType === 'news') {
      params.set('tbm', 'nws');
    } else if (searchType === 'images') {
      params.set('tbm', 'isch');
    }

    const response = await fetch(
      `https://serpapi.com/search?${params.toString()}`
    );

    if (!response.ok) {
      throw new Error(`SerpAPI request failed: ${response.statusText}`);
    }

    const data = await response.json();

    // Parse organic results
    const results: SearchResultItem[] = (data.organic_results || []).map(
      (item: any, index: number) => ({
        title: item.title || '',
        link: item.link || '',
        snippet: item.snippet || '',
        position: index + 1,
        source: item.source,
        date: item.date,
      })
    );

    const output: WebSearchOutput = {
      query,
      totalResults: results.length,
      results,
      searchEngine: 'serpapi',
      relatedSearches: data.related_searches?.map((s: any) => s.query),
    };

    return this.success(output, {
      type: 'markdown',
      title: `Search Results for "${query}"`,
      content: this.formatResultsMarkdown(output),
    });
  }

  /**
   * Search using DuckDuckGo (fallback)
   */
  private async searchWithDuckDuckGo(
    query: string,
    numResults: number,
    safeSearch: boolean
  ): Promise<ToolResult<WebSearchOutput>> {
    // Use DuckDuckGo HTML API (simplified approach)
    const params = new URLSearchParams({
      q: query,
      format: 'json',
      no_html: '1',
      skip_disambig: '1',
    });

    if (!safeSearch) {
      params.set('kp', '-2');
    }

    const response = await fetch(
      `https://api.duckduckgo.com/?${params.toString()}`
    );

    if (!response.ok) {
      throw new Error(`DuckDuckGo request failed: ${response.statusText}`);
    }

    const data = await response.json();

    // Parse results from DuckDuckGo response
    const results: SearchResultItem[] = [];

    // Add abstract if available
    if (data.Abstract) {
      results.push({
        title: data.Heading || query,
        link: data.AbstractURL || '',
        snippet: data.Abstract,
        position: 1,
        source: data.AbstractSource,
      });
    }

    // Add related topics
    (data.RelatedTopics || []).slice(0, numResults - 1).forEach(
      (topic: any, index: number) => {
        if (topic.Text && topic.FirstURL) {
          results.push({
            title: topic.Text.split(' - ')[0] || topic.Text,
            link: topic.FirstURL,
            snippet: topic.Text,
            position: results.length + 1,
          });
        }
      }
    );

    const output: WebSearchOutput = {
      query,
      totalResults: results.length,
      results,
      searchEngine: 'duckduckgo',
    };

    return this.success(output, {
      type: 'markdown',
      title: `Search Results for "${query}"`,
      content: this.formatResultsMarkdown(output),
    });
  }

  /**
   * Format results as markdown for display
   */
  private formatResultsMarkdown(output: WebSearchOutput): string {
    if (output.results.length === 0) {
      return `No results found for "${output.query}".`;
    }

    let markdown = `## Search Results for "${output.query}"\n\n`;
    markdown += `*${output.totalResults} results from ${output.searchEngine}*\n\n`;

    for (const result of output.results) {
      markdown += `### ${result.position}. [${result.title}](${result.link})\n`;
      markdown += `${result.snippet}\n`;
      if (result.source) {
        markdown += `*Source: ${result.source}*`;
      }
      if (result.date) {
        markdown += ` | *${result.date}*`;
      }
      markdown += '\n\n';
    }

    if (output.relatedSearches && output.relatedSearches.length > 0) {
      markdown += '---\n\n**Related Searches:**\n';
      for (const related of output.relatedSearches.slice(0, 5)) {
        markdown += `- ${related}\n`;
      }
    }

    return markdown;
  }

  /**
   * Validate API credentials
   */
  async validateCredentials(): Promise<{ valid: boolean; message?: string }> {
    const serpApiKey = process.env.SERPAPI_API_KEY;

    if (!serpApiKey) {
      return {
        valid: true,
        message:
          'SerpAPI key not configured, will use DuckDuckGo as fallback',
      };
    }

    try {
      // Test the API key with a simple search
      const response = await fetch(
        `https://serpapi.com/account?api_key=${serpApiKey}`
      );

      if (response.ok) {
        return { valid: true, message: 'SerpAPI credentials are valid' };
      }

      return {
        valid: false,
        message: 'SerpAPI key is invalid, will use DuckDuckGo as fallback',
      };
    } catch {
      return {
        valid: false,
        message: 'Could not validate SerpAPI key, will use DuckDuckGo as fallback',
      };
    }
  }
}

export default WebSearchTool;
