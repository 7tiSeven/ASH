import { useState, useRef, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useChatStore } from '@/stores/chatStore';
import { useOrbStore } from '@/stores/orbStore';
import { useChat } from '@/hooks/useChat';
import { useAudioRecorder } from '@/hooks/useAudioRecorder';
import { voiceApi } from '@/services/api';

interface ChatInputProps {
  orbState: 'idle' | 'listening' | 'thinking' | 'talking' | 'error';
}

export function ChatInput({ orbState }: ChatInputProps) {
  const [value, setValue] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { sendMessage } = useChat();
  const { isStreaming } = useChatStore();
  const { setState: setOrbState, setAudioLevel } = useOrbStore();

  // Audio recording
  const {
    isRecording,
    amplitude,
    startRecording,
    stopRecording,
    error: recordingError,
  } = useAudioRecorder({
    onStart: () => {
      setOrbState('listening');
    },
  });

  // Send audio amplitude to orb store for visual reactivity
  useEffect(() => {
    if (isRecording) {
      setAudioLevel(amplitude);
    } else {
      setAudioLevel(0);
    }
  }, [isRecording, amplitude, setAudioLevel]);

  // Auto-resize textarea
  const adjustHeight = useCallback(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = `${Math.min(textarea.scrollHeight, 200)}px`;
    }
  }, []);

  useEffect(() => {
    adjustHeight();
  }, [value, adjustHeight]);

  const handleSubmit = useCallback(async () => {
    const trimmed = value.trim();
    if (!trimmed || isStreaming) return;

    setValue('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    await sendMessage(trimmed);
  }, [value, isStreaming, sendMessage]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleVoiceRecord = useCallback(async () => {
    if (isRecording) {
      // Stop recording and transcribe
      const audioBlob = await stopRecording();

      if (audioBlob && audioBlob.size > 0) {
        setIsTranscribing(true);
        setOrbState('thinking');

        try {
          // Let Whisper auto-detect language
          const result = await voiceApi.transcribe(audioBlob);

          if (result.text && result.text.trim()) {
            // Set the transcribed text and auto-send
            setValue(result.text);
            setOrbState('idle');

            // Auto-send after a brief delay to show the text
            setTimeout(async () => {
              await sendMessage(result.text);
              setValue('');
            }, 300);
          } else {
            setOrbState('idle');
          }
        } catch (error) {
          console.error('Transcription error:', error);
          setOrbState('error');
          setTimeout(() => setOrbState('idle'), 2000);
        } finally {
          setIsTranscribing(false);
        }
      } else {
        setOrbState('idle');
      }
    } else {
      // Start recording
      try {
        await startRecording();
      } catch (error) {
        console.error('Recording error:', error);
        setOrbState('error');
        setTimeout(() => setOrbState('idle'), 2000);
      }
    }
  }, [isRecording, stopRecording, startRecording, setOrbState, sendMessage]);

  const accentColors = {
    idle: { primary: '#3B82F6', secondary: 'rgba(59, 130, 246, 0.2)' },
    listening: { primary: '#10B981', secondary: 'rgba(16, 185, 129, 0.2)' },
    thinking: { primary: '#8B5CF6', secondary: 'rgba(139, 92, 246, 0.2)' },
    talking: { primary: '#F59E0B', secondary: 'rgba(245, 158, 11, 0.2)' },
    error: { primary: '#EF4444', secondary: 'rgba(239, 68, 68, 0.2)' },
  };

  const accent = accentColors[orbState];
  const isDisabled = isStreaming || isTranscribing;

  return (
    <div className="relative">
      {/* Focus glow overlay */}
      <AnimatePresence>
        {(isFocused || isRecording) && (
          <motion.div
            className="absolute -inset-px rounded-2xl pointer-events-none"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{
              background: isRecording
                ? `linear-gradient(135deg, rgba(16, 185, 129, 0.3), transparent, rgba(16, 185, 129, 0.3))`
                : `linear-gradient(135deg, ${accent.secondary}, transparent, ${accent.secondary})`,
            }}
          />
        )}
      </AnimatePresence>

      <div className="relative flex items-end gap-2 p-3">
        {/* Attachment button */}
        <motion.button
          className="flex-shrink-0 p-2.5 rounded-xl transition-all"
          whileHover={{ scale: 1.05, backgroundColor: 'rgba(255, 255, 255, 0.05)' }}
          whileTap={{ scale: 0.95 }}
          style={{ color: 'rgba(255, 255, 255, 0.4)' }}
          aria-label="Attach file"
          disabled={isDisabled}
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
            />
          </svg>
        </motion.button>

        {/* Text input area */}
        <div className="flex-1 relative">
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            placeholder={isRecording ? "Listening..." : isTranscribing ? "Transcribing..." : "Message ASH..."}
            disabled={isDisabled}
            rows={1}
            className="w-full px-4 py-3 bg-transparent text-white/90 placeholder-white/30 resize-none focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
            style={{
              fontFamily: 'Sora, sans-serif',
              fontSize: '0.9375rem',
              lineHeight: '1.5',
              maxHeight: '200px',
            }}
          />
        </div>

        {/* Voice record button */}
        <motion.button
          className="flex-shrink-0 p-2.5 rounded-xl transition-all relative"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={handleVoiceRecord}
          disabled={isStreaming || isTranscribing}
          style={{
            backgroundColor: isRecording ? 'rgba(16, 185, 129, 0.2)' : isTranscribing ? 'rgba(139, 92, 246, 0.2)' : 'transparent',
            color: isRecording ? '#10B981' : isTranscribing ? '#8B5CF6' : 'rgba(255, 255, 255, 0.4)',
          }}
          aria-label={isRecording ? 'Stop recording' : 'Start voice recording'}
        >
          {/* Amplitude ring when recording */}
          {isRecording && (
            <motion.div
              className="absolute inset-0 rounded-xl border-2 border-[#10B981]"
              animate={{
                scale: [1, 1 + amplitude * 0.3, 1],
                opacity: [0.5, 0.2, 0.5],
              }}
              transition={{ duration: 0.2, repeat: Infinity }}
            />
          )}

          <motion.div
            animate={isRecording ? { scale: [1, 1.1, 1] } : isTranscribing ? { rotate: 360 } : {}}
            transition={isTranscribing ? { duration: 1, repeat: Infinity, ease: 'linear' } : { duration: 0.5, repeat: Infinity }}
          >
            {isTranscribing ? (
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            ) : (
              <svg className="w-5 h-5" fill={isRecording ? 'currentColor' : 'none'} viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"
                />
              </svg>
            )}
          </motion.div>
        </motion.button>

        {/* Send button */}
        <motion.button
          className="flex-shrink-0 p-2.5 rounded-xl transition-all"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={handleSubmit}
          disabled={!value.trim() || isDisabled}
          style={{
            backgroundColor: value.trim() && !isDisabled ? accent.secondary : 'transparent',
            color: value.trim() && !isDisabled ? accent.primary : 'rgba(255, 255, 255, 0.2)',
            cursor: value.trim() && !isDisabled ? 'pointer' : 'not-allowed',
          }}
          aria-label="Send message"
        >
          {isStreaming ? (
            <motion.div
              className="w-5 h-5 border-2 rounded-full"
              style={{ borderColor: `${accent.primary} transparent transparent transparent` }}
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
            />
          ) : (
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
              />
            </svg>
          )}
        </motion.button>
      </div>

      {/* Status indicator */}
      <AnimatePresence>
        {(value.length > 200 || isStreaming || isRecording || isTranscribing || recordingError) && (
          <motion.div
            className="absolute -bottom-6 right-4 text-[10px] tracking-wider"
            style={{ fontFamily: 'JetBrains Mono, monospace' }}
            initial={{ opacity: 0, y: -5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -5 }}
          >
            {recordingError ? (
              <span className="text-red-400">{recordingError}</span>
            ) : isRecording ? (
              <span className="text-emerald-400">Recording... (click mic to stop)</span>
            ) : isTranscribing ? (
              <span className="text-violet-400">Transcribing audio...</span>
            ) : isStreaming ? (
              <span style={{ color: accent.primary }}>ASH is responding...</span>
            ) : (
              <span className="text-white/30">{value.length} characters</span>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
