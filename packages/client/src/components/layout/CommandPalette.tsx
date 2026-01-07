import { useEffect, useState, useCallback } from 'react';
import { Command } from 'cmdk';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface CommandItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  shortcut?: string[];
  action: () => void;
  category: 'navigation' | 'action' | 'recent';
}

export default function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const [search, setSearch] = useState('');
  const navigate = useNavigate();

  // Reset search when closing
  useEffect(() => {
    if (!open) {
      setSearch('');
    }
  }, [open]);

  // Close on escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) {
        onOpenChange(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onOpenChange]);

  const handleSelect = useCallback((callback: () => void) => {
    callback();
    onOpenChange(false);
  }, [onOpenChange]);

  const commands: CommandItem[] = [
    // Navigation
    {
      id: 'nav-chat',
      label: 'Go to Chat',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
        </svg>
      ),
      shortcut: ['G', 'C'],
      action: () => navigate('/'),
      category: 'navigation',
    },
    {
      id: 'nav-settings',
      label: 'Go to Settings',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      ),
      shortcut: ['G', 'S'],
      action: () => navigate('/settings'),
      category: 'navigation',
    },
    // Actions
    {
      id: 'action-new-chat',
      label: 'New Conversation',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
      ),
      shortcut: ['N'],
      action: () => {
        // TODO: Implement new conversation
        navigate('/');
      },
      category: 'action',
    },
    {
      id: 'action-toggle-sidebar',
      label: 'Toggle Sidebar',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      ),
      shortcut: ['Cmd', 'B'],
      action: () => {
        // Dispatch keyboard event for sidebar toggle
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', metaKey: true }));
      },
      category: 'action',
    },
    {
      id: 'action-search-conversations',
      label: 'Search Conversations',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
      ),
      action: () => {
        // TODO: Implement conversation search
      },
      category: 'action',
    },
    {
      id: 'action-create-note',
      label: 'Create Note',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
        </svg>
      ),
      action: () => {
        // TODO: Implement note creation
      },
      category: 'action',
    },
    {
      id: 'action-create-task',
      label: 'Create Task',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
        </svg>
      ),
      action: () => {
        // TODO: Implement task creation
      },
      category: 'action',
    },
  ];

  // Recent items (placeholder - would come from store/API)
  const recentItems: CommandItem[] = [
    {
      id: 'recent-1',
      label: 'Previous conversation about React',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
      action: () => navigate('/'),
      category: 'recent',
    },
    {
      id: 'recent-2',
      label: 'TypeScript help session',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
      action: () => navigate('/'),
      category: 'recent',
    },
  ];

  const overlayVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1 },
  };

  const dialogVariants = {
    hidden: { opacity: 0, scale: 0.95, y: -20 },
    visible: {
      opacity: 1,
      scale: 1,
      y: 0,
      transition: { type: 'spring', damping: 25, stiffness: 300 }
    },
    exit: {
      opacity: 0,
      scale: 0.95,
      y: -20,
      transition: { duration: 0.15 }
    },
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            initial="hidden"
            animate="visible"
            exit="hidden"
            variants={overlayVariants}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
            onClick={() => onOpenChange(false)}
          />

          {/* Command Dialog */}
          <motion.div
            initial="hidden"
            animate="visible"
            exit="exit"
            variants={dialogVariants}
            className="fixed top-[20%] left-1/2 -translate-x-1/2 w-full max-w-xl z-50"
          >
            <Command
              className="bg-ash-darker border border-ash-gray rounded-xl shadow-2xl overflow-hidden"
              shouldFilter={true}
            >
              {/* Search Input */}
              <div className="flex items-center gap-3 px-4 py-3 border-b border-ash-gray">
                <svg className="w-5 h-5 text-ash-muted flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <Command.Input
                  value={search}
                  onValueChange={setSearch}
                  placeholder="Search commands, conversations, notes..."
                  className="flex-1 bg-transparent text-ash-text placeholder:text-ash-muted outline-none text-sm"
                  autoFocus
                />
                <kbd className="px-2 py-1 text-xs text-ash-muted bg-ash-dark border border-ash-gray rounded">
                  ESC
                </kbd>
              </div>

              {/* Command List */}
              <Command.List className="max-h-80 overflow-y-auto p-2">
                <Command.Empty className="py-8 text-center text-ash-muted text-sm">
                  No results found.
                </Command.Empty>

                {/* Recent Items */}
                {!search && recentItems.length > 0 && (
                  <Command.Group heading="Recent" className="mb-2">
                    <div className="px-2 py-1.5 text-xs font-medium text-ash-muted uppercase tracking-wider">
                      Recent
                    </div>
                    {recentItems.map((item) => (
                      <Command.Item
                        key={item.id}
                        value={item.label}
                        onSelect={() => handleSelect(item.action)}
                        className="flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer text-ash-text data-[selected=true]:bg-accent-primary/20 data-[selected=true]:text-accent-primary transition-colors"
                      >
                        <span className="text-ash-muted">{item.icon}</span>
                        <span className="flex-1 text-sm">{item.label}</span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}

                {/* Navigation */}
                <Command.Group heading="Navigation" className="mb-2">
                  <div className="px-2 py-1.5 text-xs font-medium text-ash-muted uppercase tracking-wider">
                    Navigation
                  </div>
                  {commands
                    .filter((c) => c.category === 'navigation')
                    .map((item) => (
                      <Command.Item
                        key={item.id}
                        value={item.label}
                        onSelect={() => handleSelect(item.action)}
                        className="flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer text-ash-text data-[selected=true]:bg-accent-primary/20 data-[selected=true]:text-accent-primary transition-colors"
                      >
                        <span className="text-ash-muted">{item.icon}</span>
                        <span className="flex-1 text-sm">{item.label}</span>
                        {item.shortcut && (
                          <div className="flex items-center gap-1">
                            {item.shortcut.map((key, i) => (
                              <kbd
                                key={i}
                                className="px-1.5 py-0.5 text-xs text-ash-muted bg-ash-dark border border-ash-gray rounded"
                              >
                                {key}
                              </kbd>
                            ))}
                          </div>
                        )}
                      </Command.Item>
                    ))}
                </Command.Group>

                {/* Actions */}
                <Command.Group heading="Actions">
                  <div className="px-2 py-1.5 text-xs font-medium text-ash-muted uppercase tracking-wider">
                    Actions
                  </div>
                  {commands
                    .filter((c) => c.category === 'action')
                    .map((item) => (
                      <Command.Item
                        key={item.id}
                        value={item.label}
                        onSelect={() => handleSelect(item.action)}
                        className="flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer text-ash-text data-[selected=true]:bg-accent-primary/20 data-[selected=true]:text-accent-primary transition-colors"
                      >
                        <span className="text-ash-muted">{item.icon}</span>
                        <span className="flex-1 text-sm">{item.label}</span>
                        {item.shortcut && (
                          <div className="flex items-center gap-1">
                            {item.shortcut.map((key, i) => (
                              <kbd
                                key={i}
                                className="px-1.5 py-0.5 text-xs text-ash-muted bg-ash-dark border border-ash-gray rounded"
                              >
                                {key}
                              </kbd>
                            ))}
                          </div>
                        )}
                      </Command.Item>
                    ))}
                </Command.Group>
              </Command.List>

              {/* Footer */}
              <div className="px-4 py-2 border-t border-ash-gray flex items-center justify-between text-xs text-ash-muted">
                <div className="flex items-center gap-4">
                  <span className="flex items-center gap-1">
                    <kbd className="px-1.5 py-0.5 bg-ash-dark border border-ash-gray rounded">Enter</kbd>
                    to select
                  </span>
                  <span className="flex items-center gap-1">
                    <kbd className="px-1.5 py-0.5 bg-ash-dark border border-ash-gray rounded">Esc</kbd>
                    to close
                  </span>
                </div>
                <span className="flex items-center gap-1">
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 9l4-4 4 4m0 6l-4 4-4-4" />
                  </svg>
                  to navigate
                </span>
              </div>
            </Command>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
