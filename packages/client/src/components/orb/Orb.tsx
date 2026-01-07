import React, { Suspense } from 'react';
import { OrbCanvas } from './OrbCanvas';
import { OrbState } from './useOrbState';

interface OrbProps {
  state?: OrbState;
  audioAmplitude?: number;
  size?: number | string;
  className?: string;
}

/**
 * Main Orb container component
 * Wraps the Three.js canvas with proper sizing and fallback
 */
export const Orb: React.FC<OrbProps> = ({
  state = 'idle',
  audioAmplitude = 0,
  size = 300,
  className = '',
}) => {
  const containerStyle: React.CSSProperties = {
    width: typeof size === 'number' ? `${size}px` : size,
    height: typeof size === 'number' ? `${size}px` : size,
    position: 'relative',
    overflow: 'hidden',
    borderRadius: '50%',
  };

  return (
    <div style={containerStyle} className={className}>
      <Suspense
        fallback={
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'radial-gradient(circle, #1a1a2e 0%, #0a0a15 100%)',
              borderRadius: '50%',
            }}
          >
            <div
              style={{
                width: '60%',
                height: '60%',
                borderRadius: '50%',
                background: 'radial-gradient(circle, #3B82F6 0%, transparent 70%)',
                animation: 'pulse 2s ease-in-out infinite',
              }}
            />
          </div>
        }
      >
        <OrbCanvas state={state} audioAmplitude={audioAmplitude} />
      </Suspense>
    </div>
  );
};

export default Orb;
