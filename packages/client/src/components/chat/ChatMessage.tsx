import { useState, memo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { TypingIndicator } from './TypingIndicator';

interface ToolResult {
  name: string;
  status: 'success' | 'error';
  content: string;
}

interface ChatMessageProps {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  isStreaming?: boolean;
  toolResults?: ToolResult[];
}

export const ChatMessage = memo(function ChatMessage({
  id,
  role,
  content,
  timestamp,
  isStreaming = false,
  toolResults = [],
}: ChatMessageProps) {
  const [expandedTools, setExpandedTools] = useState<Set<number>>(new Set());
  const isUser = role === 'user';

  const toggleTool = (index: number) => {
    setExpandedTools((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  const formatTime = (date: Date) => {
    return new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(date);
  };

  return (
    <motion.div
      className={`flex w-full ${isUser ? 'justify-end' : 'justify-start'}`}
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        duration: 0.4,
        ease: [0.22, 1, 0.36, 1],
      }}
      layout
    >
      <div className={`flex flex-col max-w-[85%] md:max-w-[75%] ${isUser ? 'items-end' : 'items-start'}`}>
        {/* Message bubble */}
        <motion.div
          className="relative group"
          whileHover={{ scale: 1.005 }}
          transition={{ duration: 0.2 }}
        >
          {/* Subtle glow on hover */}
          <div
            className={`absolute -inset-0.5 rounded-2xl opacity-0 group-hover:opacity-100 blur-md transition-opacity duration-300 ${
              isUser
                ? 'bg-gradient-to-r from-blue-500/20 to-cyan-500/20'
                : 'bg-gradient-to-r from-violet-500/10 to-purple-500/10'
            }`}
          />

          {/* Message content */}
          <div
            className={`relative px-5 py-4 rounded-2xl ${
              isUser
                ? 'rounded-br-md'
                : 'rounded-bl-md'
            }`}
            style={{
              background: isUser
                ? 'linear-gradient(135deg, rgba(59, 130, 246, 0.15) 0%, rgba(6, 182, 212, 0.1) 100%)'
                : 'rgba(20, 20, 20, 0.6)',
              backdropFilter: 'blur(12px)',
              border: isUser
                ? '1px solid rgba(59, 130, 246, 0.2)'
                : '1px solid rgba(255, 255, 255, 0.06)',
              boxShadow: isUser
                ? '0 4px 24px -8px rgba(59, 130, 246, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.05)'
                : '0 4px 24px -8px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.03)',
            }}
          >
            {/* Content */}
            <div
              className="text-sm leading-relaxed"
              style={{
                fontFamily: 'Sora, sans-serif',
                color: isUser ? 'rgba(255, 255, 255, 0.95)' : 'rgba(255, 255, 255, 0.85)',
              }}
            >
              {isUser ? (
                <p className="whitespace-pre-wrap">{content}</p>
              ) : (
                <div className="prose prose-invert prose-sm max-w-none">
                  <ReactMarkdown
                    components={{
                      code({ node, inline, className, children, ...props }) {
                        const match = /language-(\w+)/.exec(className || '');
                        return !inline && match ? (
                          <div className="relative my-3 rounded-lg overflow-hidden">
                            {/* Code language label */}
                            <div
                              className="absolute top-0 right-0 px-3 py-1 text-[10px] uppercase tracking-wider rounded-bl-lg"
                              style={{
                                background: 'rgba(139, 92, 246, 0.2)',
                                color: 'rgba(139, 92, 246, 0.8)',
                                fontFamily: 'JetBrains Mono, monospace',
                              }}
                            >
                              {match[1]}
                            </div>
                            <SyntaxHighlighter
                              style={oneDark}
                              language={match[1]}
                              PreTag="div"
                              customStyle={{
                                margin: 0,
                                padding: '1.25rem',
                                background: 'rgba(0, 0, 0, 0.4)',
                                fontSize: '0.8rem',
                                borderRadius: '0.5rem',
                                border: '1px solid rgba(255, 255, 255, 0.05)',
                              }}
                              {...props}
                            >
                              {String(children).replace(/\n$/, '')}
                            </SyntaxHighlighter>
                          </div>
                        ) : (
                          <code
                            className="px-1.5 py-0.5 rounded text-[13px]"
                            style={{
                              background: 'rgba(139, 92, 246, 0.15)',
                              color: 'rgba(196, 181, 253, 0.9)',
                              fontFamily: 'JetBrains Mono, monospace',
                            }}
                            {...props}
                          >
                            {children}
                          </code>
                        );
                      },
                      p({ children }) {
                        return <p className="mb-3 last:mb-0">{children}</p>;
                      },
                      ul({ children }) {
                        return <ul className="mb-3 ml-4 list-disc list-outside space-y-1">{children}</ul>;
                      },
                      ol({ children }) {
                        return <ol className="mb-3 ml-4 list-decimal list-outside space-y-1">{children}</ol>;
                      },
                      li({ children }) {
                        return <li className="text-white/80">{children}</li>;
                      },
                      a({ href, children }) {
                        return (
                          <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-400 hover:text-blue-300 underline underline-offset-2 transition-colors"
                          >
                            {children}
                          </a>
                        );
                      },
                      blockquote({ children }) {
                        return (
                          <blockquote
                            className="pl-4 my-3 italic text-white/60"
                            style={{
                              borderLeft: '2px solid rgba(139, 92, 246, 0.4)',
                            }}
                          >
                            {children}
                          </blockquote>
                        );
                      },
                    }}
                  >
                    {content}
                  </ReactMarkdown>
                </div>
              )}

              {/* Streaming indicator */}
              {isStreaming && !isUser && (
                <span className="inline-flex ml-1">
                  <motion.span
                    className="w-2 h-4 bg-violet-400/60 rounded-sm"
                    animate={{ opacity: [1, 0.3, 1] }}
                    transition={{ duration: 0.8, repeat: Infinity }}
                  />
                </span>
              )}
            </div>
          </div>
        </motion.div>

        {/* Tool Results */}
        <AnimatePresence>
          {toolResults.length > 0 && (
            <motion.div
              className="mt-2 space-y-2 w-full"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
            >
              {toolResults.map((tool, index) => (
                <motion.div
                  key={index}
                  className="rounded-xl overflow-hidden"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                  style={{
                    background: 'rgba(15, 15, 15, 0.5)',
                    border: `1px solid ${
                      tool.status === 'success'
                        ? 'rgba(16, 185, 129, 0.2)'
                        : 'rgba(239, 68, 68, 0.2)'
                    }`,
                  }}
                >
                  {/* Tool header */}
                  <button
                    onClick={() => toggleTool(index)}
                    className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-white/[0.02] transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      {/* Status indicator */}
                      <div
                        className={`w-2 h-2 rounded-full ${
                          tool.status === 'success' ? 'bg-emerald-500' : 'bg-red-500'
                        }`}
                        style={{
                          boxShadow:
                            tool.status === 'success'
                              ? '0 0 8px rgba(16, 185, 129, 0.5)'
                              : '0 0 8px rgba(239, 68, 68, 0.5)',
                        }}
                      />
                      <span
                        className="text-xs uppercase tracking-wider text-white/50"
                        style={{ fontFamily: 'JetBrains Mono, monospace' }}
                      >
                        {tool.name}
                      </span>
                    </div>
                    <motion.svg
                      className="w-4 h-4 text-white/30"
                      animate={{ rotate: expandedTools.has(index) ? 180 : 0 }}
                      transition={{ duration: 0.2 }}
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M19 9l-7 7-7-7"
                      />
                    </motion.svg>
                  </button>

                  {/* Tool content */}
                  <AnimatePresence>
                    {expandedTools.has(index) && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="px-4 pb-3"
                      >
                        <div
                          className="p-3 rounded-lg text-xs text-white/60 overflow-x-auto"
                          style={{
                            background: 'rgba(0, 0, 0, 0.3)',
                            fontFamily: 'JetBrains Mono, monospace',
                          }}
                        >
                          <pre className="whitespace-pre-wrap">{tool.content}</pre>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Timestamp */}
        <motion.span
          className="mt-2 text-[10px] tracking-wider text-white/25 px-1"
          style={{ fontFamily: 'JetBrains Mono, monospace' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
        >
          {formatTime(timestamp)}
        </motion.span>
      </div>
    </motion.div>
  );
});
