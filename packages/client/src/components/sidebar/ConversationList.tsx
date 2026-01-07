import { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useChatStore, Conversation } from '@/stores/chatStore';
import { formatDistanceToNow } from 'date-fns';

interface ConversationListProps {
  isCollapsed?: boolean;
}

export function ConversationList({ isCollapsed = false }: ConversationListProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const {
    conversations,
    currentConversationId,
    setCurrentConversation,
    createConversation,
    deleteConversation,
    loadConversations,
    isLoadingConversations,
  } = useChatStore();

  // Load conversations on mount
  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // Filter conversations based on search
  const filteredConversations = useMemo(() => {
    if (!searchQuery.trim()) return conversations;
    const query = searchQuery.toLowerCase();
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(query) ||
        c.messages.some((m) => m.content.toLowerCase().includes(query))
    );
  }, [conversations, searchQuery]);

  // Group conversations by time
  const groupedConversations = useMemo(() => {
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const weekMs = 7 * dayMs;

    const groups: { label: string; conversations: Conversation[] }[] = [
      { label: 'Today', conversations: [] },
      { label: 'This Week', conversations: [] },
      { label: 'Earlier', conversations: [] },
    ];

    filteredConversations.forEach((conv) => {
      const age = now - conv.updatedAt;
      if (age < dayMs) {
        groups[0].conversations.push(conv);
      } else if (age < weekMs) {
        groups[1].conversations.push(conv);
      } else {
        groups[2].conversations.push(conv);
      }
    });

    return groups.filter((g) => g.conversations.length > 0);
  }, [filteredConversations]);

  const handleNewConversation = async () => {
    await createConversation();
  };

  const handleDeleteConversation = async (id: string) => {
    await deleteConversation(id);
  };

  if (isCollapsed) {
    return (
      <div className="flex flex-col items-center gap-2 py-2">
        <motion.button
          onClick={handleNewConversation}
          className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#3b82f6] to-[#8b5cf6] flex items-center justify-center text-white shadow-lg shadow-[rgba(59,130,246,0.3)]"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
          </svg>
        </motion.button>

        {/* Mini conversation indicators */}
        <div className="flex flex-col gap-1.5 mt-2">
          {conversations.slice(0, 5).map((conv) => (
            <motion.button
              key={conv.id}
              onClick={() => setCurrentConversation(conv.id)}
              className={`
                w-2 h-2 rounded-full transition-all duration-200
                ${conv.id === currentConversationId
                  ? 'bg-[#3b82f6] scale-125'
                  : 'bg-[#2a2a2a] hover:bg-[#3a3a3a]'
                }
              `}
              whileHover={{ scale: 1.2 }}
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2">
        <h3 className="text-xs font-semibold text-[#666666] uppercase tracking-wider">
          Conversations
        </h3>
        <span className="text-xs text-[#4a4a4a]">{conversations.length}</span>
      </div>

      {/* New conversation button */}
      <div className="px-2 mb-3">
        <motion.button
          onClick={handleNewConversation}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-gradient-to-r from-[rgba(59,130,246,0.15)] to-[rgba(139,92,246,0.1)] text-[#3b82f6] border border-[rgba(59,130,246,0.2)] hover:border-[rgba(59,130,246,0.4)] transition-all duration-200"
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.99 }}
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
          </svg>
          <span className="text-sm font-medium">New Chat</span>
        </motion.button>
      </div>

      {/* Search */}
      <div className="px-2 mb-3">
        <div className="relative">
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4a4a4a]"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.5}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
            />
          </svg>
          <input
            type="text"
            placeholder="Search conversations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm bg-[rgba(255,255,255,0.03)] border border-[rgba(255,255,255,0.06)] rounded-xl text-[#e5e5e5] placeholder:text-[#4a4a4a] focus:outline-none focus:border-[rgba(59,130,246,0.3)] focus:bg-[rgba(255,255,255,0.05)] transition-all duration-200"
          />
        </div>
      </div>

      {/* Conversation list */}
      <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-4">
        {isLoadingConversations ? (
          <div className="text-center py-8">
            <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-[rgba(255,255,255,0.03)] flex items-center justify-center">
              <svg className="w-6 h-6 text-[#3b82f6] animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            </div>
            <p className="text-sm text-[#4a4a4a]">Loading conversations...</p>
          </div>
        ) : groupedConversations.length === 0 ? (
          <div className="text-center py-8">
            <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-[rgba(255,255,255,0.03)] flex items-center justify-center">
              <svg className="w-6 h-6 text-[#3a3a3a]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 8.511c.884.284 1.5 1.128 1.5 2.097v4.286c0 1.136-.847 2.1-1.98 2.193-.34.027-.68.052-1.02.072v3.091l-3-3c-1.354 0-2.694-.055-4.02-.163a2.115 2.115 0 01-.825-.242m9.345-8.334a2.126 2.126 0 00-.476-.095 48.64 48.64 0 00-8.048 0c-1.131.094-1.976 1.057-1.976 2.192v4.286c0 .837.46 1.58 1.155 1.951m9.345-8.334V6.637c0-1.621-1.152-3.026-2.76-3.235A48.455 48.455 0 0011.25 3c-2.115 0-4.198.137-6.24.402-1.608.209-2.76 1.614-2.76 3.235v6.226c0 1.621 1.152 3.026 2.76 3.235.577.075 1.157.14 1.74.194V21l4.155-4.155" />
              </svg>
            </div>
            <p className="text-sm text-[#4a4a4a]">
              {searchQuery ? 'No conversations found' : 'No conversations yet'}
            </p>
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="text-xs text-[#3b82f6] mt-2 hover:underline"
              >
                Clear search
              </button>
            )}
          </div>
        ) : (
          groupedConversations.map((group) => (
            <div key={group.label}>
              <h4 className="text-xs font-medium text-[#4a4a4a] px-2 mb-1.5">{group.label}</h4>
              <div className="space-y-0.5">
                <AnimatePresence mode="popLayout">
                  {group.conversations.map((conv) => (
                    <ConversationItem
                      key={conv.id}
                      conversation={conv}
                      isActive={conv.id === currentConversationId}
                      isHovered={conv.id === hoveredId}
                      onSelect={() => setCurrentConversation(conv.id)}
                      onDelete={() => handleDeleteConversation(conv.id)}
                      onHover={(hovered) => setHoveredId(hovered ? conv.id : null)}
                    />
                  ))}
                </AnimatePresence>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

interface ConversationItemProps {
  conversation: Conversation;
  isActive: boolean;
  isHovered: boolean;
  onSelect: () => void;
  onDelete: () => void;
  onHover: (hovered: boolean) => void;
}

function ConversationItem({
  conversation,
  isActive,
  isHovered,
  onSelect,
  onDelete,
  onHover,
}: ConversationItemProps) {
  const timeAgo = formatDistanceToNow(conversation.updatedAt, { addSuffix: true });
  const messageCount = conversation.messages.length;
  const lastMessage = conversation.messages[conversation.messages.length - 1];

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="relative"
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
    >
      <button
        onClick={onSelect}
        className={`
          w-full text-left px-3 py-2.5 rounded-xl transition-all duration-200
          ${isActive
            ? 'bg-[rgba(59,130,246,0.1)] border border-[rgba(59,130,246,0.2)]'
            : 'hover:bg-[rgba(255,255,255,0.04)] border border-transparent'
          }
        `}
      >
        {/* Title */}
        <div className="flex items-center gap-2 mb-1">
          <span className={`text-sm font-medium truncate flex-1 ${isActive ? 'text-white' : 'text-[#c0c0c0]'}`}>
            {conversation.title}
          </span>
          {messageCount > 0 && (
            <span className="text-[10px] text-[#4a4a4a] flex-shrink-0">
              {messageCount} msg{messageCount !== 1 ? 's' : ''}
            </span>
          )}
        </div>

        {/* Preview */}
        {lastMessage && (
          <p className="text-xs text-[#666666] truncate mb-1">
            {lastMessage.content.slice(0, 60)}
            {lastMessage.content.length > 60 ? '...' : ''}
          </p>
        )}

        {/* Time */}
        <p className="text-[10px] text-[#4a4a4a]">{timeAgo}</p>
      </button>

      {/* Delete button (appears on hover) */}
      <AnimatePresence>
        {isHovered && !isActive && (
          <motion.button
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg bg-[rgba(239,68,68,0.1)] flex items-center justify-center text-[#ef4444] hover:bg-[rgba(239,68,68,0.2)] transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
            </svg>
          </motion.button>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
