import React, { useMemo } from 'react';
import { motion } from 'framer-motion';

export interface VoiceWaveformProps {
  /** Current audio amplitude (0-1) */
  amplitude: number;
  /** Number of bars to display */
  barCount?: number;
  /** Width of the waveform container */
  width?: number | string;
  /** Height of the waveform container */
  height?: number;
  /** Primary color for the bars */
  color?: string;
  /** Secondary glow color */
  glowColor?: string;
  /** Whether the waveform is active */
  isActive?: boolean;
  /** Variant style */
  variant?: 'bars' | 'wave' | 'circle';
  /** Additional CSS classes */
  className?: string;
}

/**
 * Audio visualization component that reacts to amplitude
 * Matches the Orb color scheme and dark theme
 */
export const VoiceWaveform: React.FC<VoiceWaveformProps> = ({
  amplitude,
  barCount = 5,
  width = '100%',
  height = 40,
  color = 'var(--color-orb-listening, #22c55e)',
  glowColor,
  isActive = true,
  variant = 'bars',
  className = '',
}) => {
  const effectiveGlowColor = glowColor || color;

  // Generate bar heights based on amplitude with variation
  const barHeights = useMemo(() => {
    const heights: number[] = [];
    for (let i = 0; i < barCount; i++) {
      // Create a wave pattern with variation
      const centerOffset = Math.abs(i - (barCount - 1) / 2) / ((barCount - 1) / 2);
      const variation = Math.sin(Date.now() / 200 + i * 0.5) * 0.2;
      const baseHeight = isActive ? 0.3 + amplitude * 0.7 * (1 - centerOffset * 0.5) : 0.2;
      heights.push(Math.max(0.15, Math.min(1, baseHeight + variation * amplitude)));
    }
    return heights;
  }, [amplitude, barCount, isActive]);

  if (variant === 'bars') {
    return (
      <div
        className={`flex items-center justify-center gap-1 ${className}`}
        style={{ width, height }}
      >
        {barHeights.map((barHeight, index) => (
          <motion.div
            key={index}
            className="rounded-full"
            style={{
              width: Math.max(3, Math.min(6, (height as number) / 10)),
              backgroundColor: color,
              boxShadow: isActive && amplitude > 0.1
                ? `0 0 ${8 * amplitude}px ${effectiveGlowColor}`
                : 'none',
            }}
            animate={{
              height: barHeight * (height as number),
              opacity: isActive ? 0.6 + amplitude * 0.4 : 0.3,
            }}
            transition={{
              duration: 0.1,
              ease: 'easeOut',
            }}
          />
        ))}
      </div>
    );
  }

  if (variant === 'wave') {
    const points = useMemo(() => {
      const pts: string[] = [];
      const segmentWidth = 100 / (barCount - 1);

      for (let i = 0; i < barCount; i++) {
        const x = i * segmentWidth;
        const waveOffset = Math.sin(Date.now() / 300 + i * 0.8) * amplitude * 20;
        const y = 50 + waveOffset * (isActive ? 1 : 0.2);
        pts.push(`${x},${y}`);
      }
      return pts.join(' ');
    }, [barCount, amplitude, isActive]);

    return (
      <div className={`relative ${className}`} style={{ width, height }}>
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="w-full h-full"
        >
          <defs>
            <filter id="waveGlow">
              <feGaussianBlur stdDeviation={amplitude * 3} result="coloredBlur" />
              <feMerge>
                <feMergeNode in="coloredBlur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <motion.polyline
            points={points}
            fill="none"
            stroke={color}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            filter={isActive && amplitude > 0.1 ? 'url(#waveGlow)' : undefined}
            animate={{
              opacity: isActive ? 0.6 + amplitude * 0.4 : 0.3,
            }}
            transition={{ duration: 0.1 }}
          />
        </svg>
      </div>
    );
  }

  if (variant === 'circle') {
    const radius = (height as number) / 2 - 4;
    const circumference = 2 * Math.PI * radius;
    const strokeDasharray = circumference;
    const strokeDashoffset = circumference * (1 - amplitude);

    return (
      <div className={`relative ${className}`} style={{ width: height, height }}>
        <svg viewBox={`0 0 ${height} ${height}`} className="w-full h-full">
          <defs>
            <filter id="circleGlow">
              <feGaussianBlur stdDeviation={amplitude * 4} result="coloredBlur" />
              <feMerge>
                <feMergeNode in="coloredBlur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          {/* Background circle */}
          <circle
            cx={(height as number) / 2}
            cy={(height as number) / 2}
            r={radius}
            fill="none"
            stroke="var(--color-ash-gray, #2a2a2a)"
            strokeWidth="3"
          />
          {/* Animated circle */}
          <motion.circle
            cx={(height as number) / 2}
            cy={(height as number) / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={strokeDasharray}
            filter={isActive && amplitude > 0.1 ? 'url(#circleGlow)' : undefined}
            animate={{
              strokeDashoffset: isActive ? strokeDashoffset : circumference * 0.8,
              opacity: isActive ? 0.6 + amplitude * 0.4 : 0.3,
            }}
            transition={{ duration: 0.15 }}
            style={{
              transform: 'rotate(-90deg)',
              transformOrigin: '50% 50%',
            }}
          />
        </svg>
      </div>
    );
  }

  return null;
};

export default VoiceWaveform;
