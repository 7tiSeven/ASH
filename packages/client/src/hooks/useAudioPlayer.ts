import { useState, useCallback, useRef, useEffect } from 'react';

export interface UseAudioPlayerOptions {
  /** Callback when playback starts */
  onPlay?: () => void;
  /** Callback when playback pauses */
  onPause?: () => void;
  /** Callback when playback ends */
  onEnded?: () => void;
  /** Callback for playback errors */
  onError?: (error: string) => void;
  /** Volume level (0-1, default: 1) */
  volume?: number;
}

export interface UseAudioPlayerReturn {
  /** Whether audio is currently playing */
  isPlaying: boolean;
  /** Whether audio is currently paused */
  isPaused: boolean;
  /** Whether audio is loading */
  isLoading: boolean;
  /** Current playback amplitude (0-1) for visualization */
  amplitude: number;
  /** Current playback time in seconds */
  currentTime: number;
  /** Total duration in seconds */
  duration: number;
  /** Any error that occurred */
  error: string | null;
  /** Play audio from URL */
  playFromUrl: (url: string) => Promise<void>;
  /** Play audio from Blob */
  playFromBlob: (blob: Blob) => Promise<void>;
  /** Pause playback */
  pause: () => void;
  /** Resume playback */
  resume: () => void;
  /** Stop playback and reset */
  stop: () => void;
  /** Seek to a specific time */
  seek: (time: number) => void;
  /** Set volume (0-1) */
  setVolume: (volume: number) => void;
}

/**
 * Hook for playing audio with amplitude analysis
 * Uses Web Audio API for real-time visualization
 */
export function useAudioPlayer(
  options: UseAudioPlayerOptions = {}
): UseAudioPlayerReturn {
  const { onPlay, onPause, onEnded, onError, volume: initialVolume = 1 } = options;

  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [amplitude, setAmplitude] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [volume, setVolumeState] = useState(initialVolume);

  const audioContextRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const pauseTimeRef = useRef<number>(0);
  const audioBufferRef = useRef<AudioBuffer | null>(null);
  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  const mediaSourceRef = useRef<MediaElementAudioSourceNode | null>(null);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (audioSourceRef.current) {
        try {
          audioSourceRef.current.stop();
        } catch {
          // Ignore if already stopped
        }
      }
      if (audioElementRef.current) {
        audioElementRef.current.pause();
        audioElementRef.current.src = '';
      }
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close();
      }
    };
  }, []);

  // Analyze audio amplitude during playback
  const analyzeAmplitude = useCallback(() => {
    if (!analyserRef.current || !isPlaying) {
      setAmplitude(0);
      return;
    }

    const analyser = analyserRef.current;
    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(dataArray);

    // Calculate RMS amplitude
    let sum = 0;
    for (let i = 0; i < dataArray.length; i++) {
      sum += dataArray[i] * dataArray[i];
    }
    const rms = Math.sqrt(sum / dataArray.length);
    const normalizedAmplitude = Math.min(1, rms / 128);

    setAmplitude(normalizedAmplitude);

    // Update current time
    if (audioContextRef.current && startTimeRef.current > 0) {
      const elapsed = audioContextRef.current.currentTime - startTimeRef.current + pauseTimeRef.current;
      setCurrentTime(Math.min(elapsed, duration));
    }

    animationFrameRef.current = requestAnimationFrame(analyzeAmplitude);
  }, [isPlaying, duration]);

  // Initialize audio context and analyser
  const initAudioContext = useCallback(() => {
    if (!audioContextRef.current || audioContextRef.current.state === 'closed') {
      audioContextRef.current = new AudioContext();
    }

    if (!analyserRef.current) {
      analyserRef.current = audioContextRef.current.createAnalyser();
      analyserRef.current.fftSize = 256;
      analyserRef.current.smoothingTimeConstant = 0.8;
    }

    if (!gainNodeRef.current) {
      gainNodeRef.current = audioContextRef.current.createGain();
      gainNodeRef.current.gain.value = volume;
      gainNodeRef.current.connect(audioContextRef.current.destination);
    }

    analyserRef.current.connect(gainNodeRef.current);
  }, [volume]);

  // Play audio from URL using HTMLAudioElement (better for streaming)
  const playFromUrl = useCallback(
    async (url: string): Promise<void> => {
      try {
        setError(null);
        setIsLoading(true);

        // Stop any existing playback
        if (audioSourceRef.current) {
          try {
            audioSourceRef.current.stop();
          } catch {
            // Ignore
          }
        }
        if (audioElementRef.current) {
          audioElementRef.current.pause();
        }

        initAudioContext();

        // Create audio element for URL playback
        const audio = new Audio();
        audio.crossOrigin = 'anonymous';
        audio.src = url;
        audioElementRef.current = audio;

        await new Promise<void>((resolve, reject) => {
          audio.oncanplaythrough = () => resolve();
          audio.onerror = () => reject(new Error('Failed to load audio'));
          audio.load();
        });

        // Create media source and connect to analyser
        if (!mediaSourceRef.current && audioContextRef.current) {
          mediaSourceRef.current = audioContextRef.current.createMediaElementSource(audio);
        }

        if (mediaSourceRef.current && analyserRef.current) {
          mediaSourceRef.current.connect(analyserRef.current);
        }

        setDuration(audio.duration);
        setCurrentTime(0);
        pauseTimeRef.current = 0;

        // Set up event listeners
        audio.onplay = () => {
          setIsPlaying(true);
          setIsPaused(false);
          onPlay?.();
          analyzeAmplitude();
        };

        audio.onpause = () => {
          setIsPaused(true);
          onPause?.();
        };

        audio.onended = () => {
          setIsPlaying(false);
          setIsPaused(false);
          setAmplitude(0);
          if (animationFrameRef.current) {
            cancelAnimationFrame(animationFrameRef.current);
          }
          onEnded?.();
        };

        audio.ontimeupdate = () => {
          setCurrentTime(audio.currentTime);
        };

        audio.volume = volume;
        await audio.play();
        setIsLoading(false);
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : 'Failed to play audio';
        setError(errorMessage);
        setIsLoading(false);
        onError?.(errorMessage);
      }
    },
    [initAudioContext, volume, onPlay, onPause, onEnded, onError, analyzeAmplitude]
  );

  // Play audio from Blob using AudioBuffer (better for short clips)
  const playFromBlob = useCallback(
    async (blob: Blob): Promise<void> => {
      try {
        setError(null);
        setIsLoading(true);

        // Stop any existing playback
        if (audioSourceRef.current) {
          try {
            audioSourceRef.current.stop();
          } catch {
            // Ignore
          }
        }
        if (audioElementRef.current) {
          audioElementRef.current.pause();
        }

        initAudioContext();

        if (!audioContextRef.current) {
          throw new Error('AudioContext not initialized');
        }

        // Decode audio data
        const arrayBuffer = await blob.arrayBuffer();
        const audioBuffer = await audioContextRef.current.decodeAudioData(arrayBuffer);
        audioBufferRef.current = audioBuffer;

        setDuration(audioBuffer.duration);
        setCurrentTime(0);
        pauseTimeRef.current = 0;

        // Create buffer source
        const source = audioContextRef.current.createBufferSource();
        source.buffer = audioBuffer;
        audioSourceRef.current = source;

        // Connect to analyser
        if (analyserRef.current) {
          source.connect(analyserRef.current);
        }

        source.onended = () => {
          setIsPlaying(false);
          setIsPaused(false);
          setAmplitude(0);
          if (animationFrameRef.current) {
            cancelAnimationFrame(animationFrameRef.current);
          }
          onEnded?.();
        };

        // Start playback
        startTimeRef.current = audioContextRef.current.currentTime;
        source.start(0, pauseTimeRef.current);

        setIsPlaying(true);
        setIsPaused(false);
        setIsLoading(false);
        onPlay?.();
        analyzeAmplitude();
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : 'Failed to play audio';
        setError(errorMessage);
        setIsLoading(false);
        onError?.(errorMessage);
      }
    },
    [initAudioContext, onPlay, onEnded, onError, analyzeAmplitude]
  );

  // Pause playback
  const pause = useCallback(() => {
    if (audioElementRef.current && isPlaying) {
      audioElementRef.current.pause();
      setIsPaused(true);
      onPause?.();
    } else if (audioSourceRef.current && audioContextRef.current && isPlaying) {
      // For AudioBuffer playback, we need to stop and remember position
      pauseTimeRef.current += audioContextRef.current.currentTime - startTimeRef.current;
      audioSourceRef.current.stop();
      setIsPaused(true);
      setIsPlaying(false);
      onPause?.();
    }

    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
    setAmplitude(0);
  }, [isPlaying, onPause]);

  // Resume playback
  const resume = useCallback(() => {
    if (audioElementRef.current && isPaused) {
      audioElementRef.current.play();
    } else if (audioBufferRef.current && audioContextRef.current && isPaused) {
      // For AudioBuffer, create new source from paused position
      const source = audioContextRef.current.createBufferSource();
      source.buffer = audioBufferRef.current;
      audioSourceRef.current = source;

      if (analyserRef.current) {
        source.connect(analyserRef.current);
      }

      source.onended = () => {
        setIsPlaying(false);
        setIsPaused(false);
        setAmplitude(0);
        if (animationFrameRef.current) {
          cancelAnimationFrame(animationFrameRef.current);
        }
        onEnded?.();
      };

      startTimeRef.current = audioContextRef.current.currentTime;
      source.start(0, pauseTimeRef.current);
      setIsPlaying(true);
      setIsPaused(false);
      onPlay?.();
      analyzeAmplitude();
    }
  }, [isPaused, onEnded, onPlay, analyzeAmplitude]);

  // Stop playback and reset
  const stop = useCallback(() => {
    if (audioSourceRef.current) {
      try {
        audioSourceRef.current.stop();
      } catch {
        // Ignore if already stopped
      }
    }
    if (audioElementRef.current) {
      audioElementRef.current.pause();
      audioElementRef.current.currentTime = 0;
    }

    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }

    setIsPlaying(false);
    setIsPaused(false);
    setAmplitude(0);
    setCurrentTime(0);
    pauseTimeRef.current = 0;
    startTimeRef.current = 0;
  }, []);

  // Seek to a specific time
  const seek = useCallback(
    (time: number) => {
      if (audioElementRef.current) {
        audioElementRef.current.currentTime = time;
        setCurrentTime(time);
      } else if (audioBufferRef.current && audioContextRef.current) {
        const wasPlaying = isPlaying;
        if (wasPlaying && audioSourceRef.current) {
          audioSourceRef.current.stop();
        }
        pauseTimeRef.current = time;
        setCurrentTime(time);

        if (wasPlaying) {
          // Restart from new position
          const source = audioContextRef.current.createBufferSource();
          source.buffer = audioBufferRef.current;
          audioSourceRef.current = source;

          if (analyserRef.current) {
            source.connect(analyserRef.current);
          }

          source.onended = () => {
            setIsPlaying(false);
            setIsPaused(false);
            setAmplitude(0);
            onEnded?.();
          };

          startTimeRef.current = audioContextRef.current.currentTime;
          source.start(0, time);
        }
      }
    },
    [isPlaying, onEnded]
  );

  // Set volume
  const setVolume = useCallback((newVolume: number) => {
    const clampedVolume = Math.max(0, Math.min(1, newVolume));
    setVolumeState(clampedVolume);

    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = clampedVolume;
    }
    if (audioElementRef.current) {
      audioElementRef.current.volume = clampedVolume;
    }
  }, []);

  return {
    isPlaying,
    isPaused,
    isLoading,
    amplitude,
    currentTime,
    duration,
    error,
    playFromUrl,
    playFromBlob,
    pause,
    resume,
    stop,
    seek,
    setVolume,
  };
}

export default useAudioPlayer;
