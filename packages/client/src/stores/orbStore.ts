import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';

export type OrbState = 'idle' | 'listening' | 'thinking' | 'talking' | 'error' | 'success';

export interface OrbColors {
  idle: string;
  listening: string;
  thinking: string;
  talking: string;
  error: string;
  success: string;
}

interface OrbStoreState {
  // Current state
  state: OrbState;
  previousState: OrbState;

  // Visual properties
  intensity: number;       // 0-1, affects glow strength
  pulseSpeed: number;      // Animation speed multiplier
  scale: number;           // Size multiplier

  // Audio reactive
  audioLevel: number;      // 0-1, from microphone input
  isAudioReactive: boolean;

  // Transition
  isTransitioning: boolean;
  transitionProgress: number;

  // Colors (can be customized)
  colors: OrbColors;

  // Actions
  setState: (state: OrbState) => void;
  setIntensity: (intensity: number) => void;
  setPulseSpeed: (speed: number) => void;
  setScale: (scale: number) => void;
  setAudioLevel: (level: number) => void;
  setAudioReactive: (enabled: boolean) => void;
  setColors: (colors: Partial<OrbColors>) => void;

  // Computed
  getCurrentColor: () => string;
}

const DEFAULT_COLORS: OrbColors = {
  idle: '#3b82f6',      // Blue
  listening: '#22c55e', // Green
  thinking: '#f59e0b',  // Amber
  talking: '#8b5cf6',   // Purple
  error: '#ef4444',     // Red
  success: '#10b981',   // Emerald
};

export const useOrbStore = create<OrbStoreState>()(
  subscribeWithSelector((set, get) => ({
    // Initial state
    state: 'idle',
    previousState: 'idle',
    intensity: 0.5,
    pulseSpeed: 1,
    scale: 1,
    audioLevel: 0,
    isAudioReactive: false,
    isTransitioning: false,
    transitionProgress: 0,
    colors: DEFAULT_COLORS,

    // Actions
    setState: (newState) => {
      const currentState = get().state;
      if (currentState !== newState) {
        set({
          previousState: currentState,
          state: newState,
          isTransitioning: true,
          transitionProgress: 0,
        });

        // Auto-adjust properties based on state
        const stateProperties: Record<OrbState, { intensity: number; pulseSpeed: number }> = {
          idle: { intensity: 0.4, pulseSpeed: 0.8 },
          listening: { intensity: 0.7, pulseSpeed: 1.2 },
          thinking: { intensity: 0.9, pulseSpeed: 2.0 },
          talking: { intensity: 0.8, pulseSpeed: 1.5 },
          error: { intensity: 1.0, pulseSpeed: 3.0 },
          success: { intensity: 0.6, pulseSpeed: 1.0 },
        };

        const props = stateProperties[newState];
        set({
          intensity: props.intensity,
          pulseSpeed: props.pulseSpeed,
        });

        // Simulate transition completion
        setTimeout(() => {
          set({ isTransitioning: false, transitionProgress: 1 });
        }, 500);
      }
    },

    setIntensity: (intensity) => set({ intensity: Math.max(0, Math.min(1, intensity)) }),
    setPulseSpeed: (pulseSpeed) => set({ pulseSpeed: Math.max(0.1, Math.min(5, pulseSpeed)) }),
    setScale: (scale) => set({ scale: Math.max(0.5, Math.min(2, scale)) }),
    setAudioLevel: (audioLevel) => set({ audioLevel: Math.max(0, Math.min(1, audioLevel)) }),
    setAudioReactive: (isAudioReactive) => set({ isAudioReactive }),

    setColors: (newColors) => {
      set((state) => ({
        colors: { ...state.colors, ...newColors },
      }));
    },

    getCurrentColor: () => {
      const { state, colors } = get();
      return colors[state];
    },
  }))
);

// Subscribe to state changes for logging/analytics
useOrbStore.subscribe(
  (state) => state.state,
  (newState, previousState) => {
    console.log(`Orb state changed: ${previousState} -> ${newState}`);
  }
);
