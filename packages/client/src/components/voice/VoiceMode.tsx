import React, { useState, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AshOrb } from '@/components/orb';
import { VoiceControls } from './VoiceControls';
import { VoiceWaveform } from './VoiceWaveform';
import { useOrbStore } from '@/stores/orbStore';

export interface VoiceModeProps {
  /** Whether voice mode is open */
  isOpen: boolean;
  /** Callback when voice mode should close */
  onClose: () => void;
  /** Whether the microphone is currently recording */
  isRecording?: boolean;
  /** Whether the microphone is muted */
  isMuted?: boolean;
  /** Current input audio amplitude (0-1) */
  inputAmplitude?: number;
  /** Current output audio amplitude (0-1) */
  outputAmplitude?: number;
  /** Transcribed text from user speech */
  transcription?: string;
  /** Current response text from ASH */
  response?: string;
  /** Whether ASH is currently speaking */
  isSpeaking?: boolean;
  /** Whether ASH is processing/thinking */
  isProcessing?: boolean;
  /** Whether to use push-to-talk mode */
  pushToTalk?: boolean;
  /** Callback when recording starts */
  onStartRecording?: () => void;
  /** Callback when recording stops */
  onStopRecording?: () => void;
  /** Callback when mute is toggled */
  onMuteToggle?: () => void;
  /** Callback to switch to text mode */
  onSwitchToText?: () => void;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Full screen voice mode overlay
 * Displays the Orb, transcription, response, and controls
 */
export const VoiceMode: React.FC<VoiceModeProps> = ({
  isOpen,
  onClose,
  isRecording = false,
  isMuted = false,
  inputAmplitude = 0,
  outputAmplitude = 0,
  transcription = '',
  response = '',
  isSpeaking = false,
  isProcessing = false,
  pushToTalk = false,
  onStartRecording,
  onStopRecording,
  onMuteToggle,
  onSwitchToText,
  className = '',
}) => {
  const { state: orbState, setAudioLevel } = useOrbStore();
  const [showTranscription, setShowTranscription] = useState(false);

  // Update orb audio level based on current amplitude
  useEffect(() => {
    const amplitude = isSpeaking ? outputAmplitude : inputAmplitude;
    setAudioLevel(amplitude);
  }, [inputAmplitude, outputAmplitude, isSpeaking, setAudioLevel]);

  // Show transcription with a slight delay for better UX
  useEffect(() => {
    if (transcription) {
      setShowTranscription(true);
    } else {
      const timer = setTimeout(() => setShowTranscription(false), 500);
      return () => clearTimeout(timer);
    }
  }, [transcription]);

  const handleMicPress = useCallback(() => {
    onStartRecording?.();
  }, [onStartRecording]);

  const handleMicRelease = useCallback(() => {
    onStopRecording?.();
  }, [onStopRecording]);

  const handleMicClick = useCallback(() => {
    if (isRecording) {
      onStopRecording?.();
    } else {
      onStartRecording?.();
    }
  }, [isRecording, onStartRecording, onStopRecording]);

  // Get status text based on current state
  const getStatusText = () => {
    if (isProcessing) return 'Thinking...';
    if (isSpeaking) return 'Speaking';
    if (isRecording) return 'Listening...';
    return 'Ready';
  };

  // Get status color based on current state
  const getStatusColor = () => {
    if (isProcessing) return 'var(--color-orb-thinking, #f59e0b)';
    if (isSpeaking) return 'var(--color-orb-speaking, #8b5cf6)';
    if (isRecording) return 'var(--color-orb-listening, #22c55e)';
    return 'var(--color-orb-idle, #3b82f6)';
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className={`fixed inset-0 z-50 flex flex-col items-center justify-between
            bg-ash-black ${className}`}
          style={{
            backgroundColor: 'var(--color-ash-black, #0a0a0a)',
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
        >
          {/* Background gradient overlay */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: `radial-gradient(circle at center 40%, ${getStatusColor()}15 0%, transparent 50%)`,
            }}
          />

          {/* Header with status */}
          <motion.div
            className="relative z-10 w-full px-6 pt-8 flex items-center justify-between"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <div className="flex items-center gap-3">
              <motion.div
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: getStatusColor() }}
                animate={{
                  scale: isRecording || isSpeaking || isProcessing ? [1, 1.2, 1] : 1,
                }}
                transition={{
                  duration: 1,
                  repeat: isRecording || isSpeaking || isProcessing ? Infinity : 0,
                }}
              />
              <span
                className="text-sm font-medium"
                style={{ color: 'var(--color-ash-text, #e5e5e5)' }}
              >
                {getStatusText()}
              </span>
            </div>

            {/* Close button */}
            <motion.button
              className="w-10 h-10 rounded-full flex items-center justify-center"
              style={{
                backgroundColor: 'var(--color-ash-gray, #2a2a2a)',
              }}
              onClick={onClose}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              aria-label="Close voice mode"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                style={{ color: 'var(--color-ash-text, #e5e5e5)' }}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </motion.button>
          </motion.div>

          {/* Transcription display (what user said) */}
          <AnimatePresence>
            {showTranscription && transcription && (
              <motion.div
                className="relative z-10 w-full max-w-2xl px-6 text-center"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                <p
                  className="text-lg font-light italic"
                  style={{ color: 'var(--color-ash-muted, #666666)' }}
                >
                  "{transcription}"
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Center section with Orb */}
          <motion.div
            className="relative z-10 flex-1 flex flex-col items-center justify-center gap-8"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2, duration: 0.4 }}
          >
            {/* Orb container */}
            <div className="relative">
              <AshOrb
                state={orbState}
                audioAmplitude={isSpeaking ? outputAmplitude : inputAmplitude}
                size="large"
                customSize={320}
                interactive={false}
              />

              {/* Audio waveform around orb */}
              {(isRecording || isSpeaking) && (
                <motion.div
                  className="absolute -bottom-12 left-1/2 transform -translate-x-1/2"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  <VoiceWaveform
                    amplitude={isSpeaking ? outputAmplitude : inputAmplitude}
                    barCount={9}
                    height={32}
                    width={200}
                    color={getStatusColor()}
                    isActive={isRecording || isSpeaking}
                  />
                </motion.div>
              )}
            </div>
          </motion.div>

          {/* Response display (what ASH is saying) */}
          <AnimatePresence>
            {response && (
              <motion.div
                className="relative z-10 w-full max-w-2xl px-6 mb-4"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                transition={{ duration: 0.2 }}
              >
                <div
                  className="glass rounded-2xl p-4 max-h-40 overflow-y-auto"
                  style={{
                    background: 'rgba(17, 17, 17, 0.8)',
                    backdropFilter: 'blur(12px)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                  }}
                >
                  <p
                    className="text-base leading-relaxed"
                    style={{ color: 'var(--color-ash-text, #e5e5e5)' }}
                  >
                    {response}
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Controls at bottom */}
          <motion.div
            className="relative z-10 w-full px-6 pb-12"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <VoiceControls
              isRecording={isRecording}
              isMuted={isMuted}
              amplitude={inputAmplitude}
              pushToTalk={pushToTalk}
              isSessionActive={true}
              onMicPress={handleMicPress}
              onMicRelease={handleMicRelease}
              onMicClick={handleMicClick}
              onMuteToggle={onMuteToggle}
              onEndSession={onClose}
              onSwitchToText={onSwitchToText}
              size="lg"
            />

            {/* Push-to-talk hint */}
            {pushToTalk && !isRecording && (
              <motion.p
                className="text-center mt-6 text-sm"
                style={{ color: 'var(--color-ash-muted, #666666)' }}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.5 }}
              >
                Hold the microphone button to speak
              </motion.p>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default VoiceMode;
