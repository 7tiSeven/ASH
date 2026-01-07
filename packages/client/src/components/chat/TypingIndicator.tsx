import { motion } from 'framer-motion';

interface TypingIndicatorProps {
  color?: string;
}

export function TypingIndicator({ color = '#8B5CF6' }: TypingIndicatorProps) {
  return (
    <div className="flex items-center gap-1.5 py-1">
      {[0, 1, 2].map((index) => (
        <motion.div
          key={index}
          className="relative"
          initial={{ scale: 0.8, opacity: 0.3 }}
          animate={{
            scale: [0.8, 1.2, 0.8],
            opacity: [0.3, 1, 0.3],
          }}
          transition={{
            duration: 1.4,
            repeat: Infinity,
            delay: index * 0.2,
            ease: 'easeInOut',
          }}
        >
          {/* Glow effect */}
          <div
            className="absolute inset-0 rounded-full blur-[3px]"
            style={{
              background: color,
              opacity: 0.5,
            }}
          />
          {/* Main dot */}
          <div
            className="relative w-2 h-2 rounded-full"
            style={{
              background: `linear-gradient(135deg, ${color} 0%, ${adjustColor(color, -30)} 100%)`,
              boxShadow: `0 0 8px ${color}40`,
            }}
          />
        </motion.div>
      ))}

      {/* "ASH is thinking" text */}
      <motion.span
        className="ml-2 text-[11px] tracking-wider"
        style={{
          fontFamily: 'JetBrains Mono, monospace',
          color: 'rgba(255, 255, 255, 0.4)',
        }}
        animate={{ opacity: [0.4, 0.7, 0.4] }}
        transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
      >
        thinking
      </motion.span>
    </div>
  );
}

// Alternative cosmic typing indicator with wave effect
export function TypingIndicatorWave({ color = '#8B5CF6' }: TypingIndicatorProps) {
  const dotCount = 5;

  return (
    <div className="flex items-center gap-1 py-2">
      {Array.from({ length: dotCount }).map((_, index) => (
        <motion.div
          key={index}
          className="w-1.5 h-1.5 rounded-full"
          style={{
            background: color,
            boxShadow: `0 0 6px ${color}60`,
          }}
          animate={{
            y: [0, -8, 0],
            opacity: [0.3, 1, 0.3],
            scale: [0.8, 1.1, 0.8],
          }}
          transition={{
            duration: 1,
            repeat: Infinity,
            delay: index * 0.1,
            ease: 'easeInOut',
          }}
        />
      ))}
    </div>
  );
}

// Pulsing orb indicator (matches the main Orb aesthetic)
export function TypingIndicatorOrb({ color = '#8B5CF6' }: TypingIndicatorProps) {
  return (
    <div className="flex items-center gap-3 py-1">
      <motion.div
        className="relative w-6 h-6"
        animate={{ rotate: 360 }}
        transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
      >
        {/* Outer ring */}
        <motion.div
          className="absolute inset-0 rounded-full"
          style={{
            border: `1px solid ${color}40`,
          }}
          animate={{ scale: [1, 1.3, 1], opacity: [0.5, 0, 0.5] }}
          transition={{ duration: 2, repeat: Infinity }}
        />

        {/* Inner orb */}
        <motion.div
          className="absolute inset-1 rounded-full"
          style={{
            background: `radial-gradient(circle at 30% 30%, ${color}, ${adjustColor(color, -40)})`,
            boxShadow: `0 0 12px ${color}60`,
          }}
          animate={{
            scale: [0.9, 1.1, 0.9],
          }}
          transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
        />
      </motion.div>

      <motion.span
        className="text-xs tracking-wider"
        style={{
          fontFamily: 'Sora, sans-serif',
          color: 'rgba(255, 255, 255, 0.5)',
        }}
        animate={{ opacity: [0.5, 0.8, 0.5] }}
        transition={{ duration: 2, repeat: Infinity }}
      >
        ASH is processing...
      </motion.span>
    </div>
  );
}

// Utility function to adjust color brightness
function adjustColor(color: string, amount: number): string {
  const hex = color.replace('#', '');
  const num = parseInt(hex, 16);

  let r = (num >> 16) + amount;
  let g = ((num >> 8) & 0x00ff) + amount;
  let b = (num & 0x0000ff) + amount;

  r = Math.max(0, Math.min(255, r));
  g = Math.max(0, Math.min(255, g));
  b = Math.max(0, Math.min(255, b));

  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}
