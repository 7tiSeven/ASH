import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface Tool {
  id: string;
  name: string;
  description: string;
  icon: React.ReactNode;
  enabled: boolean;
  category: 'core' | 'integration' | 'utility';
}

const DEFAULT_TOOLS: Tool[] = [
  {
    id: 'web-search',
    name: 'Web Search',
    description: 'Search the internet for information',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 013 12c0-1.605.42-3.113 1.157-4.418" />
      </svg>
    ),
    enabled: true,
    category: 'core',
  },
  {
    id: 'code-interpreter',
    name: 'Code Runner',
    description: 'Execute Python code snippets',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 6.75L22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3l-4.5 16.5" />
      </svg>
    ),
    enabled: true,
    category: 'core',
  },
  {
    id: 'file-reader',
    name: 'File Reader',
    description: 'Read and analyze uploaded files',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
      </svg>
    ),
    enabled: true,
    category: 'core',
  },
  {
    id: 'image-gen',
    name: 'Image Gen',
    description: 'Generate images from descriptions',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
      </svg>
    ),
    enabled: false,
    category: 'core',
  },
  {
    id: 'calendar',
    name: 'Calendar',
    description: 'Access and manage calendar events',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
      </svg>
    ),
    enabled: false,
    category: 'integration',
  },
  {
    id: 'email',
    name: 'Email',
    description: 'Send and read emails',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
      </svg>
    ),
    enabled: false,
    category: 'integration',
  },
];

interface ToolsPanelProps {
  isCollapsed?: boolean;
  onOpenSettings?: (toolId: string) => void;
}

export function ToolsPanel({ isCollapsed = false, onOpenSettings }: ToolsPanelProps) {
  const [tools, setTools] = useState<Tool[]>(DEFAULT_TOOLS);
  const [hoveredTool, setHoveredTool] = useState<string | null>(null);

  const toggleTool = (toolId: string) => {
    setTools((prev) =>
      prev.map((t) => (t.id === toolId ? { ...t, enabled: !t.enabled } : t))
    );
  };

  const enabledCount = tools.filter((t) => t.enabled).length;

  if (isCollapsed) {
    return (
      <div className="flex flex-col items-center gap-2 py-2">
        {tools.filter((t) => t.enabled).slice(0, 4).map((tool) => (
          <motion.div
            key={tool.id}
            className="w-8 h-8 rounded-lg bg-[rgba(255,255,255,0.04)] flex items-center justify-center text-[#666666]"
            whileHover={{ scale: 1.1, backgroundColor: 'rgba(59,130,246,0.1)' }}
          >
            {tool.icon}
          </motion.div>
        ))}
        {enabledCount > 4 && (
          <div className="w-8 h-8 rounded-lg bg-[rgba(255,255,255,0.04)] flex items-center justify-center text-[10px] text-[#666666] font-medium">
            +{enabledCount - 4}
          </div>
        )}
      </div>
    );
  }

  const categories = [
    { id: 'core', label: 'Core Tools' },
    { id: 'integration', label: 'Integrations' },
    { id: 'utility', label: 'Utilities' },
  ] as const;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2">
        <h3 className="text-xs font-semibold text-[#666666] uppercase tracking-wider">
          Tools
        </h3>
        <span className="text-xs text-[#3b82f6]">{enabledCount} active</span>
      </div>

      {/* Tools grid */}
      <div className="flex-1 overflow-y-auto px-2 pb-2">
        {categories.map((category) => {
          const categoryTools = tools.filter((t) => t.category === category.id);
          if (categoryTools.length === 0) return null;

          return (
            <div key={category.id} className="mb-4">
              <h4 className="text-xs font-medium text-[#4a4a4a] px-2 mb-2">
                {category.label}
              </h4>
              <div className="grid grid-cols-2 gap-2">
                {categoryTools.map((tool) => (
                  <ToolCard
                    key={tool.id}
                    tool={tool}
                    isHovered={hoveredTool === tool.id}
                    onToggle={() => toggleTool(tool.id)}
                    onSettings={() => onOpenSettings?.(tool.id)}
                    onHover={(hovered) => setHoveredTool(hovered ? tool.id : null)}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface ToolCardProps {
  tool: Tool;
  isHovered: boolean;
  onToggle: () => void;
  onSettings?: () => void;
  onHover: (hovered: boolean) => void;
}

function ToolCard({ tool, isHovered, onToggle, onSettings, onHover }: ToolCardProps) {
  return (
    <motion.div
      className={`
        relative p-3 rounded-xl cursor-pointer transition-all duration-200
        ${tool.enabled
          ? 'bg-gradient-to-br from-[rgba(59,130,246,0.1)] to-[rgba(139,92,246,0.05)] border border-[rgba(59,130,246,0.2)]'
          : 'bg-[rgba(255,255,255,0.02)] border border-[rgba(255,255,255,0.04)] hover:border-[rgba(255,255,255,0.08)]'
        }
      `}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
      onClick={onToggle}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
    >
      {/* Icon */}
      <div className={`
        w-9 h-9 rounded-lg mb-2 flex items-center justify-center transition-colors
        ${tool.enabled
          ? 'bg-[rgba(59,130,246,0.15)] text-[#3b82f6]'
          : 'bg-[rgba(255,255,255,0.04)] text-[#666666]'
        }
      `}>
        {tool.icon}
      </div>

      {/* Name */}
      <p className={`text-xs font-medium mb-0.5 ${tool.enabled ? 'text-white' : 'text-[#888888]'}`}>
        {tool.name}
      </p>

      {/* Toggle indicator */}
      <div className={`
        absolute top-2 right-2 w-2 h-2 rounded-full transition-colors
        ${tool.enabled ? 'bg-[#22c55e]' : 'bg-[#3a3a3a]'}
      `} />

      {/* Settings button (on hover) */}
      <AnimatePresence>
        {isHovered && tool.enabled && (
          <motion.button
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            onClick={(e) => {
              e.stopPropagation();
              onSettings?.();
            }}
            className="absolute bottom-2 right-2 w-6 h-6 rounded-md bg-[rgba(255,255,255,0.1)] flex items-center justify-center text-[#888888] hover:text-white hover:bg-[rgba(255,255,255,0.15)] transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 010 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 010-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </motion.button>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
