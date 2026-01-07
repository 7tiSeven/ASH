import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { chatApi, BackendConversation, BackendMessage } from '@/services/api';

// Helper to check if string is a valid UUID
const isValidUUID = (id: string | null | undefined): boolean => {
  if (!id) return false;
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(id);
};

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  metadata?: {
    model?: string;
    tokens?: number;
    duration?: number;
  };
}

export interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  createdAt: number;
  updatedAt: number;
  isFromBackend?: boolean;
}

interface ChatState {
  // Current conversation
  currentConversationId: string | null;
  conversations: Conversation[];
  messages: Message[];

  // Loading states
  isLoading: boolean;
  isLoadingConversations: boolean;
  isLoadingMessages: boolean;

  // UI state
  isStreaming: boolean;
  streamingContent: string;
  error: string | null;

  // Actions
  setCurrentConversation: (id: string | null) => void;
  createConversation: () => Promise<string>;
  deleteConversation: (id: string) => Promise<void>;
  loadConversations: () => Promise<void>;
  loadConversationMessages: (id: string) => Promise<void>;

  addMessage: (message: Omit<Message, 'id' | 'timestamp'> & { id?: string }) => void;
  updateMessage: (id: string, content: string) => void;
  clearMessages: () => void;

  setStreaming: (isStreaming: boolean) => void;
  appendStreamingContent: (content: string) => void;
  clearStreamingContent: () => void;

  setError: (error: string | null) => void;

  // Send message with streaming
  sendMessage: (content: string) => Promise<void>;
}

const generateId = () => `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

// Convert backend message to frontend format
const convertBackendMessage = (msg: BackendMessage): Message => {
  const textContent = msg.content.find(c => c.type === 'text');
  return {
    id: msg.id,
    role: msg.role as 'user' | 'assistant' | 'system',
    content: textContent?.text || '',
    timestamp: new Date(msg.createdAt).getTime(),
  };
};

// Convert backend conversation to frontend format
const convertBackendConversation = (conv: BackendConversation): Conversation => ({
  id: conv.id,
  title: conv.title || 'New Conversation',
  messages: [],
  createdAt: new Date(conv.createdAt).getTime(),
  updatedAt: new Date(conv.updatedAt).getTime(),
  isFromBackend: true,
});

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      // Initial state
      currentConversationId: null,
      conversations: [],
      messages: [],
      isLoading: false,
      isLoadingConversations: false,
      isLoadingMessages: false,
      isStreaming: false,
      streamingContent: '',
      error: null,

      // Load conversations from backend
      loadConversations: async () => {
        set({ isLoadingConversations: true, error: null });
        try {
          const response = await chatApi.getConversations();
          const backendConversations = response.data.conversations.map(convertBackendConversation);

          // Merge with any local-only conversations
          const localOnlyConversations = get().conversations.filter(c => !c.isFromBackend);

          set({
            conversations: [...backendConversations, ...localOnlyConversations],
            isLoadingConversations: false,
          });
        } catch (error) {
          console.error('Failed to load conversations:', error);
          set({
            isLoadingConversations: false,
            error: 'Failed to load conversations',
          });
        }
      },

      // Load messages for a conversation
      loadConversationMessages: async (id: string) => {
        set({ isLoadingMessages: true, error: null });
        try {
          const response = await chatApi.getConversationWithMessages(id);
          const messages = response.data.messages.map(convertBackendMessage);

          // Update the conversation in the list with messages
          set((state) => ({
            messages,
            conversations: state.conversations.map(c =>
              c.id === id ? { ...c, messages } : c
            ),
            isLoadingMessages: false,
          }));
        } catch (error) {
          console.error('Failed to load messages:', error);
          set({
            isLoadingMessages: false,
            error: 'Failed to load messages',
          });
        }
      },

      // Set current conversation and load its messages
      setCurrentConversation: (id) => {
        if (!id) {
          set({ currentConversationId: null, messages: [] });
          return;
        }

        const conversation = get().conversations.find((c) => c.id === id);
        set({
          currentConversationId: id,
          messages: conversation?.messages || [],
        });

        // Load messages from backend if it's a backend conversation
        if (conversation?.isFromBackend) {
          get().loadConversationMessages(id);
        }
      },

      // Create a new conversation via backend
      createConversation: async () => {
        set({ isLoading: true, error: null });
        try {
          const response = await chatApi.createConversation('New Conversation');
          const conversation = convertBackendConversation(response.data);

          set((state) => ({
            conversations: [conversation, ...state.conversations],
            currentConversationId: conversation.id,
            messages: [],
            isLoading: false,
          }));

          return conversation.id;
        } catch (error) {
          console.error('Failed to create conversation:', error);

          // Fallback to local-only conversation
          const id = generateId();
          const conversation: Conversation = {
            id,
            title: 'New Conversation',
            messages: [],
            createdAt: Date.now(),
            updatedAt: Date.now(),
            isFromBackend: false,
          };

          set((state) => ({
            conversations: [conversation, ...state.conversations],
            currentConversationId: id,
            messages: [],
            isLoading: false,
            error: 'Created local conversation (offline mode)',
          }));

          return id;
        }
      },

      // Delete conversation via backend
      deleteConversation: async (id) => {
        try {
          await chatApi.deleteConversation(id);
        } catch (error) {
          console.error('Failed to delete conversation from backend:', error);
        }

        set((state) => {
          const filtered = state.conversations.filter((c) => c.id !== id);
          const newCurrentId =
            state.currentConversationId === id
              ? filtered[0]?.id || null
              : state.currentConversationId;

          return {
            conversations: filtered,
            currentConversationId: newCurrentId,
            messages:
              newCurrentId === state.currentConversationId
                ? state.messages
                : filtered.find((c) => c.id === newCurrentId)?.messages || [],
          };
        });
      },

      // Add a message locally
      addMessage: (messageData) => {
        const message: Message = {
          ...messageData,
          id: messageData.id || generateId(),
          timestamp: Date.now(),
        };

        set((state) => {
          const newMessages = [...state.messages, message];

          // Update conversation if exists
          const conversations = state.conversations.map((c) =>
            c.id === state.currentConversationId
              ? {
                  ...c,
                  messages: newMessages,
                  updatedAt: Date.now(),
                  title:
                    c.messages.length === 0 && messageData.role === 'user'
                      ? messageData.content.slice(0, 50)
                      : c.title,
                }
              : c
          );

          return {
            messages: newMessages,
            conversations,
          };
        });
      },

      // Send message with streaming response
      sendMessage: async (content: string) => {
        const state = get();
        let conversationId = state.currentConversationId;

        // Create conversation if needed
        if (!conversationId) {
          conversationId = await get().createConversation();
        }

        // Add user message locally (will be synced from backend response)
        const userMessage: Message = {
          id: generateId(),
          role: 'user',
          content,
          timestamp: Date.now(),
        };

        set((s) => ({
          messages: [...s.messages, userMessage],
          isStreaming: true,
          streamingContent: '',
          error: null,
        }));

        // Stream the response
        try {
          await chatApi.streamMessage(
            conversationId,
            content,
            // onChunk
            (chunk) => {
              set((s) => ({
                streamingContent: s.streamingContent + chunk,
              }));
            },
            // onComplete
            (fullContent, messageId) => {
              const assistantMessage: Message = {
                id: messageId || generateId(),
                role: 'assistant',
                content: fullContent,
                timestamp: Date.now(),
              };

              set((s) => {
                const newMessages = [...s.messages, assistantMessage];

                // Update conversation
                const conversations = s.conversations.map((c) =>
                  c.id === conversationId
                    ? { ...c, messages: newMessages, updatedAt: Date.now() }
                    : c
                );

                return {
                  messages: newMessages,
                  conversations,
                  isStreaming: false,
                  streamingContent: '',
                };
              });

              // Generate title if this is the first message
              if (get().messages.length <= 2) {
                chatApi.generateTitle(conversationId!).then((response) => {
                  const title = response.data.title;
                  set((s) => ({
                    conversations: s.conversations.map((c) =>
                      c.id === conversationId ? { ...c, title } : c
                    ),
                  }));
                }).catch(console.error);
              }
            },
            // onError
            (error) => {
              console.error('Stream error:', error);
              set({
                isStreaming: false,
                streamingContent: '',
                error: error.message,
              });
            }
          );
        } catch (error) {
          console.error('Failed to send message:', error);
          set({
            isStreaming: false,
            streamingContent: '',
            error: 'Failed to send message',
          });
        }
      },

      updateMessage: (id, content) => {
        set((state) => {
          const newMessages = state.messages.map((m) =>
            m.id === id ? { ...m, content } : m
          );

          const conversations = state.conversations.map((c) =>
            c.id === state.currentConversationId
              ? { ...c, messages: newMessages, updatedAt: Date.now() }
              : c
          );

          return {
            messages: newMessages,
            conversations,
          };
        });
      },

      clearMessages: () => {
        set((state) => {
          const conversations = state.conversations.map((c) =>
            c.id === state.currentConversationId
              ? { ...c, messages: [], updatedAt: Date.now() }
              : c
          );

          return {
            messages: [],
            conversations,
          };
        });
      },

      setStreaming: (isStreaming) => set({ isStreaming }),

      appendStreamingContent: (content) => {
        set((state) => ({
          streamingContent: state.streamingContent + content,
        }));
      },

      clearStreamingContent: () => set({ streamingContent: '' }),

      setError: (error) => set({ error }),
    }),
    {
      name: 'ash-chat-store',
      partialize: (state) => ({
        // Only persist conversations with valid UUIDs (from backend)
        conversations: state.conversations.filter(c => !c.isFromBackend && isValidUUID(c.id)),
        // Only persist currentConversationId if it's a valid UUID
        currentConversationId: isValidUUID(state.currentConversationId) ? state.currentConversationId : null,
      }),
      // Clean up invalid data on hydration
      onRehydrateStorage: () => (state) => {
        if (state) {
          // Filter out any conversations with invalid IDs
          state.conversations = state.conversations.filter(c => isValidUUID(c.id));
          // Clear currentConversationId if invalid
          if (!isValidUUID(state.currentConversationId)) {
            state.currentConversationId = null;
            state.messages = [];
          }
        }
      },
    }
  )
);
