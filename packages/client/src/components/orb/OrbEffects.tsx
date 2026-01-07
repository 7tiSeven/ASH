import React, { useMemo } from 'react';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import { BlendFunction, KernelSize } from 'postprocessing';
import { OrbState, getStateConfig } from './useOrbState';

interface OrbEffectsProps {
  state: OrbState;
}

/**
 * Post-processing effects for the orb
 * Includes bloom/glow and vignette for a more polished look
 */
export const OrbEffects: React.FC<OrbEffectsProps> = ({ state }) => {
  // Get bloom configuration based on state
  const bloomConfig = useMemo(() => {
    const config = getStateConfig(state);

    // Map state to bloom intensity
    const intensityMap: Record<OrbState, number> = {
      idle: 0.8,
      listening: 1.2,
      thinking: 1.5,
      talking: 1.3,
      error: 1.0,
    };

    return {
      intensity: intensityMap[state] * config.glowIntensity,
      luminanceThreshold: 0.2,
      luminanceSmoothing: 0.9,
    };
  }, [state]);

  return (
    <EffectComposer multisampling={4}>
      {/* Main bloom effect for the glow */}
      <Bloom
        intensity={bloomConfig.intensity}
        luminanceThreshold={bloomConfig.luminanceThreshold}
        luminanceSmoothing={bloomConfig.luminanceSmoothing}
        kernelSize={KernelSize.LARGE}
        blendFunction={BlendFunction.ADD}
        mipmapBlur
      />

      {/* Subtle vignette for depth */}
      <Vignette
        offset={0.3}
        darkness={0.5}
        blendFunction={BlendFunction.NORMAL}
      />
    </EffectComposer>
  );
};

export default OrbEffects;
