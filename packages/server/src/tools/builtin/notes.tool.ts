/**
 * Notes Tool
 *
 * CRUD operations for notes with semantic search capabilities.
 */

import { z } from 'zod';
import type { ToolContext, ToolCategory } from '@ash/shared';
import { BaseTool } from '../base/tool.base.js';
import type { ToolResult } from '../base/tool.base.js';

/**
 * Note structure
 */
export interface Note {
  id: string;
  title: string;
  content: string;
  tags: string[];
  folder?: string;
  pinned: boolean;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
  embedding?: number[]; // For semantic search
}

/**
 * Search result with relevance
 */
export interface NoteSearchResult {
  note: Note;
  relevanceScore: number;
  matchedTerms: string[];
  snippet: string;
}

/**
 * Notes output
 */
export interface NotesOutput {
  action: 'create' | 'read' | 'update' | 'delete' | 'list' | 'search';
  success: boolean;
  note?: Note;
  notes?: Note[];
  searchResults?: NoteSearchResult[];
  message: string;
}

// In-memory storage for demo (replace with actual database)
const notesStore: Map<string, Note> = new Map();

/**
 * Notes Tool
 *
 * Create, read, update, delete, and search notes with semantic capabilities.
 */
export class NotesTool extends BaseTool<
  {
    action: z.ZodEnum<['create', 'read', 'update', 'delete', 'list', 'search']>;
    noteId: z.ZodOptional<z.ZodString>;
    title: z.ZodOptional<z.ZodString>;
    content: z.ZodOptional<z.ZodString>;
    tags: z.ZodOptional<z.ZodArray<z.ZodString>>;
    folder: z.ZodOptional<z.ZodString>;
    pinned: z.ZodOptional<z.ZodBoolean>;
    archived: z.ZodOptional<z.ZodBoolean>;
    query: z.ZodOptional<z.ZodString>;
    searchOptions: z.ZodOptional<
      z.ZodObject<{
        semantic: z.ZodBoolean;
        tags: z.ZodOptional<z.ZodArray<z.ZodString>>;
        folder: z.ZodOptional<z.ZodString>;
        includeArchived: z.ZodBoolean;
        limit: z.ZodNumber;
      }>
    >;
  },
  NotesOutput
> {
  readonly name = 'notes';
  readonly displayName = 'Notes';
  readonly description =
    'Create, read, update, delete, and search notes. Supports semantic search and organization with tags and folders.';
  readonly category: ToolCategory = 'productivity';
  readonly version = '1.0.0';

  readonly parameters = z.object({
    action: z
      .enum(['create', 'read', 'update', 'delete', 'list', 'search'])
      .describe('The action to perform'),
    noteId: z.string().uuid().optional().describe('Note ID for read/update/delete'),
    title: z.string().min(1).max(200).optional().describe('Note title'),
    content: z.string().max(100000).optional().describe('Note content (Markdown supported)'),
    tags: z.array(z.string().max(50)).max(20).optional().describe('Tags for organization'),
    folder: z.string().max(100).optional().describe('Folder path'),
    pinned: z.boolean().optional().describe('Pin note to top'),
    archived: z.boolean().optional().describe('Archive the note'),
    query: z.string().max(500).optional().describe('Search query'),
    searchOptions: z
      .object({
        semantic: z.boolean().default(false).describe('Use semantic search'),
        tags: z.array(z.string()).optional().describe('Filter by tags'),
        folder: z.string().optional().describe('Filter by folder'),
        includeArchived: z.boolean().default(false).describe('Include archived notes'),
        limit: z.number().int().min(1).max(100).default(20).describe('Maximum results'),
      })
      .optional()
      .describe('Search options'),
  });

  readonly permissions = {
    requiresNetwork: false,
    requiresFileSystem: true,
    requiresUserApproval: false,
    scopes: ['notes:read', 'notes:write'],
  };

  readonly examples = [
    {
      description: 'Create a new note',
      input: {
        action: 'create',
        title: 'Meeting Notes',
        content: '# Meeting Notes\n\n- Discussed project timeline\n- Action items assigned',
        tags: ['meetings', 'work'],
        folder: 'Work',
      },
      output: {
        action: 'create',
        success: true,
        message: 'Note created successfully',
      },
    },
    {
      description: 'Search notes semantically',
      input: {
        action: 'search',
        query: 'project deadlines and milestones',
        searchOptions: { semantic: true, limit: 5 },
      },
      output: {
        action: 'search',
        success: true,
        searchResults: [],
        message: 'Found 0 matching notes',
      },
    },
  ];

  readonly tags = ['notes', 'documents', 'search', 'organization', 'productivity'];

  async execute(
    input: z.infer<typeof this.parameters>,
    context: ToolContext
  ): Promise<ToolResult<NotesOutput>> {
    const { action } = input;

    try {
      switch (action) {
        case 'create':
          return this.createNote(input, context);
        case 'read':
          return this.readNote(input);
        case 'update':
          return this.updateNote(input, context);
        case 'delete':
          return this.deleteNote(input);
        case 'list':
          return this.listNotes(input);
        case 'search':
          return this.searchNotes(input);
        default:
          return this.error('INVALID_ACTION', `Unknown action: ${action}`);
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error occurred';
      return this.error('NOTES_ERROR', `Notes operation failed: ${errorMessage}`);
    }
  }

  /**
   * Create a new note
   */
  private async createNote(
    input: z.infer<typeof this.parameters>,
    context: ToolContext
  ): Promise<ToolResult<NotesOutput>> {
    const { title, content, tags, folder, pinned } = input;

    if (!title || !content) {
      return this.error('MISSING_FIELDS', 'Title and content are required for creating a note');
    }

    const noteId = crypto.randomUUID();
    const now = new Date().toISOString();

    const note: Note = {
      id: noteId,
      title,
      content,
      tags: tags || [],
      folder,
      pinned: pinned || false,
      archived: false,
      createdAt: now,
      updatedAt: now,
    };

    // Generate embedding for semantic search (placeholder)
    note.embedding = this.generateEmbedding(title + ' ' + content);

    notesStore.set(noteId, note);

    return this.success(
      {
        action: 'create',
        success: true,
        note,
        message: `Note "${title}" created successfully`,
      },
      {
        type: 'markdown',
        title: 'Note Created',
        content: this.formatNoteMarkdown(note),
      }
    );
  }

  /**
   * Read a note by ID
   */
  private async readNote(
    input: z.infer<typeof this.parameters>
  ): Promise<ToolResult<NotesOutput>> {
    const { noteId } = input;

    if (!noteId) {
      return this.error('MISSING_FIELDS', 'noteId is required for reading a note');
    }

    const note = notesStore.get(noteId);

    if (!note) {
      return this.error('NOT_FOUND', `Note with ID ${noteId} not found`);
    }

    return this.success(
      {
        action: 'read',
        success: true,
        note,
        message: `Retrieved note "${note.title}"`,
      },
      {
        type: 'markdown',
        title: note.title,
        content: this.formatNoteMarkdown(note),
      }
    );
  }

  /**
   * Update an existing note
   */
  private async updateNote(
    input: z.infer<typeof this.parameters>,
    context: ToolContext
  ): Promise<ToolResult<NotesOutput>> {
    const { noteId, title, content, tags, folder, pinned, archived } = input;

    if (!noteId) {
      return this.error('MISSING_FIELDS', 'noteId is required for updating a note');
    }

    const existingNote = notesStore.get(noteId);

    if (!existingNote) {
      return this.error('NOT_FOUND', `Note with ID ${noteId} not found`);
    }

    const updatedNote: Note = {
      ...existingNote,
      title: title ?? existingNote.title,
      content: content ?? existingNote.content,
      tags: tags ?? existingNote.tags,
      folder: folder ?? existingNote.folder,
      pinned: pinned ?? existingNote.pinned,
      archived: archived ?? existingNote.archived,
      updatedAt: new Date().toISOString(),
    };

    // Regenerate embedding if content changed
    if (content || title) {
      updatedNote.embedding = this.generateEmbedding(
        updatedNote.title + ' ' + updatedNote.content
      );
    }

    notesStore.set(noteId, updatedNote);

    return this.success(
      {
        action: 'update',
        success: true,
        note: updatedNote,
        message: `Note "${updatedNote.title}" updated successfully`,
      },
      {
        type: 'markdown',
        title: 'Note Updated',
        content: this.formatNoteMarkdown(updatedNote),
      }
    );
  }

  /**
   * Delete a note
   */
  private async deleteNote(
    input: z.infer<typeof this.parameters>
  ): Promise<ToolResult<NotesOutput>> {
    const { noteId } = input;

    if (!noteId) {
      return this.error('MISSING_FIELDS', 'noteId is required for deleting a note');
    }

    const note = notesStore.get(noteId);

    if (!note) {
      return this.error('NOT_FOUND', `Note with ID ${noteId} not found`);
    }

    notesStore.delete(noteId);

    return this.success(
      {
        action: 'delete',
        success: true,
        message: `Note "${note.title}" deleted successfully`,
      },
      {
        type: 'text',
        title: 'Note Deleted',
        content: `Successfully deleted note "${note.title}"`,
      }
    );
  }

  /**
   * List notes with optional filters
   */
  private async listNotes(
    input: z.infer<typeof this.parameters>
  ): Promise<ToolResult<NotesOutput>> {
    const { folder, tags, searchOptions } = input;

    let notes = Array.from(notesStore.values());

    // Apply filters
    if (folder) {
      notes = notes.filter((note) => note.folder === folder);
    }

    if (tags && tags.length > 0) {
      notes = notes.filter((note) =>
        tags.some((tag) => note.tags.includes(tag))
      );
    }

    // Exclude archived by default
    if (!searchOptions?.includeArchived) {
      notes = notes.filter((note) => !note.archived);
    }

    // Sort: pinned first, then by updated date
    notes.sort((a, b) => {
      if (a.pinned !== b.pinned) {
        return a.pinned ? -1 : 1;
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

    // Apply limit
    const limit = searchOptions?.limit || 20;
    notes = notes.slice(0, limit);

    return this.success(
      {
        action: 'list',
        success: true,
        notes,
        message: `Found ${notes.length} note(s)`,
      },
      {
        type: 'markdown',
        title: 'Notes',
        content: this.formatNotesListMarkdown(notes),
      }
    );
  }

  /**
   * Search notes
   */
  private async searchNotes(
    input: z.infer<typeof this.parameters>
  ): Promise<ToolResult<NotesOutput>> {
    const { query, searchOptions } = input;

    if (!query) {
      return this.error('MISSING_FIELDS', 'query is required for searching notes');
    }

    let notes = Array.from(notesStore.values());

    // Apply pre-filters
    if (searchOptions?.folder) {
      notes = notes.filter((note) => note.folder === searchOptions.folder);
    }

    if (searchOptions?.tags && searchOptions.tags.length > 0) {
      notes = notes.filter((note) =>
        searchOptions.tags!.some((tag) => note.tags.includes(tag))
      );
    }

    if (!searchOptions?.includeArchived) {
      notes = notes.filter((note) => !note.archived);
    }

    // Perform search
    let searchResults: NoteSearchResult[];

    if (searchOptions?.semantic) {
      searchResults = this.semanticSearch(notes, query);
    } else {
      searchResults = this.keywordSearch(notes, query);
    }

    // Apply limit
    const limit = searchOptions?.limit || 20;
    searchResults = searchResults.slice(0, limit);

    return this.success(
      {
        action: 'search',
        success: true,
        searchResults,
        message: `Found ${searchResults.length} matching note(s)`,
      },
      {
        type: 'markdown',
        title: `Search Results for "${query}"`,
        content: this.formatSearchResultsMarkdown(searchResults, query),
      }
    );
  }

  /**
   * Keyword-based search
   */
  private keywordSearch(notes: Note[], query: string): NoteSearchResult[] {
    const queryLower = query.toLowerCase();
    const queryTerms = queryLower.split(/\s+/).filter((t) => t.length > 2);

    const results: NoteSearchResult[] = [];

    for (const note of notes) {
      const titleLower = note.title.toLowerCase();
      const contentLower = note.content.toLowerCase();
      const tagsLower = note.tags.map((t) => t.toLowerCase());

      let score = 0;
      const matchedTerms: string[] = [];

      // Title matches (weighted higher)
      for (const term of queryTerms) {
        if (titleLower.includes(term)) {
          score += 10;
          matchedTerms.push(term);
        }
      }

      // Exact title match
      if (titleLower.includes(queryLower)) {
        score += 20;
      }

      // Content matches
      for (const term of queryTerms) {
        const occurrences = (contentLower.match(new RegExp(term, 'g')) || [])
          .length;
        if (occurrences > 0) {
          score += Math.min(occurrences, 5);
          if (!matchedTerms.includes(term)) {
            matchedTerms.push(term);
          }
        }
      }

      // Tag matches
      for (const term of queryTerms) {
        if (tagsLower.some((tag) => tag.includes(term))) {
          score += 5;
          if (!matchedTerms.includes(term)) {
            matchedTerms.push(term);
          }
        }
      }

      if (score > 0) {
        results.push({
          note,
          relevanceScore: score,
          matchedTerms: [...new Set(matchedTerms)],
          snippet: this.generateSnippet(note.content, queryTerms),
        });
      }
    }

    // Sort by relevance
    return results.sort((a, b) => b.relevanceScore - a.relevanceScore);
  }

  /**
   * Semantic search using embeddings
   */
  private semanticSearch(notes: Note[], query: string): NoteSearchResult[] {
    const queryEmbedding = this.generateEmbedding(query);

    const results: NoteSearchResult[] = [];

    for (const note of notes) {
      if (!note.embedding) continue;

      const similarity = this.cosineSimilarity(queryEmbedding, note.embedding);

      if (similarity > 0.3) {
        // Threshold for relevance
        results.push({
          note,
          relevanceScore: similarity * 100,
          matchedTerms: ['semantic match'],
          snippet: this.generateSnippet(note.content, query.split(/\s+/)),
        });
      }
    }

    return results.sort((a, b) => b.relevanceScore - a.relevanceScore);
  }

  /**
   * Generate a simple embedding (placeholder for real embedding model)
   */
  private generateEmbedding(text: string): number[] {
    // Simple bag-of-words style embedding for demo
    // In production, use a real embedding model like OpenAI embeddings
    const words = text.toLowerCase().split(/\s+/);
    const embedding = new Array(128).fill(0);

    for (const word of words) {
      const hash = this.simpleHash(word);
      embedding[hash % 128] += 1;
    }

    // Normalize
    const magnitude = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
    if (magnitude > 0) {
      for (let i = 0; i < embedding.length; i++) {
        embedding[i] /= magnitude;
      }
    }

    return embedding;
  }

  /**
   * Simple hash function for word to number
   */
  private simpleHash(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return Math.abs(hash);
  }

  /**
   * Calculate cosine similarity between two vectors
   */
  private cosineSimilarity(a: number[], b: number[]): number {
    let dotProduct = 0;
    let magnitudeA = 0;
    let magnitudeB = 0;

    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i];
      magnitudeA += a[i] * a[i];
      magnitudeB += b[i] * b[i];
    }

    const magnitude = Math.sqrt(magnitudeA) * Math.sqrt(magnitudeB);
    return magnitude > 0 ? dotProduct / magnitude : 0;
  }

  /**
   * Generate a content snippet around matched terms
   */
  private generateSnippet(content: string, terms: string[]): string {
    const maxLength = 200;
    const contentLower = content.toLowerCase();

    // Find first occurrence of any term
    let firstMatch = content.length;
    for (const term of terms) {
      const index = contentLower.indexOf(term.toLowerCase());
      if (index !== -1 && index < firstMatch) {
        firstMatch = index;
      }
    }

    // Extract snippet around match
    let start = Math.max(0, firstMatch - 50);
    let end = Math.min(content.length, start + maxLength);

    // Adjust to word boundaries
    if (start > 0) {
      const spaceIndex = content.indexOf(' ', start);
      if (spaceIndex !== -1 && spaceIndex < start + 20) {
        start = spaceIndex + 1;
      }
    }

    if (end < content.length) {
      const spaceIndex = content.lastIndexOf(' ', end);
      if (spaceIndex !== -1 && spaceIndex > end - 20) {
        end = spaceIndex;
      }
    }

    let snippet = content.substring(start, end);

    if (start > 0) snippet = '...' + snippet;
    if (end < content.length) snippet = snippet + '...';

    return snippet;
  }

  /**
   * Format a single note as markdown
   */
  private formatNoteMarkdown(note: Note): string {
    let markdown = `## ${note.title}\n\n`;

    if (note.pinned) markdown += 'Pinned\n\n';
    if (note.archived) markdown += '*Archived*\n\n';

    if (note.folder) {
      markdown += `**Folder:** ${note.folder}\n`;
    }

    if (note.tags.length > 0) {
      markdown += `**Tags:** ${note.tags.map((t) => `\`${t}\``).join(', ')}\n`;
    }

    markdown += `\n---\n\n${note.content}\n\n---\n\n`;
    markdown += `*Created: ${new Date(note.createdAt).toLocaleString()}*\n`;
    markdown += `*Updated: ${new Date(note.updatedAt).toLocaleString()}*`;

    return markdown;
  }

  /**
   * Format notes list as markdown
   */
  private formatNotesListMarkdown(notes: Note[]): string {
    if (notes.length === 0) {
      return 'No notes found.';
    }

    let markdown = `## Notes (${notes.length})\n\n`;

    for (const note of notes) {
      const pin = note.pinned ? ' [Pinned]' : '';
      const archived = note.archived ? ' *(Archived)*' : '';
      const tags = note.tags.length > 0 ? ` - ${note.tags.join(', ')}` : '';
      const folder = note.folder ? ` [${note.folder}]` : '';

      markdown += `### ${note.title}${pin}${archived}\n`;
      markdown += `${folder}${tags}\n`;
      markdown += `${note.content.substring(0, 100)}${note.content.length > 100 ? '...' : ''}\n`;
      markdown += `*Updated: ${new Date(note.updatedAt).toLocaleDateString()}*\n\n`;
    }

    return markdown;
  }

  /**
   * Format search results as markdown
   */
  private formatSearchResultsMarkdown(
    results: NoteSearchResult[],
    query: string
  ): string {
    if (results.length === 0) {
      return `No notes found matching "${query}".`;
    }

    let markdown = `## Search Results for "${query}"\n\n`;
    markdown += `*Found ${results.length} matching note(s)*\n\n`;

    for (const result of results) {
      const score = Math.round(result.relevanceScore);
      markdown += `### ${result.note.title} (${score}% match)\n`;
      markdown += `Matched: ${result.matchedTerms.join(', ')}\n\n`;
      markdown += `> ${result.snippet}\n\n`;
    }

    return markdown;
  }
}

export default NotesTool;
