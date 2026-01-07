'use client';

import React, { useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import SiriOrb from '@/components/smoothui/siri-orb';
import { cn } from '@/lib/utils';
import type { OrbState as StoreOrbState } from '@/stores/orbStore';

// Extended OrbState that includes store states
export type OrbState = StoreOrbState;

/**
 * Size presets for the ASH Orb
 */
export type OrbSize = 'small' | 'medium' | 'large' | 'xlarge';

const sizeMap: Record<OrbSize, number> = {
  small: 64,
  medium: 128,
  large: 256,
  xlarge: 384,
};

/**
 * Color palettes for each orb state using oklch for vivid, perceptually uniform colors
 * Each state has a carefully crafted palette that evokes its purpose
 */
const stateColorPalettes: Record<
  OrbState,
  { bg: string; c1: string; c2: string; c3: string; glow: string; glowRgb: string }
> = {
  // Deep ocean blues - calm, serene, trustworthy
  idle: {
    bg: 'oklch(8% 0.02 250)',
    c1: 'oklch(55% 0.22 250)', // Rich cobalt
    c2: 'oklch(65% 0.18 230)', // Cerulean
    c3: 'oklch(50% 0.25 270)', // Deep indigo
    glow: 'oklch(60% 0.20 250)',
    glowRgb: '59, 130, 246',
  },
  // Emerald jade greens - attentive, receptive, alive
  listening: {
    bg: 'oklch(8% 0.02 160)',
    c1: 'oklch(65% 0.20 160)', // Emerald
    c2: 'oklch(70% 0.18 145)', // Jade
    c3: 'oklch(55% 0.22 175)', // Teal depth
    glow: 'oklch(65% 0.18 155)',
    glowRgb: '16, 185, 129',
  },
  // Violet mystical - contemplative, processing, magical
  thinking: {
    bg: 'oklch(8% 0.02 290)',
    c1: 'oklch(55% 0.25 290)', // Deep violet
    c2: 'oklch(65% 0.22 310)', // Magenta bloom
    c3: 'oklch(50% 0.28 270)', // Electric purple
    glow: 'oklch(60% 0.24 290)',
    glowRgb: '139, 92, 246',
  },
  // Warm amber gold - expressive, warm, communicative
  talking: {
    bg: 'oklch(10% 0.03 70)',
    c1: 'oklch(75% 0.18 70)', // Amber
    c2: 'oklch(80% 0.16 55)', // Gold
    c3: 'oklch(65% 0.20 45)', // Warm orange
    glow: 'oklch(75% 0.17 65)',
    glowRgb: '245, 158, 11',
  },
  // Deep crimson - alert, cautious, but refined
  error: {
    bg: 'oklch(8% 0.02 25)',
    c1: 'oklch(55% 0.22 25)', // Crimson
    c2: 'oklch(50% 0.25 15)', // Deep red
    c3: 'oklch(60% 0.18 35)', // Burnt sienna
    glow: 'oklch(55% 0.20 25)',
    glowRgb: '239, 68, 68',
  },
  // Teal success - accomplished, triumphant, completed
  success: {
    bg: 'oklch(8% 0.02 170)',
    c1: 'oklch(70% 0.18 170)', // Bright teal
    c2: 'oklch(75% 0.16 160)', // Aqua
    c3: 'oklch(60% 0.20 180)', // Deep cyan
    glow: 'oklch(70% 0.17 170)',
    glowRgb: '16, 185, 129',
  },
};

/**
 * Animation speed multipliers per state
 */
const stateAnimationSpeed: Record<OrbState, number> = {
  idle: 20, // Slow, peaceful rotation
  listening: 12, // Attentive, slightly faster
  thinking: 6, // Rapid, processing
  talking: 10, // Expressive, medium-fast
  error: 25, // Slow, heavy
  success: 15, // Celebratory, moderate
};

export interface AshOrbProps {
  /** Current orb state */
  state?: OrbState;
  /** Audio amplitude for reactivity (0-1) */
  audioAmplitude?: number;
  /** Size preset */
  size?: OrbSize;
  /** Custom size in pixels (overrides size preset) */
  customSize?: number;
  /** Additional class names */
  className?: string;
  /** Click handler */
  onClick?: () => void;
  /** Whether the orb is interactive */
  interactive?: boolean;
}

/**
 * ASH Orb - The visual centerpiece of the ASH AI assistant
 *
 * An ethereal, cosmic orb that responds to different states with
 * beautiful color transitions, breathing glows, and audio reactivity.
 */
export const AshOrb: React.FC<AshOrbProps> = ({
  state = 'idle',
  audioAmplitude = 0,
  size = 'medium',
  customSize,
  className,
  onClick,
  interactive = true,
}) => {
  const pixelSize = customSize ?? sizeMap[size];
  const palette = stateColorPalettes[state];
  const baseAnimationDuration = stateAnimationSpeed[state];

  // Audio reactivity affects animation speed and scale
  const animationDuration = useMemo(() => {
    const audioInfluence = state === 'listening' || state === 'talking' ? audioAmplitude : 0;
    // Faster animation when audio is active
    return Math.max(baseAnimationDuration * (1 - audioInfluence * 0.5), 3);
  }, [baseAnimationDuration, audioAmplitude, state]);

  // Scale pulse based on audio - MORE NOTICEABLE
  const audioScale = useMemo(() => {
    if (state !== 'listening' && state !== 'talking') return 1;
    return 1 + audioAmplitude * 0.15; // Increased from 0.08 to 0.15
  }, [audioAmplitude, state]);

  // Glow intensity based on state and audio - INCREASED for visibility
  const glowIntensity = useMemo(() => {
    const baseIntensity = state === 'thinking' ? 1.8 : state === 'listening' ? 1.5 : state === 'talking' ? 1.6 : state === 'error' ? 1.2 : 1.3;
    const audioBoost = (state === 'listening' || state === 'talking') ? audioAmplitude * 0.8 : 0;
    return baseIntensity + audioBoost;
  }, [state, audioAmplitude]);

  // Glow animation variants - MORE DRAMATIC for visibility
  const glowVariants = {
    idle: {
      opacity: [0.5, 0.8, 0.5],
      scale: [1, 1.08, 1],
      transition: {
        duration: 3,
        repeat: Infinity,
        ease: 'easeInOut',
      },
    },
    listening: {
      opacity: [0.6, 1, 0.6],
      scale: [1, 1.15, 1],
      transition: {
        duration: 1,
        repeat: Infinity,
        ease: 'easeInOut',
      },
    },
    thinking: {
      opacity: [0.7, 1, 0.7],
      scale: [1, 1.2, 1],
      transition: {
        duration: 0.5,
        repeat: Infinity,
        ease: 'easeInOut',
      },
    },
    talking: {
      opacity: [0.6, 1, 0.6],
      scale: [1, 1.12, 1],
      transition: {
        duration: 0.8,
        repeat: Infinity,
        ease: 'easeInOut',
      },
    },
    error: {
      opacity: [0.4, 0.7, 0.4],
      scale: [1, 1.05, 1],
      transition: {
        duration: 1.5,
        repeat: Infinity,
        ease: 'easeInOut',
      },
    },
    success: {
      opacity: [0.6, 1, 0.6],
      scale: [1, 1.15, 1],
      transition: {
        duration: 0.8,
        repeat: Infinity,
        ease: 'easeInOut',
      },
    },
  };

  // Outer ring pulse for additional depth - MORE VISIBLE
  const ringVariants = {
    idle: {
      opacity: [0.2, 0.4, 0.2],
      scale: [1.1, 1.2, 1.1],
    },
    listening: {
      opacity: [0.3, 0.6, 0.3],
      scale: [1.1, 1.35, 1.1],
    },
    thinking: {
      opacity: [0.4, 0.7, 0.4],
      scale: [1.1, 1.4, 1.1],
    },
    talking: {
      opacity: [0.3, 0.55, 0.3],
      scale: [1.1, 1.3, 1.1],
    },
    error: {
      opacity: [0.2, 0.35, 0.2],
      scale: [1.05, 1.15, 1.05],
    },
    success: {
      opacity: [0.35, 0.6, 0.35],
      scale: [1.1, 1.35, 1.1],
    },
  };

  return (
    <motion.div
      className={cn(
        'relative flex items-center justify-center',
        interactive && 'cursor-pointer',
        className
      )}
      style={{
        width: pixelSize,
        height: pixelSize,
      }}
      onClick={onClick}
      whileHover={interactive ? { scale: 1.02 } : undefined}
      whileTap={interactive ? { scale: 0.98 } : undefined}
    >
      {/* Outermost ethereal ring */}
      <motion.div
        className="absolute inset-0 rounded-full"
        style={{
          background: `radial-gradient(circle, transparent 50%, rgba(${palette.glowRgb}, 0.05) 70%, transparent 100%)`,
        }}
        variants={ringVariants}
        animate={state}
        transition={{
          duration: glowVariants[state].transition.duration * 1.5,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      />

      {/* Primary glow layer */}
      <motion.div
        className="absolute rounded-full"
        style={{
          width: '100%',
          height: '100%',
          background: `radial-gradient(circle at 50% 50%, rgba(${palette.glowRgb}, ${0.3 * glowIntensity}) 0%, rgba(${palette.glowRgb}, ${0.1 * glowIntensity}) 50%, transparent 70%)`,
          filter: `blur(${pixelSize * 0.15}px)`,
        }}
        variants={glowVariants}
        animate={state}
      />

      {/* Secondary inner glow for depth */}
      <motion.div
        className="absolute rounded-full"
        style={{
          width: '85%',
          height: '85%',
          background: `radial-gradient(circle at 50% 50%, rgba(${palette.glowRgb}, ${0.4 * glowIntensity}) 0%, transparent 60%)`,
          filter: `blur(${pixelSize * 0.08}px)`,
        }}
        animate={{
          opacity: [0.5 * glowIntensity, 0.8 * glowIntensity, 0.5 * glowIntensity],
        }}
        transition={{
          duration: glowVariants[state].transition.duration * 0.7,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      />

      {/* Audio reactive scale wrapper */}
      <motion.div
        className="relative"
        style={{
          width: pixelSize * 0.75,
          height: pixelSize * 0.75,
        }}
        animate={{ scale: audioScale }}
        transition={{ duration: 0.1, ease: 'easeOut' }}
      >
        {/* The SiriOrb core with state-based colors */}
        <AnimatePresence mode="wait">
          <motion.div
            key={state}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            transition={{ duration: 0.4, ease: 'easeInOut' }}
            className="w-full h-full"
          >
            <SiriOrb
              size={`${pixelSize * 0.75}px`}
              colors={{
                bg: palette.bg,
                c1: palette.c1,
                c2: palette.c2,
                c3: palette.c3,
              }}
              animationDuration={animationDuration}
              className="drop-shadow-2xl"
            />
          </motion.div>
        </AnimatePresence>
      </motion.div>

      {/* Subtle particle effect overlay for thinking state */}
      {state === 'thinking' && (
        <motion.div
          className="absolute inset-0 rounded-full overflow-hidden pointer-events-none"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          {[...Array(6)].map((_, i) => (
            <motion.div
              key={i}
              className="absolute w-1 h-1 rounded-full"
              style={{
                background: palette.c2,
                left: '50%',
                top: '50%',
              }}
              animate={{
                x: [0, Math.cos((i * Math.PI * 2) / 6) * pixelSize * 0.4, 0],
                y: [0, Math.sin((i * Math.PI * 2) / 6) * pixelSize * 0.4, 0],
                opacity: [0, 0.8, 0],
                scale: [0.5, 1, 0.5],
              }}
              transition={{
                duration: 2,
                repeat: Infinity,
                delay: i * 0.2,
                ease: 'easeInOut',
              }}
            />
          ))}
        </motion.div>
      )}

      {/* Audio waveform ring for listening/talking */}
      {(state === 'listening' || state === 'talking') && audioAmplitude > 0.05 && (
        <motion.div
          className="absolute rounded-full border-2 pointer-events-none"
          style={{
            width: '90%',
            height: '90%',
            borderColor: `rgba(${palette.glowRgb}, ${audioAmplitude * 0.6})`,
          }}
          animate={{
            scale: [1, 1 + audioAmplitude * 0.15, 1],
            opacity: [audioAmplitude * 0.3, audioAmplitude * 0.6, audioAmplitude * 0.3],
          }}
          transition={{
            duration: 0.3,
            repeat: Infinity,
            ease: 'easeOut',
          }}
        />
      )}
    </motion.div>
  );
};

export default AshOrb;
