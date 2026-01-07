/**
 * Voice Mode Components for ASH
 *
 * A complete voice interaction system including:
 * - Full screen voice overlay with Orb visualization
 * - Audio recording and playback with amplitude analysis
 * - Real-time waveform visualization
 * - Voice controls (mic, mute, end session, switch to text)
 *
 * @example
 * ```tsx
 * import { VoiceMode, VoiceControls, VoiceWaveform } from '@/components/voice';
 * import { useAudioRecorder, useAudioPlayer } from '@/hooks';
 *
 * function App() {
 *   const [isVoiceOpen, setIsVoiceOpen] = useState(false);
 *   const recorder = useAudioRecorder();
 *   const player = useAudioPlayer();
 *
 *   return (
 *     <>
 *       <button onClick={() => setIsVoiceOpen(true)}>Open Voice Mode</button>
 *       <VoiceMode
 *         isOpen={isVoiceOpen}
 *         onClose={() => setIsVoiceOpen(false)}
 *         isRecording={recorder.isRecording}
 *         inputAmplitude={recorder.amplitude}
 *         outputAmplitude={player.amplitude}
 *         onStartRecording={recorder.startRecording}
 *         onStopRecording={recorder.stopRecording}
 *       />
 *     </>
 *   );
 * }
 * ```
 */

// Main voice mode overlay
export { VoiceMode, default } from './VoiceMode';
export type { VoiceModeProps } from './VoiceMode';

// Voice control buttons
export { VoiceControls } from './VoiceControls';
export type { VoiceControlsProps } from './VoiceControls';

// Audio waveform visualization
export { VoiceWaveform } from './VoiceWaveform';
export type { VoiceWaveformProps } from './VoiceWaveform';
