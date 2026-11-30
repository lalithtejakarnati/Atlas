/**
 * Phase 14: Voice Conversation UI Components
 * Voice interaction with mic button, waveform, transcript, and controls
 */

'use client';

import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from 'react';

import {
  VoiceService,
  VoiceConversationManager,
  VoiceConversationState,
  VoiceTurnState,
  VoiceInterruptionMode,
  VoiceUIState,
  VoiceProvider,
  TTSProvider,
  STTOptions,
  TTSOptions,
  createAudioContext,
  createAnalyserNode,
  getMicLevel,
  getUserMedia,
} from '@/lib/ai/voice-service';
import { voiceService } from '@/lib/ai/voice-service';

// ============================================================================
// TYPES
// ============================================================================

export interface VoiceConversationProps {
  sessionId: string;
  userId?: string;
  teachingSessionId?: string;
  onUserMessage?: (message: string) => Promise<string>;
  onStatusChange?: (status: VoiceTurnState) => void;
  onError?: (error: Error) => void;
  onConsentChange?: (consentGiven: boolean, log: any) => void;
  initialSTTProvider?: VoiceProvider;
  initialTTSProvider?: TTSProvider;
  language?: string;
  autoStart?: boolean;
  readOnly?: boolean;
}

export interface VoiceControlsProps {
  state: VoiceConversationState;
  onStartListening: () => void;
  onStopListening: () => void;
  onInterrupt: () => void;
  onMuteToggle: () => void;
  onVolumeChange: (volume: number) => void;
  onInterruptionModeChange: (mode: VoiceInterruptionMode) => void;
  disabled?: boolean;
  readOnly?: boolean;
}

export interface WaveformVisualizerProps {
  micLevel: number;
  isRecording: boolean;
  isPlaying: boolean;
  className?: string;
}

export interface TranscriptDisplayProps {
  userTranscript: string;
  assistantText: string;
  isFinal: boolean;
  className?: string;
}

// ============================================================================
// WAVEFORM VISUALIZER
// ============================================================================

export function WaveformVisualizer({
  micLevel,
  isRecording,
  isPlaying,
  className = '',
}: WaveformVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number | null>(null);
  const barsRef = useRef<number[]>(Array(32).fill(0));

  // Generate simulated waveform when playing
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      const barCount = 32;
      const barWidth = width / barCount;
      const centerY = height / 2;

      ctx.fillStyle = isRecording ? '#3b82f6' : isPlaying ? '#10b981' : '#6b7280';

      for (let i = 0; i < barCount; i++) {
        let barHeight: number;

        if (isRecording && micLevel > 0) {
          // Real mic level with some variation per bar
          const variation = 0.5 + Math.sin(Date.now() / 100 + i) * 0.3;
          barHeight = micLevel * height * variation;
        } else if (isPlaying) {
          // Simulated speaking animation
          const variation = 0.3 + Math.sin(Date.now() / 80 + i * 0.5) * 0.4;
          barHeight = height * 0.4 * variation;
        } else {
          // Idle state - minimal movement
          barHeight = height * 0.05;
        }

        // Smooth the bars
        barsRef.current[i] = barsRef.current[i] * 0.3 + barHeight * 0.7;
        const smoothedHeight = barsRef.current[i];

        const x = i * barWidth + barWidth * 0.1;
        const y = centerY - smoothedHeight / 2;
        const w = barWidth * 0.8;

        ctx.fillRect(x, y, w, smoothedHeight);
        // Mirror bottom
        ctx.fillRect(x, centerY, w, smoothedHeight);
      }

      animationRef.current = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [micLevel, isRecording, isPlaying]);

  return (
    <canvas
      ref={canvasRef}
      className={`waveform-visualizer ${className}`}
      width={200}
      height={60}
      aria-label={isRecording ? 'Recording audio' : isPlaying ? 'Playing response' : 'Audio visualizer'}
      role="img"
    />
  );
}

// ============================================================================
// TRANSCRIPT DISPLAY
// ============================================================================

export function TranscriptDisplay({
  userTranscript,
  assistantText,
  isFinal,
  className = '',
}: TranscriptDisplayProps) {
  return (
    <div className={`transcript-display ${className}`} role="log" aria-live="polite">
      {userTranscript && (
        <div className="transcript-user">
          <span className="transcript-label">You: </span>
          <span className={`transcript-text ${isFinal ? 'final' : 'interim'}`}>
            {userTranscript}
          </span>
          {!isFinal && <span className="transcript-cursor">▊</span>}
        </div>
      )}
      {assistantText && (
        <div className="transcript-assistant">
          <span className="transcript-label">Teacher: </span>
          <span className="transcript-text">{assistantText}</span>
        </div>
      )}
      {!userTranscript && !assistantText && (
        <div className="transcript-placeholder">
          Click the microphone to start speaking...
        </div>
      )}
    </div>
  );
}

// ============================================================================
// VOICE CONTROLS
// ============================================================================

export function VoiceControls({
  state,
  onStartListening,
  onStopListening,
  onInterrupt,
  onMuteToggle,
  onVolumeChange,
  onInterruptionModeChange,
  disabled = false,
  readOnly = false,
}: VoiceControlsProps) {
  const isListening = state.turnState === 'listening';
  const isSpeaking = state.turnState === 'speaking';
  const isProcessing = state.turnState === 'processing';

  if (readOnly) {
    return (
      <div className="voice-controls read-only" role="status" aria-live="polite">
        <span className={`status-indicator ${state.turnState}`}>
          {state.turnState === 'listening' && '🎙️ Listening...'}
          {state.turnState === 'speaking' && '🔊 Speaking...'}
          {state.turnState === 'processing' && '⚙️ Thinking...'}
          {state.turnState === 'idle' && '⏸️ Ready'}
        </span>
      </div>
    );
  }

  return (
    <div className="voice-controls" role="group" aria-label="Voice conversation controls">
      {/* Main microphone button */}
      <button
        onClick={isListening ? onStopListening : onStartListening}
        disabled={disabled || isProcessing}
        className={`btn btn-primary mic-button ${isListening ? 'recording' : ''} ${isProcessing ? 'processing' : ''}`}
        aria-label={isListening ? 'Stop recording' : 'Start recording'}
        aria-pressed={isListening}
        type="button"
      >
        {isListening ? (
          <>
            <span className="mic-icon" aria-hidden="true">⏹️</span>
            <span className="mic-label">Stop</span>
          </>
        ) : isProcessing ? (
          <>
            <span className="mic-icon spinner" aria-hidden="true">⏳</span>
            <span className="mic-label">Processing...</span>
          </>
        ) : (
          <>
            <span className="mic-icon" aria-hidden="true">🎙️</span>
            <span className="mic-label">Speak</span>
          </>
        )}
      </button>

      {/* Interrupt button - visible when assistant is speaking */}
      {isSpeaking && (
        <button
          onClick={onInterrupt}
          className="btn btn-warning interrupt-button"
          aria-label="Interrupt teacher"
          type="button"
        >
          <span aria-hidden="true">✋</span> Interrupt
        </button>
      )}

      {/* Mute toggle */}
      <button
        onClick={onMuteToggle}
        className={`btn btn-secondary ${state.isMuted ? 'muted' : ''}`}
        aria-label={state.isMuted ? 'Unmute' : 'Mute'}
        aria-pressed={state.isMuted}
        type="button"
      >
        <span aria-hidden="true">{state.isMuted ? '🔇' : '🔊'}</span>
      </button>

      {/* Volume slider */}
      <div className="volume-control" role="group" aria-label="Volume">
        <label htmlFor="voice-volume" className="sr-only">Volume</label>
        <input
          id="voice-volume"
          type="range"
          min="0"
          max="1"
          step="0.1"
          value={state.volume}
          onChange={(e) => onVolumeChange(Number(e.target.value))}
          disabled={disabled}
          aria-label="Volume"
        />
      </div>

      {/* Interruption mode selector */}
      <div className="interruption-mode" role="group" aria-label="Interruption mode">
        <label htmlFor="interruption-mode" className="sr-only">Interruption mode</label>
        <select
          id="interruption-mode"
          value={state.interruptionMode}
          onChange={(e) => onInterruptionModeChange(e.target.value as VoiceInterruptionMode)}
          disabled={disabled}
          aria-label="Interruption mode"
        >
          <option value="barge_in">Barge-in</option>
          <option value="wait_for_pause">Wait for pause</option>
          <option value="manual">Manual</option>
        </select>
      </div>
    </div>
  );
}

// ============================================================================
// VOICE CONVERSATION MAIN COMPONENT
// ============================================================================

export function VoiceConversation({
  sessionId,
  teachingSessionId,
  onUserMessage,
  onStatusChange,
  onError,
  initialSTTProvider = 'web_speech',
  initialTTSProvider = 'web_speech',
  language = 'en-US',
  autoStart = false,
  readOnly = false,
}: VoiceConversationProps) {
  const [uiState, setUIState] = useState<VoiceUIState>({
    isRecording: false,
    isPlaying: false,
    transcript: '',
    interimTranscript: '',
    micLevel: 0,
    permissionState: 'prompt',
  });
  const [conversationState, setConversationState] = useState<VoiceConversationState | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  // Consent state - microphone access requires explicit user consent
  const [micConsentGiven, setMicConsentGiven] = useState(false);

  const managerRef = useRef<VoiceConversationManager | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const animationRef = useRef<number | null>(null);

  // Initialize voice conversation manager
  useEffect(() => {
    const manager = new VoiceConversationManager(sessionId, voiceService);
    managerRef.current = manager;

    manager.setCallbacks({
      onStateChange: (state) => {
        setConversationState(state);
        onStatusChange?.(state.turnState);
      },
      onUserTranscript: (transcript, isFinal) => {
        setUIState((prev: VoiceUIState) => ({
          ...prev,
          transcript: transcript,
          interimTranscript: isFinal ? '' : transcript,
        }));
      },
      onAssistantResponse: (text) => {
        setUIState((prev: VoiceUIState) => ({ ...prev, isPlaying: true }));
      },
    });

    // Initialize audio context for mic level visualization - ONLY after consent
    const initAudio = async () => {
      try {
        const stream = await getUserMedia({ audio: true });
        if (stream) {
          mediaStreamRef.current = stream;
          const audioContext = createAudioContext();
          if (audioContext) {
            audioContextRef.current = audioContext;
            const analyser = createAnalyserNode(audioContext, stream);
            analyserRef.current = analyser;

            // Start mic level monitoring
            const updateMicLevel = () => {
              if (analyserRef.current && uiState.isRecording) {
                const level = getMicLevel(analyserRef.current);
                setUIState((prev: VoiceUIState) => ({ ...prev, micLevel: level }));
              }
              animationRef.current = requestAnimationFrame(updateMicLevel);
            };
            updateMicLevel();
          }
          setUIState((prev: VoiceUIState) => ({ ...prev, permissionState: 'granted' }));
        } else {
          // getUserMedia returned null (permission denied or not available)
          setUIState((prev: VoiceUIState) => ({ ...prev, permissionState: 'denied', error: 'Microphone access denied' }));
          onError?.(new Error('Microphone access denied'));
        }
      } catch (err) {
        setUIState((prev: VoiceUIState) => ({ ...prev, permissionState: 'denied', error: 'Microphone access denied' }));
        onError?.(err instanceof Error ? err : new Error('Microphone access failed'));
      }

      // Load available voices
      setAvailableVoices(voiceService.getAvailableVoices());
    };

    // Initialize STT/TTS providers (does not require microphone)
    const initProviders = async () => {
      const sttReady = await voiceService.initializeSTT(initialSTTProvider, { provider: initialSTTProvider, language });
      const ttsReady = await voiceService.initializeTTS(initialTTSProvider);

      if (sttReady && ttsReady) {
        const sessionReady = await manager.startSession(initialSTTProvider, initialTTSProvider, language);
        if (sessionReady) {
          setIsInitialized(true);
          // Note: autoStart will only work after mic consent is given
          if (autoStart && !readOnly && micConsentGiven) {
            manager.startListening();
            setUIState((prev: VoiceUIState) => ({ ...prev, isRecording: true }));
          }
        }
      } else {
        onError?.(new Error('Failed to initialize voice providers'));
      }
    };

    initProviders();

    // Initialize audio only after consent is given
    if (micConsentGiven) {
      initAudio();
    }

    return () => {
      manager.endSession();
      voiceService.stopListening();
      voiceService.stopSpeaking();
      mediaStreamRef.current?.getTracks().forEach(t => t.stop());
      audioContextRef.current?.close();
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, initialSTTProvider, initialTTSProvider, language, autoStart, readOnly, onStatusChange, onError, micConsentGiven]);

  // Initialize audio when consent changes to granted
  useEffect(() => {
    if (micConsentGiven && isInitialized) {
      const initAudio = async () => {
        try {
          const stream = await getUserMedia({ audio: true });
          if (stream) {
            mediaStreamRef.current = stream;
            const audioContext = createAudioContext();
            if (audioContext) {
              audioContextRef.current = audioContext;
              const analyser = createAnalyserNode(audioContext, stream);
              analyserRef.current = analyser;

              const updateMicLevel = () => {
                if (analyserRef.current && uiState.isRecording) {
                  const level = getMicLevel(analyserRef.current);
                  setUIState((prev: VoiceUIState) => ({ ...prev, micLevel: level }));
                }
                animationRef.current = requestAnimationFrame(updateMicLevel);
              };
              updateMicLevel();
            }
            setUIState((prev: VoiceUIState) => ({ ...prev, permissionState: 'granted' }));

            // Auto-start listening if enabled and consent just given
            if (autoStart && !readOnly && managerRef.current) {
              managerRef.current.startListening();
              setUIState((prev: VoiceUIState) => ({ ...prev, isRecording: true }));
            }
          } else {
            // getUserMedia returned null (permission denied or not available)
            setUIState((prev: VoiceUIState) => ({ ...prev, permissionState: 'denied', error: 'Microphone access denied' }));
            onError?.(new Error('Microphone access denied'));
          }
        } catch (err) {
          setUIState((prev: VoiceUIState) => ({ ...prev, permissionState: 'denied', error: 'Microphone access denied' }));
          onError?.(err instanceof Error ? err : new Error('Microphone access failed'));
        }
      };
      initAudio();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [micConsentGiven, isInitialized, autoStart, readOnly, onError]);

  const handleConsentChange = useCallback(async (granted: boolean) => {
    // Persist consent to database first
    try {
      const response = await fetch('/api/consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          consent_type: 'voice_recording',
          granted,
          metadata: { sessionId, teachingSessionId },
        }),
      });

      const result = await response.json();
      if (!result.success) {
        throw new Error(result.error || 'Failed to persist consent');
      }
    } catch (err) {
      console.error('Consent persistence failed:', err);
      onError?.(err instanceof Error ? err : new Error('Failed to save consent preference'));
      // Don't update local state if persistence failed
      return;
    }

    // Only update local state after successful persistence
    setMicConsentGiven(granted);
    if (!granted) {
      // Clean up audio resources if consent revoked
      mediaStreamRef.current?.getTracks().forEach(t => t.stop());
      mediaStreamRef.current = null;
      audioContextRef.current?.close();
      audioContextRef.current = null;
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }
      setUIState((prev: VoiceUIState) => ({ ...prev, permissionState: 'prompt', micLevel: 0, isRecording: false }));
    }
  }, [sessionId, teachingSessionId, onError]);

  // Handlers
  const handleStartListening = useCallback(() => {
    if (!managerRef.current || !isInitialized || !micConsentGiven) return;
    managerRef.current.startListening();
    setUIState((prev: VoiceUIState) => ({ ...prev, isRecording: true, error: undefined }));
  }, [isInitialized, micConsentGiven]);

  const handleStopListening = useCallback(() => {
    if (!managerRef.current) return;
    managerRef.current.stopListening();
    setUIState((prev: VoiceUIState) => ({ ...prev, isRecording: false, micLevel: 0 }));
  }, []);

  const handleInterrupt = useCallback(() => {
    if (!managerRef.current) return;
    managerRef.current.interrupt();
    setUIState((prev: VoiceUIState) => ({ ...prev, isPlaying: false }));
  }, []);

  const handleMuteToggle = useCallback(() => {
    if (!managerRef.current || !conversationState) return;
    const newMuted = !conversationState.isMuted;
    managerRef.current.setMuted(newMuted);
  }, [conversationState]);

  const handleVolumeChange = useCallback((volume: number) => {
    if (!managerRef.current) return;
    managerRef.current.setVolume(volume);
  }, []);

  const handleInterruptionModeChange = useCallback((mode: VoiceInterruptionMode) => {
    if (!managerRef.current) return;
    managerRef.current.setInterruptionMode(mode);
  }, []);

  // Handle user message submission (when transcript is final)
  useEffect(() => {
    if (uiState.transcript && uiState.interimTranscript === '' && conversationState?.turnState === 'processing' && onUserMessage) {
      // The transcript is final, send to AI
      onUserMessage(uiState.transcript).then(response => {
        // Speak the response
        managerRef.current?.speakResponse(response, {
          provider: initialTTSProvider,
          language,
        });
      }).catch(err => {
        onError?.(err instanceof Error ? err : new Error('Failed to get AI response'));
      });
    }
  }, [uiState.transcript, uiState.interimTranscript, conversationState?.turnState, onUserMessage, initialTTSProvider, language, onError]);

  // Update isPlaying when TTS finishes
  useEffect(() => {
    if (conversationState?.turnState !== 'speaking' && uiState.isPlaying) {
      setUIState((prev: VoiceUIState) => ({ ...prev, isPlaying: false }));
    }
  }, [conversationState?.turnState, uiState.isPlaying]);

  if (!isInitialized) {
    return (
      <div className="voice-conversation initializing" role="status" aria-live="polite">
        <div className="voice-initializing">
          <div className="spinner" aria-hidden="true"></div>
          <p>Initializing voice conversation...</p>
        </div>
      </div>
    );
  }

  // Show consent prompt if microphone consent not given
  if (!micConsentGiven) {
    return (
      <div className="voice-conversation" data-session-id={sessionId}>
        <div className="voice-consent-prompt" role="dialog" aria-labelledby="mic-consent-title" aria-describedby="mic-consent-description">
          <div className="consent-icon" aria-hidden="true">🎙️</div>
          <h3 id="mic-consent-title">Microphone Access Required</h3>
          <p id="mic-consent-description">
            Voice conversation requires microphone access for speech recognition.
            Audio processing depends on your selected Speech Recognition provider in Voice Settings.
          </p>
          <div className="consent-details">
            <p><strong>Privacy:</strong> The default provider (Web Speech API) processes audio locally in your browser. Other providers like Whisper.cpp run locally via WASM. Cloud providers (OpenAI Whisper, Deepgram) send audio to their servers — review their privacy policies before selecting them.</p>
            <p><strong>Control:</strong> You can revoke microphone access at any time from the browser address bar or settings. Change your provider in Voice Settings.</p>
          </div>
          <button
            onClick={() => handleConsentChange(true)}
            className="btn btn-primary consent-allow"
            type="button"
            data-testid="consent-allow-button"
          >
            Allow Microphone Access
          </button>
          <button
            onClick={() => handleConsentChange(false)}
            className="btn btn-secondary consent-deny"
            type="button"
            data-testid="consent-deny-button"
          >
            Not Now
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="voice-conversation" data-session-id={sessionId}>
      {/* Status bar */}
      <div className="voice-status-bar" role="status" aria-live="polite">
        <div className="voice-status-item">
          <span className="status-label">STT:</span>
          <span className="status-value">{initialSTTProvider}</span>
        </div>
        <div className="voice-status-item">
          <span className="status-label">TTS:</span>
          <span className="status-value">{initialTTSProvider}</span>
        </div>
        <div className="voice-status-item">
          <span className="status-label">Language:</span>
          <span className="status-value">{language}</span>
        </div>
        <div className="voice-status-item">
          <span className="status-label">Mic:</span>
          <span className={`status-value ${uiState.permissionState}`}>{uiState.permissionState}</span>
        </div>
      </div>

      {/* Waveform visualizer */}
      <div className="voice-waveform-container">
        <WaveformVisualizer
          micLevel={uiState.micLevel}
          isRecording={uiState.isRecording}
          isPlaying={uiState.isPlaying}
        />
      </div>

      {/* Transcript display */}
      <div className="voice-transcript-container">
        <TranscriptDisplay
          userTranscript={uiState.transcript}
          assistantText={conversationState?.currentAssistantText ?? ''}
          isFinal={uiState.interimTranscript === '' && uiState.transcript !== ''}
        />
      </div>

      {/* Error display */}
      {uiState.error && (
        <div className="voice-error" role="alert">
          <span aria-hidden="true">⚠️</span>
          <span>{uiState.error}</span>
          <button onClick={() => setUIState((prev: VoiceUIState) => ({ ...prev, error: undefined }))} aria-label="Dismiss error">✕</button>
        </div>
      )}

      {/* Controls */}
      <VoiceControls
        state={conversationState ?? {
          sessionId,
          turnState: 'idle',
          currentUserTranscript: '',
          currentAssistantText: '',
          interruptionMode: 'barge_in',
          isMuted: false,
          volume: 1,
        }}
        onStartListening={handleStartListening}
        onStopListening={handleStopListening}
        onInterrupt={handleInterrupt}
        onMuteToggle={handleMuteToggle}
        onVolumeChange={handleVolumeChange}
        onInterruptionModeChange={handleInterruptionModeChange}
        disabled={!isInitialized}
        readOnly={readOnly}
      />
    </div>
  );
}

// ============================================================================
// VOICE SETTINGS PANEL
// ============================================================================

export interface VoiceSettingsProps {
  onSTTProviderChange: (provider: VoiceProvider) => void;
  onTTSProviderChange: (provider: TTSProvider) => void;
  onLanguageChange: (language: string) => void;
  currentSTTProvider: VoiceProvider;
  currentTTSProvider: TTSProvider;
  currentLanguage: string;
  availableVoices: SpeechSynthesisVoice[];
}

export function VoiceSettings({
  onSTTProviderChange,
  onTTSProviderChange,
  onLanguageChange,
  currentSTTProvider,
  currentTTSProvider,
  currentLanguage,
  availableVoices,
}: VoiceSettingsProps) {
  const sttProviders: VoiceProvider[] = ['web_speech', 'whisper_cpp', 'openai_whisper', 'deepgram'];
  const ttsProviders: TTSProvider[] = ['web_speech', 'piper', 'kokoro', 'elevenlabs', 'playht'];
  const languages = [
    { code: 'en-US', name: 'English (US)' },
    { code: 'en-GB', name: 'English (UK)' },
    { code: 'es-ES', name: 'Spanish' },
    { code: 'fr-FR', name: 'French' },
    { code: 'de-DE', name: 'German' },
    { code: 'ja-JP', name: 'Japanese' },
    { code: 'zh-CN', name: 'Chinese (Simplified)' },
    { code: 'ko-KR', name: 'Korean' },
    { code: 'pt-BR', name: 'Portuguese (Brazil)' },
    { code: 'hi-IN', name: 'Hindi' },
  ];

  return (
    <div className="voice-settings" role="region" aria-label="Voice settings">
      <h3>Voice Settings</h3>

      <div className="settings-group">
        <label htmlFor="stt-provider">Speech Recognition</label>
        <select
          id="stt-provider"
          value={currentSTTProvider}
          onChange={(e) => onSTTProviderChange(e.target.value as VoiceProvider)}
        >
          {sttProviders.map(p => (
            <option key={p} value={p}>
              {p === 'web_speech' ? 'Browser (Web Speech API)' :
               p === 'whisper_cpp' ? 'Whisper.cpp (Local)' :
               p === 'openai_whisper' ? 'OpenAI Whisper API' :
               'Deepgram API'}
            </option>
          ))}
        </select>
        <p className="settings-hint">
          {currentSTTProvider === 'web_speech' && 'Built-in browser speech recognition. Works offline in Chrome/Edge.'}
          {currentSTTProvider === 'whisper_cpp' && 'Local Whisper model running in browser via WASM. Privacy-first, no data leaves device.'}
          {currentSTTProvider === 'openai_whisper' && 'Requires API key. High accuracy, supports many languages.'}
          {currentSTTProvider === 'deepgram' && 'Requires API key. Fast, real-time transcription.'}
        </p>
      </div>

      <div className="settings-group">
        <label htmlFor="tts-provider">Text-to-Speech</label>
        <select
          id="tts-provider"
          value={currentTTSProvider}
          onChange={(e) => onTTSProviderChange(e.target.value as TTSProvider)}
        >
          {ttsProviders.map(p => (
            <option key={p} value={p}>
              {p === 'web_speech' ? 'Browser (Web Speech API)' :
               p === 'piper' ? 'Piper (Local, Fast)' :
               p === 'kokoro' ? 'Kokoro (Local, Natural)' :
               p === 'elevenlabs' ? 'ElevenLabs API (Premium)' :
               'PlayHT API'}
            </option>
          ))}
        </select>
        <p className="settings-hint">
          {currentTTSProvider === 'web_speech' && 'Built-in browser voices. Quality varies by OS/browser.'}
          {currentTTSProvider === 'piper' && 'Fast local TTS via WASM. Good quality, low latency.'}
          {currentTTSProvider === 'kokoro' && 'High-quality local TTS. More natural but heavier model.'}
          {currentTTSProvider === 'elevenlabs' && 'Requires API key. Best quality, many voices.'}
          {currentTTSProvider === 'playht' && 'Requires API key. Good quality, cloning available.'}
        </p>
      </div>

      <div className="settings-group">
        <label htmlFor="voice-language">Language</label>
        <select
          id="voice-language"
          value={currentLanguage}
          onChange={(e) => onLanguageChange(e.target.value)}
        >
          {languages.map(l => (
            <option key={l.code} value={l.code}>{l.name}</option>
          ))}
        </select>
      </div>

      {currentTTSProvider === 'web_speech' && availableVoices.length > 0 && (
        <div className="settings-group">
          <label htmlFor="voice-selection">Voice</label>
          <select id="voice-selection">
            {availableVoices.map((voice, i) => (
              <option key={i} value={voice.voiceURI}>
                {voice.name} ({voice.lang})
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// CONSENT MODAL
// ============================================================================

export interface ConsentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConsentChange: (consents: Record<string, boolean>) => void;
  currentConsents: Record<string, boolean>;
  requiredConsents: string[];
}

export function ConsentModal({
  isOpen,
  onClose,
  onConsentChange,
  currentConsents,
  requiredConsents,
}: ConsentModalProps) {
  if (!isOpen) return null;

  const consentOptions = [
    { id: 'voice', label: 'Voice Interaction', description: 'Allow microphone access for speech recognition and voice commands', required: requiredConsents.includes('voice') },
    { id: 'camera', label: 'Camera Access', description: 'Allow camera access for video calls and expression analysis', required: requiredConsents.includes('camera') },
    { id: 'expression_analysis', label: 'Facial Expression Analysis', description: 'Analyze facial expressions locally to adapt teaching (opt-in only, privacy-first)', required: requiredConsents.includes('expression_analysis') },
    { id: 'recording', label: 'Session Recording', description: 'Record voice/video sessions for review and improvement', required: requiredConsents.includes('recording') },
    { id: 'ai_training', label: 'AI Training Data', description: 'Allow anonymized interactions to improve AI models', required: requiredConsents.includes('ai_training') },
  ];

  const handleToggle = (id: string, checked: boolean) => {
    onConsentChange({ ...currentConsents, [id]: checked });
  };

  const allRequiredGranted = requiredConsents.every(id => currentConsents[id]);

  return (
    <div className="consent-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="consent-title">
      <div className="consent-modal">
        <header>
          <h2 id="consent-title">Privacy & Consent</h2>
          <button onClick={onClose} className="close-button" aria-label="Close">✕</button>
        </header>

        <div className="consent-content">
          <p>We respect your privacy. Choose which features to enable:</p>

          {consentOptions.map(option => (
            <label key={option.id} className="consent-option">
              <input
                type="checkbox"
                checked={currentConsents[option.id] ?? false}
                onChange={(e) => handleToggle(option.id, e.target.checked)}
                disabled={option.required}
              />
              <div className="consent-info">
                <div className="consent-label">
                  {option.label}
                  {option.required && <span className="required-badge" aria-label="Required">Required</span>}
                </div>
                <p className="consent-description">{option.description}</p>
              </div>
              {option.required && <span className="required-indicator" aria-hidden="true">*</span>}
            </label>
          ))}

          <div className="consent-footer">
            <p className="consent-note">
              You can change these settings anytime in Settings.{' '}
              <a href="/privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a>
            </p>
            <button
              onClick={onClose}
              disabled={!allRequiredGranted}
              className="btn btn-primary"
            >
              {allRequiredGranted ? 'Continue' : 'Please accept required permissions'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}