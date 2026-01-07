import React from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbMesh } from './OrbMesh';
import { OrbEffects } from './OrbEffects';
import { OrbState } from './useOrbState';

interface OrbCanvasProps {
  state: OrbState;
  audioAmplitude: number;
}

/**
 * React Three Fiber canvas with camera, lighting, and the orb mesh
 */
export const OrbCanvas: React.FC<OrbCanvasProps> = ({ state, audioAmplitude }) => {
  return (
    <Canvas
      camera={{
        position: [0, 0, 4],
        fov: 45,
        near: 0.1,
        far: 100,
      }}
      dpr={[1, 2]}
      gl={{
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      }}
      style={{
        width: '100%',
        height: '100%',
        background: 'transparent',
      }}
    >
      {/* Ambient light for base illumination */}
      <ambientLight intensity={0.2} />

      {/* Main directional light */}
      <directionalLight
        position={[5, 5, 5]}
        intensity={0.8}
        color="#ffffff"
      />

      {/* Accent lights for depth */}
      <pointLight
        position={[-3, 2, -3]}
        intensity={0.4}
        color="#8B5CF6"
      />
      <pointLight
        position={[3, -2, 2]}
        intensity={0.3}
        color="#3B82F6"
      />

      {/* The animated orb mesh */}
      <OrbMesh state={state} audioAmplitude={audioAmplitude} />

      {/* Post-processing effects */}
      <OrbEffects state={state} />
    </Canvas>
  );
};

export default OrbCanvas;
