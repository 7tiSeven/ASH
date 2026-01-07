import { useRef, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AshOrb } from '@/components/orb';
import { ChatHistory } from './ChatHistory';
import { ChatInput } from './ChatInput';
import { useOrbState } from '@/components/orb/useOrbState';
import { useChatStore } from '@/stores/chatStore';

export function ChatContainer() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [orbExpanded, setOrbExpanded] = useState(true);
  const { state: orbState, audioAmplitude } = useOrbState();
  const { messages, isStreaming } = useChatStore();

  // Collapse orb when there are messages
  useEffect(() => {
    if (messages.length > 0) {
      setOrbExpanded(false);
    }
  }, [messages.length]);

  // Get glow color based on orb state
  const glowColors = {
    idle: 'rgba(59, 130, 246, 0.15)',
    listening: 'rgba(16, 185, 129, 0.15)',
    thinking: 'rgba(139, 92, 246, 0.2)',
    talking: 'rgba(245, 158, 11, 0.15)',
    error: 'rgba(239, 68, 68, 0.15)',
  };

  const borderColors = {
    idle: 'rgba(59, 130, 246, 0.2)',
    listening: 'rgba(16, 185, 129, 0.25)',
    thinking: 'rgba(139, 92, 246, 0.3)',
    talking: 'rgba(245, 158, 11, 0.25)',
    error: 'rgba(239, 68, 68, 0.25)',
  };

  return (
    <div
      ref={containerRef}
      className="relative flex flex-col h-screen w-full overflow-hidden"
      style={{
        background: `
          radial-gradient(ellipse 80% 50% at 50% -20%, ${glowColors[orbState]}, transparent),
          radial-gradient(ellipse 60% 40% at 50% 100%, rgba(20, 20, 20, 0.8), transparent),
          linear-gradient(to bottom, #0a0a0a 0%, #0f0f0f 50%, #0a0a0a 100%)
        `,
      }}
    >
      {/* Ambient particles/noise overlay */}
      <div
        className="absolute inset-0 opacity-[0.03] pointer-events-none"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E")`,
        }}
      />

      {/* Orb Section */}
      <motion.div
        className="relative flex-shrink-0 flex items-center justify-center"
        initial={{ height: '60vh' }}
        animate={{
          height: orbExpanded ? '60vh' : '180px',
        }}
        transition={{
          duration: 0.8,
          ease: [0.22, 1, 0.36, 1]
        }}
      >
        {/* Orb glow backdrop */}
        <motion.div
          className="absolute inset-0 flex items-center justify-center pointer-events-none"
          animate={{
            opacity: isStreaming ? 0.8 : 0.5,
          }}
          transition={{ duration: 0.5 }}
        >
          <div
            className="w-[500px] h-[500px] rounded-full blur-[100px]"
            style={{
              background: `radial-gradient(circle, ${glowColors[orbState]} 0%, transparent 70%)`,
            }}
          />
        </motion.div>

        {/* Orb container */}
        <motion.div
          className="relative z-10"
          animate={{
            scale: orbExpanded ? 1 : 0.5,
          }}
          transition={{
            duration: 0.8,
            ease: [0.22, 1, 0.36, 1]
          }}
        >
          <AshOrb
            state={orbState}
            audioAmplitude={audioAmplitude}
            size={orbExpanded ? 'xlarge' : 'medium'}
            interactive={!orbExpanded}
            onClick={orbExpanded ? undefined : () => setOrbExpanded(true)}
          />
        </motion.div>

        {/* ASH label */}
        <AnimatePresence>
          {orbExpanded && (
            <motion.div
              className="absolute bottom-8 left-1/2 -translate-x-1/2 text-center"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ delay: 0.3, duration: 0.5 }}
            >
              <h1
                className="text-2xl font-light tracking-[0.3em] text-white/80"
                style={{ fontFamily: 'Sora, sans-serif' }}
              >
                ASH
              </h1>
              <p
                className="mt-2 text-xs tracking-[0.2em] text-white/40 uppercase"
                style={{ fontFamily: 'JetBrains Mono, monospace' }}
              >
                Your Personal Assistant
              </p>
            </motion.div>
          )}
        </AnimatePresence>

      </motion.div>

      {/* Chat Section */}
      <motion.div
        className="relative flex-1 flex flex-col min-h-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.2 }}
      >
        {/* Top fade gradient */}
        <div className="absolute top-0 left-0 right-0 h-20 bg-gradient-to-b from-[#0a0a0a] to-transparent z-10 pointer-events-none" />

        {/* Chat History */}
        <div className="flex-1 overflow-hidden">
          <ChatHistory />
        </div>

        {/* Input Section */}
        <div className="relative z-20 flex-shrink-0 px-4 pb-6 pt-4">
          {/* Glassmorphic input container */}
          <motion.div
            className="max-w-3xl mx-auto relative"
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.4, duration: 0.5 }}
          >
            {/* Glow effect behind input */}
            <div
              className="absolute -inset-1 rounded-2xl opacity-50 blur-xl transition-all duration-500"
              style={{
                background: `linear-gradient(135deg, ${borderColors[orbState]}, transparent, ${borderColors[orbState]})`,
              }}
            />

            {/* Input wrapper */}
            <div
              className="relative rounded-2xl overflow-hidden"
              style={{
                background: 'rgba(15, 15, 15, 0.8)',
                backdropFilter: 'blur(20px)',
                border: `1px solid ${borderColors[orbState]}`,
                boxShadow: `
                  0 0 0 1px rgba(255, 255, 255, 0.03),
                  0 4px 24px -4px rgba(0, 0, 0, 0.5),
                  inset 0 1px 0 rgba(255, 255, 255, 0.03)
                `,
              }}
            >
              <ChatInput orbState={orbState} />
            </div>
          </motion.div>

          {/* Footer hint */}
          <motion.p
            className="text-center mt-4 text-[10px] tracking-wider text-white/20"
            style={{ fontFamily: 'JetBrains Mono, monospace' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6 }}
          >
            Press Enter to send · Shift + Enter for new line
          </motion.p>
        </div>
      </motion.div>
    </div>
  );
}
