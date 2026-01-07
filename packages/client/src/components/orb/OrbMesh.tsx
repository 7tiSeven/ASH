import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { Sphere } from '@react-three/drei';
import * as THREE from 'three';
import {
  vertexShader,
  fragmentShader,
  createOrbUniforms,
  hexToColor,
  OrbUniforms,
} from './OrbShaders';
import { OrbState, getStateConfig } from './useOrbState';

interface OrbMeshProps {
  state: OrbState;
  audioAmplitude: number;
}

/**
 * The animated orb mesh with custom shader material
 * Features noise-based displacement, color transitions, and audio reactivity
 */
export const OrbMesh: React.FC<OrbMeshProps> = ({ state, audioAmplitude }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const materialRef = useRef<THREE.ShaderMaterial>(null);

  // Create shader uniforms
  const uniforms = useMemo<OrbUniforms>(() => createOrbUniforms(), []);

  // Get configuration for current state
  const stateConfig = useMemo(() => getStateConfig(state), [state]);

  // Target values for smooth transitions
  const targetValues = useRef({
    color: hexToColor(stateConfig.color),
    secondaryColor: hexToColor(stateConfig.secondaryColor),
    noiseStrength: stateConfig.noiseStrength,
    pulseSpeed: stateConfig.pulseSpeed,
    glowIntensity: stateConfig.glowIntensity,
  });

  // Update target values when state changes
  useMemo(() => {
    targetValues.current = {
      color: hexToColor(stateConfig.color),
      secondaryColor: hexToColor(stateConfig.secondaryColor),
      noiseStrength: stateConfig.noiseStrength,
      pulseSpeed: stateConfig.pulseSpeed,
      glowIntensity: stateConfig.glowIntensity,
    };
  }, [stateConfig]);

  // Animation loop
  useFrame((frameState, delta) => {
    if (!materialRef.current) return;

    const mat = materialRef.current;

    // Update time with wrapping to prevent float precision issues
    // Wrap at 1000 seconds (about 16 minutes) which is plenty for smooth animation cycles
    mat.uniforms.uTime.value = (mat.uniforms.uTime.value + delta) % 1000;

    // Smooth lerp factor (clamped to prevent overshooting)
    const lerpSpeed = Math.min(3 * delta, 1);

    // Lerp colors using THREE.Color.lerp
    mat.uniforms.uColor.value.lerp(targetValues.current.color, lerpSpeed);
    mat.uniforms.uSecondaryColor.value.lerp(targetValues.current.secondaryColor, lerpSpeed);

    // Simple lerp function for numbers
    const lerp = (start: number, end: number, factor: number) =>
      start + (end - start) * factor;

    // Lerp other properties
    mat.uniforms.uNoiseStrength.value = lerp(
      mat.uniforms.uNoiseStrength.value,
      targetValues.current.noiseStrength,
      lerpSpeed
    );

    mat.uniforms.uPulseSpeed.value = lerp(
      mat.uniforms.uPulseSpeed.value,
      targetValues.current.pulseSpeed,
      lerpSpeed
    );

    mat.uniforms.uGlowIntensity.value = lerp(
      mat.uniforms.uGlowIntensity.value,
      targetValues.current.glowIntensity,
      lerpSpeed
    );

    // Update audio amplitude with smoothing
    const targetAmplitude = state === 'listening' || state === 'talking'
      ? audioAmplitude
      : 0;
    mat.uniforms.uAudioAmplitude.value = lerp(
      mat.uniforms.uAudioAmplitude.value,
      targetAmplitude,
      lerpSpeed * 2 // Faster response for audio
    );

    // Gentle rotation
    if (meshRef.current) {
      meshRef.current.rotation.y += delta * 0.1;
      meshRef.current.rotation.x = Math.sin(frameState.clock.elapsedTime * 0.3) * 0.1;
    }
  });

  return (
    <Sphere ref={meshRef} args={[1, 128, 128]}>
      <shaderMaterial
        ref={materialRef}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        transparent
        side={THREE.FrontSide}
      />
    </Sphere>
  );
};

export default OrbMesh;
