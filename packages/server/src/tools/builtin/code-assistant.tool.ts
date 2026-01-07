/**
 * Code Assistant Tool
 *
 * Provides code explanation, generation, and review capabilities.
 */

import { z } from 'zod';
import type { ToolContext, ToolCategory } from '@ash/shared';
import { BaseTool } from '../base/tool.base.js';
import type { ToolResult } from '../base/tool.base.js';

/**
 * Supported programming languages
 */
const SUPPORTED_LANGUAGES = [
  'javascript',
  'typescript',
  'python',
  'java',
  'csharp',
  'cpp',
  'go',
  'rust',
  'ruby',
  'php',
  'swift',
  'kotlin',
  'sql',
  'html',
  'css',
  'bash',
  'powershell',
  'json',
  'yaml',
  'markdown',
] as const;

type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

/**
 * Code analysis result
 */
export interface CodeAnalysis {
  complexity: 'low' | 'medium' | 'high';
  linesOfCode: number;
  functions: number;
  classes: number;
  imports: number;
  comments: number;
  issues: {
    type: 'error' | 'warning' | 'suggestion';
    message: string;
    line?: number;
  }[];
}

/**
 * Code assistant output
 */
export interface CodeAssistantOutput {
  action: 'explain' | 'generate' | 'review' | 'refactor' | 'convert';
  language: string;
  input?: string;
  output: string;
  analysis?: CodeAnalysis;
  suggestions?: string[];
}

/**
 * Code Assistant Tool
 *
 * Explain, generate, review, refactor, and convert code.
 */
export class CodeAssistantTool extends BaseTool<
  {
    action: z.ZodEnum<['explain', 'generate', 'review', 'refactor', 'convert']>;
    code: z.ZodOptional<z.ZodString>;
    language: z.ZodOptional<z.ZodEnum<typeof SUPPORTED_LANGUAGES>>;
    targetLanguage: z.ZodOptional<z.ZodEnum<typeof SUPPORTED_LANGUAGES>>;
    prompt: z.ZodOptional<z.ZodString>;
    context: z.ZodOptional<z.ZodString>;
  },
  CodeAssistantOutput
> {
  readonly name = 'code-assistant';
  readonly displayName = 'Code Assistant';
  readonly description =
    'Explain, generate, review, refactor, or convert code. Supports multiple programming languages.';
  readonly category: ToolCategory = 'code';
  readonly version = '1.0.0';

  readonly parameters = z.object({
    action: z
      .enum(['explain', 'generate', 'review', 'refactor', 'convert'])
      .describe('The action to perform'),
    code: z
      .string()
      .max(50000)
      .optional()
      .describe('The code to analyze (required for explain/review/refactor/convert)'),
    language: z
      .enum(SUPPORTED_LANGUAGES)
      .optional()
      .describe('Programming language of the code'),
    targetLanguage: z
      .enum(SUPPORTED_LANGUAGES)
      .optional()
      .describe('Target language for conversion'),
    prompt: z
      .string()
      .max(2000)
      .optional()
      .describe('Prompt for code generation or specific instructions'),
    context: z
      .string()
      .max(5000)
      .optional()
      .describe('Additional context about the codebase or requirements'),
  });

  readonly permissions = {
    requiresNetwork: false,
    requiresFileSystem: false,
    requiresUserApproval: false,
    scopes: ['code:read'],
  };

  readonly examples = [
    {
      description: 'Explain a piece of code',
      input: {
        action: 'explain',
        code: 'const sum = arr.reduce((a, b) => a + b, 0);',
        language: 'javascript',
      },
      output: {
        action: 'explain',
        language: 'javascript',
        output: 'This code calculates the sum of all numbers in an array...',
      },
    },
    {
      description: 'Generate code from description',
      input: {
        action: 'generate',
        language: 'python',
        prompt: 'Create a function to validate email addresses',
      },
      output: {
        action: 'generate',
        language: 'python',
        output: 'def validate_email(email: str) -> bool: ...',
      },
    },
  ];

  readonly tags = ['code', 'programming', 'development', 'review', 'generation'];

  async execute(
    input: z.infer<typeof this.parameters>,
    context: ToolContext
  ): Promise<ToolResult<CodeAssistantOutput>> {
    const { action, code, language, targetLanguage, prompt, context: codeContext } = input;

    try {
      switch (action) {
        case 'explain':
          return this.explainCode(code, language, codeContext);
        case 'generate':
          return this.generateCode(prompt, language, codeContext);
        case 'review':
          return this.reviewCode(code, language, codeContext);
        case 'refactor':
          return this.refactorCode(code, language, prompt, codeContext);
        case 'convert':
          return this.convertCode(code, language, targetLanguage, codeContext);
        default:
          return this.error('INVALID_ACTION', `Unknown action: ${action}`);
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error occurred';
      return this.error('CODE_ASSISTANT_ERROR', `Operation failed: ${errorMessage}`);
    }
  }

  /**
   * Explain code
   */
  private async explainCode(
    code?: string,
    language?: SupportedLanguage,
    codeContext?: string
  ): Promise<ToolResult<CodeAssistantOutput>> {
    if (!code) {
      return this.error('MISSING_CODE', 'Code is required for explanation');
    }

    const detectedLanguage = language || this.detectLanguage(code);
    const analysis = this.analyzeCode(code);

    // Generate explanation based on code structure
    const explanation = this.generateExplanation(code, detectedLanguage, analysis);

    return this.success(
      {
        action: 'explain',
        language: detectedLanguage,
        input: code,
        output: explanation,
        analysis,
      },
      {
        type: 'markdown',
        title: 'Code Explanation',
        content: `## Code Explanation\n\n${explanation}\n\n### Analysis\n- **Complexity:** ${analysis.complexity}\n- **Lines of Code:** ${analysis.linesOfCode}\n- **Functions:** ${analysis.functions}\n- **Classes:** ${analysis.classes}`,
      }
    );
  }

  /**
   * Generate code from prompt
   */
  private async generateCode(
    prompt?: string,
    language?: SupportedLanguage,
    codeContext?: string
  ): Promise<ToolResult<CodeAssistantOutput>> {
    if (!prompt) {
      return this.error('MISSING_PROMPT', 'Prompt is required for code generation');
    }

    const targetLanguage = language || 'javascript';

    // Generate code template based on prompt
    const generatedCode = this.generateCodeTemplate(prompt, targetLanguage, codeContext);

    return this.success(
      {
        action: 'generate',
        language: targetLanguage,
        output: generatedCode,
        suggestions: [
          'Add error handling',
          'Include input validation',
          'Add JSDoc/docstring comments',
          'Write unit tests',
        ],
      },
      {
        type: 'markdown',
        title: 'Generated Code',
        content: `## Generated ${targetLanguage} Code\n\n\`\`\`${targetLanguage}\n${generatedCode}\n\`\`\`\n\n*Note: This is a template. Integrate with AI model for full generation.*`,
      }
    );
  }

  /**
   * Review code
   */
  private async reviewCode(
    code?: string,
    language?: SupportedLanguage,
    codeContext?: string
  ): Promise<ToolResult<CodeAssistantOutput>> {
    if (!code) {
      return this.error('MISSING_CODE', 'Code is required for review');
    }

    const detectedLanguage = language || this.detectLanguage(code);
    const analysis = this.analyzeCode(code);
    const review = this.generateReview(code, detectedLanguage, analysis);

    return this.success(
      {
        action: 'review',
        language: detectedLanguage,
        input: code,
        output: review,
        analysis,
        suggestions: this.getSuggestions(analysis),
      },
      {
        type: 'markdown',
        title: 'Code Review',
        content: review,
      }
    );
  }

  /**
   * Refactor code
   */
  private async refactorCode(
    code?: string,
    language?: SupportedLanguage,
    prompt?: string,
    codeContext?: string
  ): Promise<ToolResult<CodeAssistantOutput>> {
    if (!code) {
      return this.error('MISSING_CODE', 'Code is required for refactoring');
    }

    const detectedLanguage = language || this.detectLanguage(code);
    const refactoredCode = this.applyRefactoring(code, detectedLanguage, prompt);

    return this.success(
      {
        action: 'refactor',
        language: detectedLanguage,
        input: code,
        output: refactoredCode,
        suggestions: [
          'Consider extracting repeated logic',
          'Use meaningful variable names',
          'Add type annotations',
        ],
      },
      {
        type: 'markdown',
        title: 'Refactored Code',
        content: `## Refactored Code\n\n### Original:\n\`\`\`${detectedLanguage}\n${code}\n\`\`\`\n\n### Refactored:\n\`\`\`${detectedLanguage}\n${refactoredCode}\n\`\`\``,
      }
    );
  }

  /**
   * Convert code between languages
   */
  private async convertCode(
    code?: string,
    sourceLanguage?: SupportedLanguage,
    targetLanguage?: SupportedLanguage,
    codeContext?: string
  ): Promise<ToolResult<CodeAssistantOutput>> {
    if (!code) {
      return this.error('MISSING_CODE', 'Code is required for conversion');
    }

    if (!targetLanguage) {
      return this.error('MISSING_TARGET', 'Target language is required for conversion');
    }

    const detectedSourceLanguage = sourceLanguage || this.detectLanguage(code);
    const convertedCode = this.convertCodeLanguage(code, detectedSourceLanguage, targetLanguage);

    return this.success(
      {
        action: 'convert',
        language: targetLanguage,
        input: code,
        output: convertedCode,
      },
      {
        type: 'markdown',
        title: `Code Conversion: ${detectedSourceLanguage} to ${targetLanguage}`,
        content: `## Code Conversion\n\n### Original (${detectedSourceLanguage}):\n\`\`\`${detectedSourceLanguage}\n${code}\n\`\`\`\n\n### Converted (${targetLanguage}):\n\`\`\`${targetLanguage}\n${convertedCode}\n\`\`\`\n\n*Note: Review and test converted code before use.*`,
      }
    );
  }

  /**
   * Detect programming language from code
   */
  private detectLanguage(code: string): SupportedLanguage {
    const indicators: Record<string, SupportedLanguage> = {
      'function\\s+\\w+\\s*\\(': 'javascript',
      'const\\s+\\w+\\s*=': 'javascript',
      'let\\s+\\w+\\s*=': 'javascript',
      'import\\s+.*\\s+from': 'javascript',
      'interface\\s+\\w+': 'typescript',
      'type\\s+\\w+\\s*=': 'typescript',
      'def\\s+\\w+\\s*\\(': 'python',
      'class\\s+\\w+:': 'python',
      'import\\s+\\w+': 'python',
      'public\\s+class': 'java',
      'public\\s+static\\s+void': 'java',
      'namespace\\s+\\w+': 'csharp',
      'using\\s+System': 'csharp',
      '#include': 'cpp',
      'std::': 'cpp',
      'package\\s+main': 'go',
      'func\\s+\\w+': 'go',
      'fn\\s+\\w+': 'rust',
      'let\\s+mut': 'rust',
      'def\\s+\\w+\\s*$': 'ruby',
      '<?php': 'php',
      'SELECT\\s+': 'sql',
      'CREATE\\s+TABLE': 'sql',
      '<!DOCTYPE': 'html',
      '<html': 'html',
      '{[\\s\\S]*"[\\w]+":': 'json',
      '^---': 'yaml',
      '#!.*bash': 'bash',
      '#!/bin/sh': 'bash',
    };

    for (const [pattern, lang] of Object.entries(indicators)) {
      if (new RegExp(pattern, 'im').test(code)) {
        return lang;
      }
    }

    return 'javascript'; // Default fallback
  }

  /**
   * Analyze code structure
   */
  private analyzeCode(code: string): CodeAnalysis {
    const lines = code.split('\n');
    const linesOfCode = lines.filter((line) => line.trim().length > 0).length;

    // Count functions (various patterns)
    const functionPatterns = [
      /function\s+\w+/g,
      /\w+\s*=\s*(?:async\s*)?\([^)]*\)\s*=>/g,
      /(?:async\s+)?function\s*\(/g,
      /def\s+\w+/g,
      /fn\s+\w+/g,
      /func\s+\w+/g,
    ];
    let functions = 0;
    for (const pattern of functionPatterns) {
      functions += (code.match(pattern) || []).length;
    }

    // Count classes
    const classPatterns = [/class\s+\w+/g, /struct\s+\w+/g, /interface\s+\w+/g];
    let classes = 0;
    for (const pattern of classPatterns) {
      classes += (code.match(pattern) || []).length;
    }

    // Count imports
    const importPatterns = [
      /import\s+/g,
      /require\s*\(/g,
      /from\s+['"]/g,
      /using\s+/g,
      /#include\s+/g,
    ];
    let imports = 0;
    for (const pattern of importPatterns) {
      imports += (code.match(pattern) || []).length;
    }

    // Count comments
    const singleLineComments = (code.match(/\/\/.*/g) || []).length;
    const hashComments = (code.match(/#[^!].*/g) || []).length;
    const multiLineComments = (code.match(/\/\*[\s\S]*?\*\//g) || []).length;
    const docstrings = (code.match(/"""[\s\S]*?"""/g) || []).length;
    const comments = singleLineComments + hashComments + multiLineComments + docstrings;

    // Determine complexity
    let complexity: 'low' | 'medium' | 'high' = 'low';
    const nestingDepth = this.calculateNestingDepth(code);
    const cyclomaticComplexity = this.estimateCyclomaticComplexity(code);

    if (cyclomaticComplexity > 20 || nestingDepth > 4 || linesOfCode > 500) {
      complexity = 'high';
    } else if (cyclomaticComplexity > 10 || nestingDepth > 3 || linesOfCode > 200) {
      complexity = 'medium';
    }

    // Find issues
    const issues = this.findIssues(code);

    return {
      complexity,
      linesOfCode,
      functions,
      classes,
      imports,
      comments,
      issues,
    };
  }

  /**
   * Calculate nesting depth
   */
  private calculateNestingDepth(code: string): number {
    let maxDepth = 0;
    let currentDepth = 0;

    for (const char of code) {
      if (char === '{' || char === '(' || char === '[') {
        currentDepth++;
        maxDepth = Math.max(maxDepth, currentDepth);
      } else if (char === '}' || char === ')' || char === ']') {
        currentDepth = Math.max(0, currentDepth - 1);
      }
    }

    return maxDepth;
  }

  /**
   * Estimate cyclomatic complexity
   */
  private estimateCyclomaticComplexity(code: string): number {
    const decisionPoints = [
      /if\s*\(/g,
      /else\s+if/g,
      /else/g,
      /for\s*\(/g,
      /while\s*\(/g,
      /case\s+/g,
      /catch\s*\(/g,
      /\?\s*[^:]/g, // Ternary
      /&&/g,
      /\|\|/g,
    ];

    let complexity = 1; // Base complexity
    for (const pattern of decisionPoints) {
      complexity += (code.match(pattern) || []).length;
    }

    return complexity;
  }

  /**
   * Find potential issues in code
   */
  private findIssues(code: string): CodeAnalysis['issues'] {
    const issues: CodeAnalysis['issues'] = [];
    const lines = code.split('\n');

    lines.forEach((line, index) => {
      // Check for console.log in production code
      if (/console\.(log|debug|info)/.test(line)) {
        issues.push({
          type: 'warning',
          message: 'Console statement found - consider removing for production',
          line: index + 1,
        });
      }

      // Check for TODO/FIXME comments
      if (/\/\/\s*(TODO|FIXME|HACK|XXX)/i.test(line)) {
        issues.push({
          type: 'suggestion',
          message: 'TODO/FIXME comment found',
          line: index + 1,
        });
      }

      // Check for very long lines
      if (line.length > 120) {
        issues.push({
          type: 'suggestion',
          message: 'Line exceeds 120 characters',
          line: index + 1,
        });
      }

      // Check for hardcoded credentials patterns
      if (/password\s*=\s*['"][^'"]+['"]/i.test(line) || /api_?key\s*=\s*['"][^'"]+['"]/i.test(line)) {
        issues.push({
          type: 'error',
          message: 'Potential hardcoded credentials detected',
          line: index + 1,
        });
      }
    });

    return issues;
  }

  /**
   * Generate code explanation
   */
  private generateExplanation(
    code: string,
    language: string,
    analysis: CodeAnalysis
  ): string {
    let explanation = `This is a ${language} code snippet with ${analysis.linesOfCode} lines of code.\n\n`;

    if (analysis.functions > 0) {
      explanation += `It contains ${analysis.functions} function(s). `;
    }

    if (analysis.classes > 0) {
      explanation += `It defines ${analysis.classes} class(es)/interface(s). `;
    }

    if (analysis.imports > 0) {
      explanation += `It has ${analysis.imports} import statement(s). `;
    }

    explanation += `\n\nComplexity: ${analysis.complexity.toUpperCase()}\n`;

    if (analysis.issues.length > 0) {
      explanation += `\nFound ${analysis.issues.length} potential issue(s) that may need attention.`;
    }

    return explanation;
  }

  /**
   * Generate code review
   */
  private generateReview(
    code: string,
    language: string,
    analysis: CodeAnalysis
  ): string {
    let review = `## Code Review\n\n`;
    review += `**Language:** ${language}\n`;
    review += `**Complexity:** ${analysis.complexity}\n`;
    review += `**Lines of Code:** ${analysis.linesOfCode}\n\n`;

    review += `### Metrics\n`;
    review += `- Functions: ${analysis.functions}\n`;
    review += `- Classes/Interfaces: ${analysis.classes}\n`;
    review += `- Imports: ${analysis.imports}\n`;
    review += `- Comments: ${analysis.comments}\n`;

    const commentRatio = analysis.comments / Math.max(1, analysis.linesOfCode);
    if (commentRatio < 0.1) {
      review += `\n**Note:** Comment ratio is low (${(commentRatio * 100).toFixed(1)}%). Consider adding more documentation.\n`;
    }

    if (analysis.issues.length > 0) {
      review += `\n### Issues Found\n\n`;
      for (const issue of analysis.issues) {
        const icon = issue.type === 'error' ? '[!]' : issue.type === 'warning' ? '[?]' : '[*]';
        const location = issue.line ? ` (line ${issue.line})` : '';
        review += `${icon} ${issue.message}${location}\n`;
      }
    } else {
      review += `\n### No Critical Issues Found\n`;
    }

    return review;
  }

  /**
   * Generate suggestions based on analysis
   */
  private getSuggestions(analysis: CodeAnalysis): string[] {
    const suggestions: string[] = [];

    if (analysis.complexity === 'high') {
      suggestions.push('Consider breaking down into smaller functions');
      suggestions.push('Extract complex logic into separate modules');
    }

    if (analysis.comments < analysis.functions) {
      suggestions.push('Add documentation comments to functions');
    }

    if (analysis.issues.some((i) => i.type === 'error')) {
      suggestions.push('Address critical issues before deployment');
    }

    suggestions.push('Write or update unit tests');
    suggestions.push('Consider adding type annotations');

    return suggestions;
  }

  /**
   * Apply basic refactoring
   */
  private applyRefactoring(code: string, language: string, prompt?: string): string {
    let refactored = code;

    // Basic refactoring operations
    // Remove trailing whitespace
    refactored = refactored.replace(/[ \t]+$/gm, '');

    // Normalize empty lines (max 2 consecutive)
    refactored = refactored.replace(/\n{3,}/g, '\n\n');

    // Add spacing around operators (basic)
    refactored = refactored.replace(/([^=!<>])=([^=])/g, '$1 = $2');

    return refactored;
  }

  /**
   * Convert code between languages (basic template)
   */
  private convertCodeLanguage(
    code: string,
    sourceLanguage: SupportedLanguage,
    targetLanguage: SupportedLanguage
  ): string {
    // This is a placeholder - real implementation would use AI or proper transpilers
    return `// Converted from ${sourceLanguage} to ${targetLanguage}\n// Note: Manual review required\n\n${code}`;
  }

  /**
   * Generate code template
   */
  private generateCodeTemplate(
    prompt: string,
    language: SupportedLanguage,
    context?: string
  ): string {
    // Basic template generation - real implementation would use AI
    const templates: Partial<Record<SupportedLanguage, string>> = {
      javascript: `// ${prompt}\nfunction solution() {\n  // TODO: Implement\n  throw new Error('Not implemented');\n}\n\nmodule.exports = { solution };`,
      typescript: `// ${prompt}\nexport function solution(): void {\n  // TODO: Implement\n  throw new Error('Not implemented');\n}`,
      python: `# ${prompt}\ndef solution():\n    """TODO: Add docstring"""\n    raise NotImplementedError("Not implemented")`,
      java: `// ${prompt}\npublic class Solution {\n    public static void main(String[] args) {\n        // TODO: Implement\n    }\n}`,
    };

    return templates[language] || `// ${prompt}\n// TODO: Implement for ${language}`;
  }
}

export default CodeAssistantTool;
