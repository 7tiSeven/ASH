import { useCallback, useMemo } from 'react';
import { useOrbStore, type OrbState as StoreOrbState } from '@/stores/orbStore';

/**
 * Available orb states
 */
export type OrbState = StoreOrbState;

/**
 * Visual configuration for each orb state
 */
export interface OrbStateConfig {
  color: string;
  secondaryColor: string;
  pulseSpeed: number;
  noiseStrength: number;
  glowIntensity: number;
}

/**
 * State configurations with their visual properties
 */
const stateConfigs: Record<OrbState, OrbStateConfig> = {
  idle: {
    color: '#3B82F6', // Blue
    secondaryColor: '#60A5FA', // Lighter blue
    pulseSpeed: 0.5,
    noiseStrength: 0.1,
    glowIntensity: 0.8,
  },
  listening: {
    color: '#10B981', // Green
    secondaryColor: '#34D399', // Lighter green
    pulseSpeed: 1.0,
    noiseStrength: 0.3, // Audio-reactive mode will enhance this
    glowIntensity: 1.2,
  },
  thinking: {
    color: '#8B5CF6', // Purple
    secondaryColor: '#A78BFA', // Lighter purple
    pulseSpeed: 2.0,
    noiseStrength: 0.4, // Turbulent
    glowIntensity: 1.5,
  },
  talking: {
    color: '#F59E0B', // Amber
    secondaryColor: '#FBBF24', // Lighter amber
    pulseSpeed: 1.5,
    noiseStrength: 0.25, // Medium-high, audio-synced
    glowIntensity: 1.3,
  },
  error: {
    color: '#EF4444', // Red
    secondaryColor: '#F87171', // Lighter red
    pulseSpeed: 0.5,
    noiseStrength: 0.05, // Minimal noise
    glowIntensity: 1.0,
  },
};

/**
 * Get the configuration for a specific state
 */
export const getStateConfig = (state: OrbState): OrbStateConfig => {
  return stateConfigs[state];
};

/**
 * Get all available states
 */
export const getAllStates = (): OrbState[] => {
  return Object.keys(stateConfigs) as OrbState[];
};

/**
 * Hook return type
 */
export interface UseOrbStateReturn {
  /** Current orb state */
  state: OrbState;
  /** Configuration for current state */
  config: OrbStateConfig;
  /** Current audio amplitude (0-1) */
  audioAmplitude: number;
  /** Set the orb state */
  setState: (state: OrbState) => void;
  /** Set audio amplitude for reactivity */
  setAudioAmplitude: (amplitude: number) => void;
  /** Transition to idle state */
  setIdle: () => void;
  /** Transition to listening state */
  setListening: () => void;
  /** Transition to thinking state */
  setThinking: () => void;
  /** Transition to talking state */
  setTalking: () => void;
  /** Transition to error state */
  setError: () => void;
}

/**
 * Hook for managing orb state and providing state-based visual properties
 * Connected to the global orbStore for consistent state across components
 *
 * @returns State management utilities and current configuration
 *
 * @example
 * ```tsx
 * const { state, audioAmplitude, setListening, setAudioAmplitude } = useOrbState();
 *
 * // Start listening
 * setListening();
 *
 * // Update audio amplitude from mic input
 * setAudioAmplitude(0.5);
 * ```
 */
export const useOrbState = (): UseOrbStateReturn => {
  // Use global store for consistent state across all components
  const state = useOrbStore((s) => s.state);
  const audioAmplitude = useOrbStore((s) => s.audioLevel);
  const setStateGlobal = useOrbStore((s) => s.setState);
  const setAudioLevelGlobal = useOrbStore((s) => s.setAudioLevel);

  // Get current config
  const config = useMemo(() => getStateConfig(state as OrbState), [state]);

  // State setters - map to global store
  const setState = useCallback((newState: OrbState) => {
    setStateGlobal(newState);
  }, [setStateGlobal]);

  const setAudioAmplitude = useCallback((amplitude: number) => {
    setAudioLevelGlobal(Math.max(0, Math.min(1, amplitude)));
  }, [setAudioLevelGlobal]);

  // Convenience methods for each state
  const setIdle = useCallback(() => setState('idle'), [setState]);
  const setListening = useCallback(() => setState('listening'), [setState]);
  const setThinking = useCallback(() => setState('thinking'), [setState]);
  const setTalking = useCallback(() => setState('talking'), [setState]);
  const setError = useCallback(() => setState('error'), [setState]);

  return {
    state: state as OrbState,
    config,
    audioAmplitude,
    setState,
    setAudioAmplitude,
    setIdle,
    setListening,
    setThinking,
    setTalking,
    setError,
  };
};

export default useOrbState;
