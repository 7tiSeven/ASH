import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { NavItem } from './NavItem';
import { ConversationList } from './ConversationList';
import { ToolsPanel } from './ToolsPanel';
import { UserMenu } from './UserMenu';

type SidebarSection = 'conversations' | 'tools';

interface SidebarProps {
  defaultCollapsed?: boolean;
  onToolSettings?: (toolId: string) => void;
}

export function Sidebar({ defaultCollapsed = false, onToolSettings }: SidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(defaultCollapsed);
  const [activeSection, setActiveSection] = useState<SidebarSection>('conversations');

  const sidebarWidth = isCollapsed ? 72 : 280;

  return (
    <motion.aside
      initial={false}
      animate={{ width: sidebarWidth }}
      transition={{ duration: 0.3, ease: [0.25, 0.1, 0.25, 1] }}
      className="h-screen flex flex-col bg-[#0a0a0a] border-r border-[rgba(255,255,255,0.06)] relative overflow-hidden"
    >
      {/* Subtle gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-b from-[rgba(59,130,246,0.02)] via-transparent to-[rgba(139,92,246,0.02)] pointer-events-none" />

      {/* Header - Logo & Collapse */}
      <div className="relative z-10 flex items-center justify-between px-3 py-4 border-b border-[rgba(255,255,255,0.04)]">
        <motion.div
          initial={false}
          animate={{ gap: isCollapsed ? 0 : 12 }}
          className="flex items-center"
        >
          {/* Logo */}
          <motion.div
            className="flex-shrink-0 w-10 h-10 rounded-xl bg-gradient-to-br from-[#3b82f6] to-[#8b5cf6] flex items-center justify-center shadow-lg shadow-[rgba(59,130,246,0.25)]"
            whileHover={{ scale: 1.05, rotate: 5 }}
            whileTap={{ scale: 0.95 }}
          >
            <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
            </svg>
          </motion.div>

          {/* Brand text */}
          <AnimatePresence>
            {!isCollapsed && (
              <motion.div
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: 'auto' }}
                exit={{ opacity: 0, width: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden"
              >
                <h1 className="text-lg font-semibold tracking-tight whitespace-nowrap">
                  <span className="text-white">ASH</span>
                  <span className="text-[#666666] font-normal ml-1.5 text-sm">Assistant</span>
                </h1>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Collapse button */}
        <motion.button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className={`
            flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center
            text-[#666666] hover:text-white hover:bg-[rgba(255,255,255,0.06)]
            transition-all duration-200
            ${isCollapsed ? 'absolute right-2' : ''}
          `}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
        >
          <motion.svg
            className="w-4 h-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
            animate={{ rotate: isCollapsed ? 180 : 0 }}
            transition={{ duration: 0.3 }}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
          </motion.svg>
        </motion.button>
      </div>

      {/* Navigation tabs */}
      <div className="relative z-10 flex items-center gap-1 px-2 py-2">
        <NavItem
          icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 8.511c.884.284 1.5 1.128 1.5 2.097v4.286c0 1.136-.847 2.1-1.98 2.193-.34.027-.68.052-1.02.072v3.091l-3-3c-1.354 0-2.694-.055-4.02-.163a2.115 2.115 0 01-.825-.242m9.345-8.334a2.126 2.126 0 00-.476-.095 48.64 48.64 0 00-8.048 0c-1.131.094-1.976 1.057-1.976 2.192v4.286c0 .837.46 1.58 1.155 1.951m9.345-8.334V6.637c0-1.621-1.152-3.026-2.76-3.235A48.455 48.455 0 0011.25 3c-2.115 0-4.198.137-6.24.402-1.608.209-2.76 1.614-2.76 3.235v6.226c0 1.621 1.152 3.026 2.76 3.235.577.075 1.157.14 1.74.194V21l4.155-4.155" />
            </svg>
          }
          label="Chats"
          isActive={activeSection === 'conversations'}
          isCollapsed={isCollapsed}
          onClick={() => setActiveSection('conversations')}
        />
        <NavItem
          icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M11.42 15.17L17.25 21A2.652 2.652 0 0021 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.655 5.653a2.548 2.548 0 11-3.586-3.586l6.837-5.63m5.108-.233c.55-.164 1.163-.188 1.743-.14a4.5 4.5 0 004.486-6.336l-3.276 3.277a3.004 3.004 0 01-2.25-2.25l3.276-3.276a4.5 4.5 0 00-6.336 4.486c.091 1.076-.071 2.264-.904 2.95l-.102.085m-1.745 1.437L5.909 7.5H4.5L2.25 3.75l1.5-1.5L7.5 4.5v1.409l4.26 4.26m-1.745 1.437l1.745-1.437m6.615 8.206L15.75 15.75M4.867 19.125h.008v.008h-.008v-.008z" />
            </svg>
          }
          label="Tools"
          isActive={activeSection === 'tools'}
          isCollapsed={isCollapsed}
          badge={3}
          onClick={() => setActiveSection('tools')}
        />
      </div>

      {/* Divider */}
      <div className="mx-3 border-t border-[rgba(255,255,255,0.04)]" />

      {/* Main content area */}
      <div className="relative z-10 flex-1 overflow-hidden py-2">
        <AnimatePresence mode="wait">
          {activeSection === 'conversations' ? (
            <motion.div
              key="conversations"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.2 }}
              className="h-full"
            >
              <ConversationList isCollapsed={isCollapsed} />
            </motion.div>
          ) : (
            <motion.div
              key="tools"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
              className="h-full"
            >
              <ToolsPanel isCollapsed={isCollapsed} onOpenSettings={onToolSettings} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Quick actions */}
      <div className="relative z-10 px-2 py-2 border-t border-[rgba(255,255,255,0.04)]">
        <NavItem
          icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 010 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 010-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          }
          label="Settings"
          isCollapsed={isCollapsed}
          onClick={() => {/* Navigate to settings */}}
        />
        <NavItem
          icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9 5.25h.008v.008H12v-.008z" />
            </svg>
          }
          label="Help"
          isCollapsed={isCollapsed}
          onClick={() => {/* Open help */}}
        />
      </div>

      {/* User menu at bottom */}
      <div className="relative z-10 px-2 pb-3 pt-2 border-t border-[rgba(255,255,255,0.04)]">
        <UserMenu isCollapsed={isCollapsed} />
      </div>

      {/* Decorative elements */}
      <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-[rgba(59,130,246,0.03)] to-transparent pointer-events-none" />
    </motion.aside>
  );
}
