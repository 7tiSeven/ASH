import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface VoiceSettings {
  ttsEnabled: boolean;
  voice: 'alloy' | 'echo' | 'fable' | 'onyx' | 'nova' | 'shimmer';
  speed: number;
  autoPlay: boolean; // Auto-play TTS when ASH responds
}

interface VoiceState {
  settings: VoiceSettings;
  isSpeaking: boolean;
  currentAudio: HTMLAudioElement | null;

  // Actions
  setTtsEnabled: (enabled: boolean) => void;
  setVoice: (voice: VoiceSettings['voice']) => void;
  setSpeed: (speed: number) => void;
  setAutoPlay: (autoPlay: boolean) => void;
  setIsSpeaking: (speaking: boolean) => void;
  setCurrentAudio: (audio: HTMLAudioElement | null) => void;
  stopSpeaking: () => void;
}

export const useVoiceStore = create<VoiceState>()(
  persist(
    (set, get) => ({
      settings: {
        ttsEnabled: true,
        voice: 'nova',
        speed: 1.0,
        autoPlay: true,
      },
      isSpeaking: false,
      currentAudio: null,

      setTtsEnabled: (enabled) =>
        set((state) => ({
          settings: { ...state.settings, ttsEnabled: enabled },
        })),

      setVoice: (voice) =>
        set((state) => ({
          settings: { ...state.settings, voice },
        })),

      setSpeed: (speed) =>
        set((state) => ({
          settings: { ...state.settings, speed },
        })),

      setAutoPlay: (autoPlay) =>
        set((state) => ({
          settings: { ...state.settings, autoPlay },
        })),

      setIsSpeaking: (speaking) => set({ isSpeaking: speaking }),

      setCurrentAudio: (audio) => set({ currentAudio: audio }),

      stopSpeaking: () => {
        const audio = get().currentAudio;
        if (audio) {
          audio.pause();
          audio.currentTime = 0;
        }
        set({ isSpeaking: false, currentAudio: null });
      },
    }),
    {
      name: 'ash-voice-settings',
      partialize: (state) => ({
        settings: state.settings,
      }),
    }
  )
);
