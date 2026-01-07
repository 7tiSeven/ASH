/**
 * ASH Orb Component
 *
 * A beautiful, ethereal orb that responds to different states:
 * - idle: Deep ocean blues - calm, serene, trustworthy
 * - listening: Emerald jade greens - attentive, receptive, alive
 * - thinking: Violet mystical - contemplative, processing, magical
 * - talking: Warm amber gold - expressive, warm, communicative
 * - error: Deep crimson - alert, cautious, refined
 *
 * @example
 * ```tsx
 * import { AshOrb, useOrbState } from '@/components/orb';
 *
 * function App() {
 *   const { state, audioAmplitude, setListening, setAudioAmplitude } = useOrbState();
 *
 *   return (
 *     <AshOrb
 *       state={state}
 *       audioAmplitude={audioAmplitude}
 *       size="large"
 *     />
 *   );
 * }
 * ```
 */

// Main component - the polished SmoothUI-based orb (recommended)
export { AshOrb, default } from './AshOrb';
export type { AshOrbProps, OrbSize } from './AshOrb';

// Legacy Three.js orb (kept for reference, has flashing issues)
export { Orb as LegacyOrb } from './Orb';
export { OrbCanvas } from './OrbCanvas';
export { OrbMesh } from './OrbMesh';
export { OrbEffects } from './OrbEffects';

// Shaders (for legacy orb customization)
export {
  vertexShader,
  fragmentShader,
  createOrbUniforms,
  hexToRgb,
  hexToColor,
} from './OrbShaders';
export type { OrbUniforms } from './OrbShaders';

// State management
export {
  useOrbState,
  getStateConfig,
  getAllStates,
} from './useOrbState';
export type {
  OrbState,
  OrbStateConfig,
  UseOrbStateReturn,
} from './useOrbState';
