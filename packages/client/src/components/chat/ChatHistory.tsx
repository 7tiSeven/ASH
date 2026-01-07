import { useRef, useEffect, useCallback, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useChatStore, Message as StoreMessage } from '@/stores/chatStore';
import { ChatMessage } from './ChatMessage';
import { TypingIndicator } from './TypingIndicator';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  isStreaming?: boolean;
  toolResults?: Array<{
    name: string;
    status: 'success' | 'error';
    content: string;
  }>;
}

// Convert store message to component message format
function toComponentMessage(msg: StoreMessage): Message {
  return {
    id: msg.id,
    role: msg.role === 'system' ? 'assistant' : msg.role,
    content: msg.content,
    timestamp: new Date(msg.timestamp),
  };
}

export function ChatHistory() {
  const containerRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [isNearBottom, setIsNearBottom] = useState(true);

  const { messages: storeMessages, isStreaming, streamingContent } = useChatStore();

  // Convert and filter messages
  const messages = storeMessages.map(toComponentMessage);

  // Group messages by date
  const groupedMessages = groupMessagesByDate(messages);

  // Auto-scroll to bottom when new messages arrive (if user is near bottom)
  useEffect(() => {
    if (isNearBottom && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, streamingContent, isNearBottom]);

  // Track scroll position
  const handleScroll = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    const { scrollTop, scrollHeight, clientHeight } = container;
    const distanceFromBottom = scrollHeight - scrollTop - clientHeight;

    setIsNearBottom(distanceFromBottom < 100);
    setShowScrollButton(distanceFromBottom > 300);
  }, []);

  const scrollToBottom = () => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="relative h-full">
      {/* Messages container */}
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="h-full overflow-y-auto overflow-x-hidden px-4 py-6 scroll-smooth"
        style={{
          scrollbarWidth: 'thin',
          scrollbarColor: 'rgba(255, 255, 255, 0.1) transparent',
        }}
      >
        <div className="max-w-3xl mx-auto space-y-6">
          {/* Empty state */}
          {messages.length === 0 && !isStreaming && (
            <motion.div
              className="flex flex-col items-center justify-center py-20 text-center"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
            >
              <div className="space-y-4">
                <motion.div
                  className="text-4xl"
                  animate={{ y: [0, -8, 0] }}
                  transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                >
                  ✧
                </motion.div>
                <h2
                  className="text-lg font-light tracking-wide text-white/60"
                  style={{ fontFamily: 'Sora, sans-serif' }}
                >
                  Start a conversation with ASH
                </h2>
                <p
                  className="text-xs tracking-wider text-white/30 max-w-sm"
                  style={{ fontFamily: 'JetBrains Mono, monospace' }}
                >
                  I can help with coding, research, creative tasks, and much more.
                  Just type a message below.
                </p>
              </div>

              {/* Suggested prompts */}
              <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-3">
                {[
                  'What can you help me with?',
                  'Tell me about your capabilities',
                  'Help me brainstorm ideas',
                  'Explain a complex topic simply',
                ].map((prompt, index) => (
                  <motion.button
                    key={prompt}
                    className="px-4 py-3 rounded-xl text-left text-sm text-white/50 hover:text-white/80 transition-all"
                    style={{
                      background: 'rgba(255, 255, 255, 0.02)',
                      border: '1px solid rgba(255, 255, 255, 0.05)',
                      fontFamily: 'Sora, sans-serif',
                    }}
                    whileHover={{
                      scale: 1.02,
                      backgroundColor: 'rgba(255, 255, 255, 0.05)',
                      borderColor: 'rgba(139, 92, 246, 0.3)',
                    }}
                    whileTap={{ scale: 0.98 }}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.7 + index * 0.1 }}
                  >
                    <span className="text-violet-400/60 mr-2">→</span>
                    {prompt}
                  </motion.button>
                ))}
              </div>
            </motion.div>
          )}

          {/* Grouped messages */}
          <AnimatePresence initial={false}>
            {Object.entries(groupedMessages).map(([dateKey, dateMessages]) => (
              <div key={dateKey} className="space-y-4">
                {/* Date separator */}
                <motion.div
                  className="flex items-center justify-center py-4"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.3 }}
                >
                  <div className="flex items-center gap-4">
                    <div className="h-px w-12 bg-gradient-to-r from-transparent to-white/10" />
                    <span
                      className="text-[10px] uppercase tracking-[0.2em] text-white/30"
                      style={{ fontFamily: 'JetBrains Mono, monospace' }}
                    >
                      {formatDateLabel(dateKey)}
                    </span>
                    <div className="h-px w-12 bg-gradient-to-l from-transparent to-white/10" />
                  </div>
                </motion.div>

                {/* Messages for this date */}
                {dateMessages.map((message, index) => (
                  <ChatMessage
                    key={message.id}
                    {...message}
                    isStreaming={
                      message.role === 'assistant' &&
                      index === dateMessages.length - 1 &&
                      isStreaming
                    }
                  />
                ))}
              </div>
            ))}
          </AnimatePresence>

          {/* Typing indicator for new assistant message */}
          <AnimatePresence>
            {isStreaming && !streamingContent && (
              <motion.div
                className="flex justify-start"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
              >
                <div
                  className="px-5 py-4 rounded-2xl rounded-bl-md"
                  style={{
                    background: 'rgba(20, 20, 20, 0.6)',
                    backdropFilter: 'blur(12px)',
                    border: '1px solid rgba(255, 255, 255, 0.06)',
                  }}
                >
                  <TypingIndicator />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Scroll anchor */}
          <div ref={bottomRef} className="h-px" />
        </div>
      </div>

      {/* Scroll to bottom button */}
      <AnimatePresence>
        {showScrollButton && (
          <motion.button
            className="absolute bottom-4 right-4 p-3 rounded-full shadow-lg"
            style={{
              background: 'rgba(20, 20, 20, 0.9)',
              backdropFilter: 'blur(12px)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
            }}
            onClick={scrollToBottom}
            initial={{ opacity: 0, scale: 0.8, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: 10 }}
            whileHover={{ scale: 1.1, backgroundColor: 'rgba(139, 92, 246, 0.2)' }}
            whileTap={{ scale: 0.95 }}
          >
            <svg
              className="w-5 h-5 text-white/60"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 14l-7 7m0 0l-7-7m7 7V3"
              />
            </svg>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Bottom fade gradient */}
      <div className="absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-[#0a0a0a] to-transparent pointer-events-none" />
    </div>
  );
}

// Helper functions
function groupMessagesByDate(messages: Message[]): Record<string, Message[]> {
  return messages.reduce(
    (groups, message) => {
      const date = new Date(message.timestamp);
      const dateKey = date.toISOString().split('T')[0];

      if (!groups[dateKey]) {
        groups[dateKey] = [];
      }
      groups[dateKey].push(message);

      return groups;
    },
    {} as Record<string, Message[]>
  );
}

function formatDateLabel(dateKey: string): string {
  const date = new Date(dateKey);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  if (dateKey === today.toISOString().split('T')[0]) {
    return 'Today';
  }
  if (dateKey === yesterday.toISOString().split('T')[0]) {
    return 'Yesterday';
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== today.getFullYear() ? 'numeric' : undefined,
  }).format(date);
}
