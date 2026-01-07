import { useEffect, useState, useCallback, useRef } from 'react';
import { wsClient, WS_EVENTS } from '@/services/websocket';
import { useOrbStore } from '@/stores/orbStore';

type ConnectionState = 'connecting' | 'connected' | 'disconnected' | 'error';

interface UseWebSocketOptions {
  autoConnect?: boolean;
  onConnect?: () => void;
  onDisconnect?: () => void;
  onError?: (error: Event) => void;
}

export function useWebSocket(options: UseWebSocketOptions = {}) {
  const { autoConnect = true, onConnect, onDisconnect, onError } = options;

  const [connectionState, setConnectionState] = useState<ConnectionState>('disconnected');
  const [lastError, setLastError] = useState<string | null>(null);
  const { setState: setOrbState } = useOrbStore();

  const cleanupRef = useRef<Array<() => void>>([]);

  // Connect to WebSocket
  const connect = useCallback(async () => {
    if (wsClient.isConnected) {
      setConnectionState('connected');
      return;
    }

    setConnectionState('connecting');
    setLastError(null);

    try {
      await wsClient.connect();
      setConnectionState('connected');
    } catch (error) {
      setConnectionState('error');
      setLastError(error instanceof Error ? error.message : 'Connection failed');
    }
  }, []);

  // Disconnect from WebSocket
  const disconnect = useCallback(() => {
    wsClient.disconnect();
    setConnectionState('disconnected');
  }, []);

  // Send a message
  const send = useCallback((type: string, payload?: unknown) => {
    if (!wsClient.isConnected) {
      console.warn('WebSocket not connected');
      return false;
    }
    return wsClient.send(type, payload);
  }, []);

  // Subscribe to a message type
  const subscribe = useCallback((type: string, handler: (data: unknown) => void) => {
    return wsClient.on(type, handler);
  }, []);

  // Set up connection handlers
  useEffect(() => {
    const handleConnect = () => {
      setConnectionState('connected');
      onConnect?.();
    };

    const handleDisconnect = () => {
      setConnectionState('disconnected');
      onDisconnect?.();
    };

    const handleError = (event: Event) => {
      setConnectionState('error');
      setLastError('WebSocket error');
      onError?.(event);
    };

    cleanupRef.current.push(wsClient.onConnect(handleConnect));
    cleanupRef.current.push(wsClient.onDisconnect(handleDisconnect));
    cleanupRef.current.push(wsClient.onError(handleError));

    // Set up orb state handler
    const orbStateHandler = (data: unknown) => {
      const payload = data as { state: string };
      if (payload.state) {
        // Map 'speaking' to 'talking' for consistency
        const state = payload.state === 'speaking' ? 'talking' : payload.state;
        setOrbState(state as 'idle' | 'listening' | 'thinking' | 'talking' | 'error' | 'success');
      }
    };

    cleanupRef.current.push(wsClient.on(WS_EVENTS.ORB_STATE, orbStateHandler));

    // Auto-connect if enabled
    if (autoConnect) {
      connect();
    }

    return () => {
      cleanupRef.current.forEach((cleanup) => cleanup());
      cleanupRef.current = [];
    };
  }, [autoConnect, connect, onConnect, onDisconnect, onError, setOrbState]);

  return {
    connectionState,
    isConnected: connectionState === 'connected',
    lastError,
    connect,
    disconnect,
    send,
    subscribe,
  };
}

// Specialized hook for chat messages
export function useChatWebSocket() {
  const { isConnected, send, subscribe } = useWebSocket();

  const sendChatMessage = useCallback(
    (conversationId: string, content: string) => {
      return send(WS_EVENTS.CHAT_MESSAGE, { conversationId, content });
    },
    [send]
  );

  const sendTyping = useCallback(
    (conversationId: string, isTyping: boolean) => {
      return send(WS_EVENTS.CHAT_TYPING, { conversationId, isTyping });
    },
    [send]
  );

  const onChatResponse = useCallback(
    (handler: (data: { content: string; messageId: string }) => void) => {
      return subscribe(WS_EVENTS.CHAT_RESPONSE, handler as (data: unknown) => void);
    },
    [subscribe]
  );

  const onChatStream = useCallback(
    (handler: (data: { content: string }) => void) => {
      return subscribe(WS_EVENTS.CHAT_STREAM, handler as (data: unknown) => void);
    },
    [subscribe]
  );

  const onChatStreamEnd = useCallback(
    (handler: () => void) => {
      return subscribe(WS_EVENTS.CHAT_STREAM_END, handler as (data: unknown) => void);
    },
    [subscribe]
  );

  return {
    isConnected,
    sendChatMessage,
    sendTyping,
    onChatResponse,
    onChatStream,
    onChatStreamEnd,
  };
}

// Specialized hook for voice input
export function useVoiceWebSocket() {
  const { isConnected, send, subscribe } = useWebSocket();
  const { setState: setOrbState } = useOrbStore();

  const startVoice = useCallback(() => {
    setOrbState('listening');
    return send(WS_EVENTS.VOICE_START, {});
  }, [send, setOrbState]);

  const stopVoice = useCallback(() => {
    setOrbState('thinking');
    return send(WS_EVENTS.VOICE_STOP, {});
  }, [send, setOrbState]);

  const sendVoiceData = useCallback(
    (audioData: ArrayBuffer) => {
      // Convert ArrayBuffer to base64 for transmission
      const base64 = btoa(
        String.fromCharCode(...new Uint8Array(audioData))
      );
      return send(WS_EVENTS.VOICE_DATA, { audio: base64 });
    },
    [send]
  );

  const onTranscript = useCallback(
    (handler: (data: { text: string; isFinal: boolean }) => void) => {
      return subscribe(WS_EVENTS.VOICE_TRANSCRIPT, handler as (data: unknown) => void);
    },
    [subscribe]
  );

  return {
    isConnected,
    startVoice,
    stopVoice,
    sendVoiceData,
    onTranscript,
  };
}

export default useWebSocket;
