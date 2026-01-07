import { useState, useCallback, useRef, useEffect } from 'react';

export interface UseAudioRecorderOptions {
  /** Sample rate for recording (default: 16000 for speech recognition) */
  sampleRate?: number;
  /** MIME type for the recording (default: audio/webm;codecs=opus) */
  mimeType?: string;
  /** Callback when recording starts */
  onStart?: () => void;
  /** Callback when recording stops with the audio blob */
  onStop?: (blob: Blob) => void;
  /** Callback for real-time audio data chunks */
  onDataAvailable?: (blob: Blob) => void;
  /** Time slice for data chunks in ms (default: 250) */
  timeSlice?: number;
}

export interface UseAudioRecorderReturn {
  /** Whether recording is currently active */
  isRecording: boolean;
  /** Current audio amplitude (0-1) for visualization */
  amplitude: number;
  /** Whether the microphone permission is granted */
  hasPermission: boolean | null;
  /** Any error that occurred */
  error: string | null;
  /** Start recording */
  startRecording: () => Promise<void>;
  /** Stop recording and get the audio blob */
  stopRecording: () => Promise<Blob | null>;
  /** Request microphone permission */
  requestPermission: () => Promise<boolean>;
  /** Get the current audio stream */
  stream: MediaStream | null;
}

/**
 * Hook for recording audio from the microphone
 * Uses MediaRecorder API and Web Audio API for amplitude analysis
 */
export function useAudioRecorder(
  options: UseAudioRecorderOptions = {}
): UseAudioRecorderReturn {
  const {
    sampleRate = 16000,
    mimeType = 'audio/webm;codecs=opus',
    onStart,
    onStop,
    onDataAvailable,
    timeSlice = 250,
  } = options;

  const [isRecording, setIsRecording] = useState(false);
  const [amplitude, setAmplitude] = useState(0);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const resolveStopRef = useRef<((blob: Blob | null) => void) | null>(null);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [stream]);

  // Analyze audio amplitude
  const analyzeAmplitude = useCallback(() => {
    if (!analyserRef.current || !isRecording) {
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

    animationFrameRef.current = requestAnimationFrame(analyzeAmplitude);
  }, [isRecording]);

  // Request microphone permission
  const requestPermission = useCallback(async (): Promise<boolean> => {
    try {
      setError(null);
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      // Stop the test stream immediately
      mediaStream.getTracks().forEach((track) => track.stop());

      setHasPermission(true);
      return true;
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to get microphone permission';
      setError(errorMessage);
      setHasPermission(false);
      return false;
    }
  }, []);

  // Start recording
  const startRecording = useCallback(async (): Promise<void> => {
    try {
      setError(null);
      chunksRef.current = [];

      // Get media stream - don't force sampleRate, let browser use native rate
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      setStream(mediaStream);
      setHasPermission(true);

      // Set up audio context for amplitude analysis
      // Don't specify sampleRate - let it match the MediaStream's native rate
      audioContextRef.current = new AudioContext();
      const source = audioContextRef.current.createMediaStreamSource(mediaStream);
      analyserRef.current = audioContextRef.current.createAnalyser();
      analyserRef.current.fftSize = 256;
      analyserRef.current.smoothingTimeConstant = 0.8;
      source.connect(analyserRef.current);

      // Determine the best supported MIME type
      let recordingMimeType = mimeType;
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        // Fallback options
        const fallbacks = [
          'audio/webm',
          'audio/mp4',
          'audio/ogg',
          'audio/wav',
        ];
        recordingMimeType =
          fallbacks.find((type) => MediaRecorder.isTypeSupported(type)) || '';
      }

      // Create media recorder
      mediaRecorderRef.current = new MediaRecorder(mediaStream, {
        mimeType: recordingMimeType || undefined,
      });

      mediaRecorderRef.current.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
          onDataAvailable?.(event.data);
        }
      };

      mediaRecorderRef.current.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: recordingMimeType || 'audio/webm',
        });
        onStop?.(blob);
        resolveStopRef.current?.(blob);
        resolveStopRef.current = null;
      };

      mediaRecorderRef.current.onerror = (event) => {
        console.error('MediaRecorder error:', event);
        setError('Recording error occurred');
        resolveStopRef.current?.(null);
        resolveStopRef.current = null;
      };

      // Start recording
      mediaRecorderRef.current.start(timeSlice);
      setIsRecording(true);
      onStart?.();

      // Start amplitude analysis
      analyzeAmplitude();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to start recording';
      setError(errorMessage);
      setHasPermission(false);
      throw new Error(errorMessage);
    }
  }, [mimeType, timeSlice, onStart, onStop, onDataAvailable, analyzeAmplitude]);

  // Stop recording
  const stopRecording = useCallback(async (): Promise<Blob | null> => {
    return new Promise((resolve) => {
      if (!mediaRecorderRef.current || !isRecording) {
        resolve(null);
        return;
      }

      resolveStopRef.current = resolve;

      // Stop amplitude analysis
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }

      // Stop media recorder
      mediaRecorderRef.current.stop();

      // Stop all tracks
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }

      // Close audio context
      if (audioContextRef.current) {
        audioContextRef.current.close();
        audioContextRef.current = null;
      }

      setIsRecording(false);
      setAmplitude(0);
      setStream(null);
    });
  }, [isRecording, stream]);

  return {
    isRecording,
    amplitude,
    hasPermission,
    error,
    startRecording,
    stopRecording,
    requestPermission,
    stream,
  };
}

export default useAudioRecorder;
