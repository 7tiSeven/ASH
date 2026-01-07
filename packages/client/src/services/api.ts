const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api/v1';

// Default user ID for development (matches the seeded user in database)
export const DEFAULT_USER_ID = '00000000-0000-0000-0000-000000000001';

interface RequestOptions extends RequestInit {
  timeout?: number;
}

interface ApiResponse<T> {
  data: T;
  status: number;
  ok: boolean;
}

interface ApiError {
  message: string;
  status: number;
  code?: string;
}

class ApiClient {
  private baseUrl: string;
  private defaultHeaders: HeadersInit;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
    this.defaultHeaders = {
      'Content-Type': 'application/json',
    };
  }

  private async request<T>(
    endpoint: string,
    options: RequestOptions = {}
  ): Promise<ApiResponse<T>> {
    const { timeout = 30000, ...fetchOptions } = options;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(`${this.baseUrl}${endpoint}`, {
        ...fetchOptions,
        headers: {
          ...this.defaultHeaders,
          ...fetchOptions.headers,
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      const contentType = response.headers.get('content-type');
      const isJson = contentType?.includes('application/json');
      const data = isJson ? await response.json() : await response.text();

      if (!response.ok) {
        const error: ApiError = {
          message: isJson ? data.message || 'Request failed' : 'Request failed',
          status: response.status,
          code: isJson ? data.code : undefined,
        };
        throw error;
      }

      return {
        data,
        status: response.status,
        ok: response.ok,
      };
    } catch (error) {
      clearTimeout(timeoutId);

      if (error instanceof Error && error.name === 'AbortError') {
        throw {
          message: 'Request timeout',
          status: 408,
          code: 'TIMEOUT',
        } as ApiError;
      }

      throw error;
    }
  }

  async get<T>(endpoint: string, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { ...options, method: 'GET' });
  }

  async post<T>(endpoint: string, data?: unknown, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async put<T>(endpoint: string, data?: unknown, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async patch<T>(endpoint: string, data?: unknown, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PATCH',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async delete<T>(endpoint: string, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { ...options, method: 'DELETE' });
  }

  setHeader(key: string, value: string) {
    this.defaultHeaders = {
      ...this.defaultHeaders,
      [key]: value,
    };
  }

  removeHeader(key: string) {
    const headers = { ...this.defaultHeaders } as Record<string, string>;
    delete headers[key];
    this.defaultHeaders = headers;
  }
}

// Create singleton instance
export const api = new ApiClient(API_BASE_URL);

// Conversation types matching backend
export interface BackendConversation {
  id: string;
  userId: string;
  title?: string;
  summary?: string;
  status: 'active' | 'archived' | 'deleted';
  metadata: {
    totalMessages: number;
    totalTokens: number;
    memoryExtractions: number;
  };
  tags: string[];
  pinnedAt?: string;
  createdAt: string;
  updatedAt: string;
  lastMessageAt?: string;
}

export interface BackendMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: Array<{ type: string; text?: string }>;
  status: 'pending' | 'streaming' | 'complete' | 'error' | 'cancelled';
  metadata?: Record<string, unknown>;
  parentId?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ConversationWithMessages extends BackendConversation {
  messages: BackendMessage[];
}

// Chat-specific API functions
export const chatApi = {
  // Create a new conversation
  createConversation: async (title?: string, tags?: string[]) => {
    return api.post<BackendConversation>('/conversations', {
      userId: DEFAULT_USER_ID,
      title,
      tags,
    });
  },

  // Get all conversations for the user
  getConversations: async (limit = 50, offset = 0) => {
    return api.get<{
      conversations: BackendConversation[];
      total: number;
      limit: number;
      offset: number;
    }>(`/conversations?userId=${DEFAULT_USER_ID}&limit=${limit}&offset=${offset}`);
  },

  // Get a single conversation
  getConversation: async (id: string) => {
    return api.get<BackendConversation>(`/conversations/${id}`);
  },

  // Get conversation with messages
  getConversationWithMessages: async (id: string, limit = 50) => {
    return api.get<ConversationWithMessages>(`/conversations/${id}/messages?limit=${limit}`);
  },

  // Update conversation
  updateConversation: async (id: string, data: { title?: string; status?: string; tags?: string[] }) => {
    return api.patch<BackendConversation>(`/conversations/${id}`, data);
  },

  // Delete conversation (soft delete)
  deleteConversation: async (id: string) => {
    return api.delete(`/conversations/${id}`);
  },

  // Generate title for conversation
  generateTitle: async (id: string) => {
    return api.post<{ title: string }>(`/conversations/${id}/generate-title`);
  },

  // Send a message with SSE streaming
  streamMessage: async (
    conversationId: string,
    content: string,
    onChunk: (chunk: string) => void,
    onComplete: (fullContent: string, messageId: string) => void,
    onError: (error: Error) => void
  ) => {
    try {
      const response = await fetch(`${API_BASE_URL}/chat/message`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ conversationId, content }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('No response body');
      }

      const decoder = new TextDecoder();
      let fullContent = '';
      let assistantMessageId = '';

      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          onComplete(fullContent, assistantMessageId);
          break;
        }

        const chunk = decoder.decode(value, { stream: true });

        // Parse SSE format
        const lines = chunk.split('\n');
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            if (data === '[DONE]') {
              onComplete(fullContent, assistantMessageId);
              return;
            }
            try {
              const parsed = JSON.parse(data);
              if (parsed.type === 'assistant_start') {
                assistantMessageId = parsed.messageId;
              } else if (parsed.type === 'chunk' && parsed.delta) {
                fullContent += parsed.delta;
                onChunk(parsed.delta);
              } else if (parsed.type === 'complete') {
                fullContent = parsed.content || fullContent;
                onComplete(fullContent, assistantMessageId);
                return;
              } else if (parsed.type === 'error') {
                throw new Error(parsed.error || 'Stream error');
              }
            } catch (e) {
              // Not JSON, treat as raw text
              if (data.trim()) {
                fullContent += data;
                onChunk(data);
              }
            }
          }
        }
      }
    } catch (error) {
      onError(error instanceof Error ? error : new Error('Stream error'));
    }
  },
};

// User-specific API functions
export const userApi = {
  getProfile: async () => {
    return api.get<{
      id: string;
      name: string;
      email: string;
      avatar?: string;
    }>('/user/profile');
  },

  updateProfile: async (data: { name?: string; avatar?: string }) => {
    return api.patch('/user/profile', data);
  },

  getPreferences: async () => {
    return api.get('/user/preferences');
  },

  updatePreferences: async (preferences: Record<string, unknown>) => {
    return api.put('/user/preferences', preferences);
  },
};

// Voice-specific API functions
export const voiceApi = {
  // Transcribe audio to text
  transcribe: async (audioBlob: Blob, language?: string): Promise<{ text: string }> => {
    const formData = new FormData();
    formData.append('audio', audioBlob, 'audio.webm');
    if (language) {
      formData.append('language', language);
    }

    const response = await fetch(`${API_BASE_URL}/voice/transcribe`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      throw new Error(`Transcription failed: ${response.status}`);
    }

    return response.json();
  },

  // Synthesize text to speech
  synthesize: async (
    text: string,
    options: {
      voice?: 'alloy' | 'echo' | 'fable' | 'onyx' | 'nova' | 'shimmer';
      model?: 'tts-1' | 'tts-1-hd';
      speed?: number;
      format?: 'mp3' | 'opus' | 'aac' | 'flac';
    } = {}
  ): Promise<ArrayBuffer> => {
    const response = await fetch(`${API_BASE_URL}/voice/synthesize`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text,
        voice: options.voice || 'nova',
        model: options.model || 'tts-1',
        speed: options.speed || 1.0,
        format: options.format || 'mp3',
      }),
    });

    if (!response.ok) {
      throw new Error(`Speech synthesis failed: ${response.status}`);
    }

    return response.arrayBuffer();
  },

  // Get available voices
  getVoices: async () => {
    return api.get<{
      voices: Array<{
        id: string;
        name: string;
        description: string;
      }>;
    }>('/voice/voices');
  },
};

export default api;
