import { useCallback, useRef } from 'react';
import { useChatStore } from '@/stores/chatStore';
import { useOrbStore } from '@/stores/orbStore';
import { useVoiceStore } from '@/stores/voiceStore';
import { chatApi, voiceApi } from '@/services/api';
import { wsClient, WS_EVENTS } from '@/services/websocket';

interface UseChatOptions {
  useStreaming?: boolean;
  useWebSocket?: boolean;
}

export function useChat(options: UseChatOptions = {}) {
  const { useStreaming = true, useWebSocket = false } = options;

  const {
    messages,
    currentConversationId,
    isStreaming,
    streamingContent,
    error,
    createConversation,
    addMessage,
    updateMessage,
    setStreaming,
    appendStreamingContent,
    clearStreamingContent,
    setError,
  } = useChatStore();

  const { setState: setOrbState } = useOrbStore();
  const { settings: voiceSettings, setIsSpeaking, setCurrentAudio } = useVoiceStore();

  const abortControllerRef = useRef<AbortController | null>(null);
  const streamingMessageIdRef = useRef<string | null>(null);

  // Play TTS for response
  const playTTS = useCallback(
    async (text: string) => {
      if (!voiceSettings.ttsEnabled || !voiceSettings.autoPlay || !text.trim()) {
        return;
      }

      try {
        setOrbState('talking');
        setIsSpeaking(true);

        const audioBuffer = await voiceApi.synthesize(text, {
          voice: voiceSettings.voice,
          speed: voiceSettings.speed,
        });

        // Create blob and play
        const blob = new Blob([audioBuffer], { type: 'audio/mpeg' });
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);

        setCurrentAudio(audio);

        audio.onended = () => {
          setIsSpeaking(false);
          setCurrentAudio(null);
          setOrbState('idle');
          URL.revokeObjectURL(url);
        };

        audio.onerror = () => {
          console.error('TTS playback error');
          setIsSpeaking(false);
          setCurrentAudio(null);
          setOrbState('idle');
          URL.revokeObjectURL(url);
        };

        await audio.play();
      } catch (error) {
        console.error('TTS error:', error);
        setIsSpeaking(false);
        setCurrentAudio(null);
        setOrbState('idle');
      }
    },
    [voiceSettings, setOrbState, setIsSpeaking, setCurrentAudio]
  );

  // Helper to check if string is a valid UUID
  const isValidUUID = (id: string | null): boolean => {
    if (!id) return false;
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    return uuidRegex.test(id);
  };

  const sendMessage = useCallback(
    async (content: string) => {
      if (!content.trim() || isStreaming) return;

      // Ensure we have a valid conversation (must be a UUID from the backend)
      let conversationId = currentConversationId;
      if (!isValidUUID(conversationId)) {
        conversationId = await createConversation();
      }

      // Add user message
      addMessage({ role: 'user', content });
      setError(null);
      setOrbState('thinking');

      try {
        if (useWebSocket && wsClient.isConnected) {
          // Send via WebSocket
          await sendViaWebSocket(conversationId, content);
        } else if (useStreaming) {
          // Send via HTTP streaming
          await sendWithStreaming(conversationId, content);
        } else {
          // Send via regular HTTP
          await sendRegular(conversationId, content);
        }
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to send message';
        setError(errorMessage);
        setOrbState('error');

        // Reset after error
        setTimeout(() => setOrbState('idle'), 3000);
      }
    },
    [
      currentConversationId,
      isStreaming,
      createConversation,
      addMessage,
      setError,
      setOrbState,
      useStreaming,
      useWebSocket,
    ]
  );

  const sendWithStreaming = useCallback(
    async (conversationId: string, content: string) => {
      setStreaming(true);
      clearStreamingContent();

      // Create placeholder for assistant message
      const tempId = `temp-${Date.now()}`;
      streamingMessageIdRef.current = tempId;
      addMessage({ id: tempId, role: 'assistant', content: '' });

      setOrbState('talking');

      await chatApi.streamMessage(
        conversationId,
        content,
        // On chunk
        (chunk: string) => {
          appendStreamingContent(chunk);
          // Update the message in real-time
          const currentContent = useChatStore.getState().streamingContent;
          updateMessage(tempId, currentContent);
        },
        // On done
        () => {
          const finalContent = useChatStore.getState().streamingContent;
          updateMessage(tempId, finalContent);
          setStreaming(false);
          clearStreamingContent();
          streamingMessageIdRef.current = null;

          // Play TTS if enabled, otherwise set orb to idle
          if (voiceSettings.ttsEnabled && voiceSettings.autoPlay && finalContent.trim()) {
            playTTS(finalContent);
          } else {
            setOrbState('idle');
          }
        },
        // On error
        (error: Error) => {
          setError(error.message);
          setStreaming(false);
          clearStreamingContent();
          streamingMessageIdRef.current = null;
          setOrbState('error');
        }
      );
    },
    [
      addMessage,
      updateMessage,
      setStreaming,
      appendStreamingContent,
      clearStreamingContent,
      setError,
      setOrbState,
      voiceSettings,
      playTTS,
    ]
  );

  const sendViaWebSocket = useCallback(
    async (conversationId: string, content: string) => {
      setStreaming(true);
      clearStreamingContent();

      const tempId = `temp-${Date.now()}`;
      streamingMessageIdRef.current = tempId;
      addMessage({ id: tempId, role: 'assistant', content: '' });

      setOrbState('talking');

      // Set up one-time listeners for this message
      const cleanup: Array<() => void> = [];

      const streamHandler = (data: unknown) => {
        const payload = data as { content: string };
        if (payload.content) {
          appendStreamingContent(payload.content);
          const currentContent = useChatStore.getState().streamingContent;
          updateMessage(tempId, currentContent);
        }
      };

      const endHandler = () => {
        const finalContent = useChatStore.getState().streamingContent;
        updateMessage(tempId, finalContent);
        setStreaming(false);
        clearStreamingContent();
        streamingMessageIdRef.current = null;
        cleanup.forEach((fn) => fn());

        // Play TTS if enabled, otherwise set orb to idle
        if (voiceSettings.ttsEnabled && voiceSettings.autoPlay && finalContent.trim()) {
          playTTS(finalContent);
        } else {
          setOrbState('idle');
        }
      };

      const errorHandler = (data: unknown) => {
        const payload = data as { message: string };
        setError(payload.message || 'WebSocket error');
        setStreaming(false);
        clearStreamingContent();
        streamingMessageIdRef.current = null;
        setOrbState('error');
        cleanup.forEach((fn) => fn());
      };

      cleanup.push(wsClient.on(WS_EVENTS.CHAT_STREAM, streamHandler));
      cleanup.push(wsClient.on(WS_EVENTS.CHAT_STREAM_END, endHandler));
      cleanup.push(wsClient.on(WS_EVENTS.ERROR, errorHandler));

      // Send the message
      wsClient.send(WS_EVENTS.CHAT_MESSAGE, { conversationId, content });
    },
    [
      addMessage,
      updateMessage,
      setStreaming,
      appendStreamingContent,
      clearStreamingContent,
      setError,
      setOrbState,
      voiceSettings,
      playTTS,
    ]
  );

  const sendRegular = useCallback(
    async (conversationId: string, content: string) => {
      setStreaming(true);
      setOrbState('talking');

      const response = await chatApi.sendMessage(conversationId, content);
      const responseContent = (response.data as { content: string }).content || '';

      // Add assistant response
      addMessage({
        role: 'assistant',
        content: responseContent,
      });

      setStreaming(false);

      // Play TTS if enabled, otherwise set orb to idle
      if (voiceSettings.ttsEnabled && voiceSettings.autoPlay && responseContent.trim()) {
        playTTS(responseContent);
      } else {
        setOrbState('idle');
      }
    },
    [addMessage, setStreaming, setOrbState, voiceSettings, playTTS]
  );

  const cancelStream = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    setStreaming(false);
    clearStreamingContent();

    if (streamingMessageIdRef.current) {
      const finalContent = useChatStore.getState().streamingContent;
      updateMessage(streamingMessageIdRef.current, finalContent || '[Cancelled]');
      streamingMessageIdRef.current = null;
    }

    setOrbState('idle');
  }, [setStreaming, clearStreamingContent, updateMessage, setOrbState]);

  const clearError = useCallback(() => {
    setError(null);
  }, [setError]);

  return {
    messages,
    isStreaming,
    streamingContent,
    error,
    sendMessage,
    cancelStream,
    clearError,
    currentConversationId,
  };
}

export default useChat;
