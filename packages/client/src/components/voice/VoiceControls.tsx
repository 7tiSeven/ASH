import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { VoiceWaveform } from './VoiceWaveform';

export interface VoiceControlsProps {
  /** Whether voice recording is active */
  isRecording: boolean;
  /** Whether the microphone is muted */
  isMuted: boolean;
  /** Current audio amplitude (0-1) */
  amplitude: number;
  /** Whether to use push-to-talk mode */
  pushToTalk?: boolean;
  /** Whether the voice session is active */
  isSessionActive?: boolean;
  /** Callback when microphone button is pressed */
  onMicPress?: () => void;
  /** Callback when microphone button is released (for push-to-talk) */
  onMicRelease?: () => void;
  /** Callback when microphone button is clicked (for toggle mode) */
  onMicClick?: () => void;
  /** Callback when mute button is clicked */
  onMuteToggle?: () => void;
  /** Callback when end session button is clicked */
  onEndSession?: () => void;
  /** Callback when switching to text mode */
  onSwitchToText?: () => void;
  /** Whether the controls are disabled */
  disabled?: boolean;
  /** Size variant */
  size?: 'sm' | 'md' | 'lg';
  /** Additional CSS classes */
  className?: string;
}

const sizeConfig = {
  sm: {
    button: 'w-10 h-10',
    icon: 'w-5 h-5',
    micButton: 'w-14 h-14',
    micIcon: 'w-7 h-7',
  },
  md: {
    button: 'w-12 h-12',
    icon: 'w-6 h-6',
    micButton: 'w-16 h-16',
    micIcon: 'w-8 h-8',
  },
  lg: {
    button: 'w-14 h-14',
    icon: 'w-7 h-7',
    micButton: 'w-20 h-20',
    micIcon: 'w-10 h-10',
  },
};

/**
 * Voice control buttons for voice mode interface
 * Includes microphone, mute, end session, and switch to text mode
 */
export const VoiceControls: React.FC<VoiceControlsProps> = ({
  isRecording,
  isMuted,
  amplitude,
  pushToTalk = false,
  isSessionActive = true,
  onMicPress,
  onMicRelease,
  onMicClick,
  onMuteToggle,
  onEndSession,
  onSwitchToText,
  disabled = false,
  size = 'md',
  className = '',
}) => {
  const config = sizeConfig[size];

  const handleMicInteraction = (event: React.MouseEvent | React.TouchEvent) => {
    if (disabled) return;

    if (pushToTalk) {
      if (event.type === 'mousedown' || event.type === 'touchstart') {
        onMicPress?.();
      } else if (event.type === 'mouseup' || event.type === 'touchend') {
        onMicRelease?.();
      }
    } else {
      if (event.type === 'click') {
        onMicClick?.();
      }
    }
  };

  return (
    <div className={`flex items-center justify-center gap-4 ${className}`}>
      {/* Switch to Text Button */}
      <motion.button
        className={`${config.button} rounded-full flex items-center justify-center
          bg-ash-gray hover:bg-ash-light transition-colors
          disabled:opacity-50 disabled:cursor-not-allowed`}
        style={{
          backgroundColor: 'var(--color-ash-gray, #2a2a2a)',
        }}
        onClick={onSwitchToText}
        disabled={disabled}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        aria-label="Switch to text mode"
      >
        <svg
          className={config.icon}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
          />
        </svg>
      </motion.button>

      {/* Mute Button */}
      <motion.button
        className={`${config.button} rounded-full flex items-center justify-center
          transition-colors disabled:opacity-50 disabled:cursor-not-allowed`}
        style={{
          backgroundColor: isMuted
            ? 'var(--color-orb-error, #ef4444)'
            : 'var(--color-ash-gray, #2a2a2a)',
        }}
        onClick={onMuteToggle}
        disabled={disabled}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        aria-label={isMuted ? 'Unmute' : 'Mute'}
      >
        <AnimatePresence mode="wait">
          {isMuted ? (
            <motion.svg
              key="muted"
              className={config.icon}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2"
              />
            </motion.svg>
          ) : (
            <motion.svg
              key="unmuted"
              className={config.icon}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"
              />
            </motion.svg>
          )}
        </AnimatePresence>
      </motion.button>

      {/* Main Microphone Button */}
      <div className="relative">
        <motion.button
          className={`${config.micButton} rounded-full flex items-center justify-center
            relative overflow-hidden disabled:opacity-50 disabled:cursor-not-allowed`}
          style={{
            backgroundColor: isRecording
              ? 'var(--color-orb-listening, #22c55e)'
              : 'var(--color-accent-primary, #3b82f6)',
            boxShadow: isRecording
              ? `0 0 ${20 + amplitude * 40}px var(--color-orb-listening, #22c55e)`
              : '0 0 20px rgba(59, 130, 246, 0.5)',
          }}
          onMouseDown={pushToTalk ? handleMicInteraction : undefined}
          onMouseUp={pushToTalk ? handleMicInteraction : undefined}
          onMouseLeave={pushToTalk && isRecording ? onMicRelease : undefined}
          onTouchStart={pushToTalk ? handleMicInteraction : undefined}
          onTouchEnd={pushToTalk ? handleMicInteraction : undefined}
          onClick={!pushToTalk ? handleMicInteraction : undefined}
          disabled={disabled || !isSessionActive}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          aria-label={isRecording ? 'Stop recording' : 'Start recording'}
        >
          {/* Amplitude ring */}
          <AnimatePresence>
            {isRecording && (
              <motion.div
                className="absolute inset-0 rounded-full border-4"
                style={{
                  borderColor: 'rgba(255, 255, 255, 0.3)',
                }}
                initial={{ scale: 1, opacity: 0 }}
                animate={{
                  scale: 1 + amplitude * 0.3,
                  opacity: amplitude * 0.5,
                }}
                exit={{ scale: 1, opacity: 0 }}
                transition={{ duration: 0.1 }}
              />
            )}
          </AnimatePresence>

          {/* Microphone icon */}
          <svg
            className={`${config.micIcon} text-white relative z-10`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"
            />
          </svg>
        </motion.button>

        {/* Waveform indicator below mic button */}
        {isRecording && (
          <motion.div
            className="absolute -bottom-6 left-1/2 transform -translate-x-1/2"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <VoiceWaveform
              amplitude={amplitude}
              barCount={5}
              height={16}
              width={60}
              color="var(--color-orb-listening, #22c55e)"
              isActive={isRecording}
            />
          </motion.div>
        )}
      </div>

      {/* End Session Button */}
      <motion.button
        className={`${config.button} rounded-full flex items-center justify-center
          transition-colors disabled:opacity-50 disabled:cursor-not-allowed`}
        style={{
          backgroundColor: 'var(--color-orb-error, #ef4444)',
        }}
        onClick={onEndSession}
        disabled={disabled}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        aria-label="End voice session"
      >
        <svg
          className={config.icon}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M16 8l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2M5 3a2 2 0 00-2 2v1c0 8.284 6.716 15 15 15h1a2 2 0 002-2v-3.28a1 1 0 00-.684-.948l-4.493-1.498a1 1 0 00-1.21.502l-1.13 2.257a11.042 11.042 0 01-5.516-5.517l2.257-1.128a1 1 0 00.502-1.21L9.228 3.683A1 1 0 008.279 3H5z"
          />
        </svg>
      </motion.button>

      {/* Empty spacer for symmetry */}
      <div className={config.button} />
    </div>
  );
};

export default VoiceControls;
