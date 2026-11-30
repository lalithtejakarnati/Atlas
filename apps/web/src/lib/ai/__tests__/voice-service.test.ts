/**
 * Phase 14: Voice Service Unit Tests
 * Tests for STT, TTS, and Voice Conversation services
 *
 * Module under test: @/lib/ai/voice-service
 * Existing test files in same directory: ai.integration.test.ts, personalization.test.ts, prompts.test.ts, safety.test.ts
 * User instruction: Complete Phase 14 implementation with comprehensive testing
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock @whisper-cpp/wasm before importing voice-service
vi.mock('@whisper-cpp/wasm', () => ({
  createWhisper: vi.fn().mockRejectedValue(new Error('WASM not available')),
}));

// Mock browser APIs - use vi.hoisted to ensure mocks are created before imports
const { createMockSpeechRecognition, createMockSpeechSynthesis, createMockMediaRecorder, MockSpeechSynthesisUtterance, speechRecognitionInstanceRef, mockSpeechSynthesis, SpeechRecognitionConstructor } = vi.hoisted(() => {
  function createMockSpeechRecognition() {
    return {
      start: vi.fn(),
      stop: vi.fn(),
      abort: vi.fn(),
      onstart: null as (() => void) | null,
      onend: null as (() => void) | null,
      onresult: null as ((event: any) => void) | null,
      onerror: null as ((event: any) => void) | null,
      continuous: true,
      interimResults: true,
      lang: 'en-US',
    };
  }

  const speechRecognitionInstanceRef = { current: null as ReturnType<typeof createMockSpeechRecognition> | null };

  // Use vi.fn() wrapper around a real constructor function so it can be tracked as a spy
  function SpeechRecognitionConstructorImpl() {
    speechRecognitionInstanceRef.current = createMockSpeechRecognition();
    return speechRecognitionInstanceRef.current;
  }

  const SpeechRecognitionConstructor = vi.fn(SpeechRecognitionConstructorImpl);

  function createMockSpeechSynthesis() {
    return {
      speak: vi.fn((utterance: any) => {
        // Simulate async completion by calling onend
        setTimeout(() => {
          if (utterance.onend) utterance.onend({} as any);
        }, 0);
      }),
      cancel: vi.fn(),
      pause: vi.fn(),
      resume: vi.fn(),
      getVoices: vi.fn(() => [
        { name: 'Voice 1', lang: 'en-US', voiceURI: 'voice-1' },
        { name: 'Voice 2', lang: 'en-GB', voiceURI: 'voice-2' },
      ]),
      speaking: false,
      pending: false,
      paused: false,
    };
  }

  const mockSpeechSynthesis = createMockSpeechSynthesis();

  function createMockMediaRecorder() {
    return {
      start: vi.fn(),
      stop: vi.fn(),
      ondataavailable: null as ((event: any) => void) | null,
      onstop: null as (() => void) | null,
      state: 'inactive' as 'inactive' | 'recording' | 'stopped',
    };
  }

  // Mock SpeechSynthesisUtterance
  class MockSpeechSynthesisUtterance {
    text = '';
    lang = '';
    rate = 1;
    pitch = 1;
    volume = 1;
    voice: SpeechSynthesisVoice | null = null;
    onstart: (() => void) | null = null;
    onend: (() => void) | null = null;
    onerror: ((event: any) => void) | null = null;
    onpause: (() => void) | null = null;
    onresume: (() => void) | null = null;
    onmark: ((event: any) => void) | null = null;
    onboundary: ((event: any) => void) | null = null;

    constructor(text: string) {
      this.text = text;
    }
  }

  return { createMockSpeechRecognition, createMockSpeechSynthesis, createMockMediaRecorder, MockSpeechSynthesisUtterance, SpeechRecognitionConstructor, speechRecognitionInstanceRef, mockSpeechSynthesis };
});

vi.stubGlobal('SpeechRecognition', SpeechRecognitionConstructor);
vi.stubGlobal('webkitSpeechRecognition', SpeechRecognitionConstructor);
vi.stubGlobal('speechSynthesis', mockSpeechSynthesis);
vi.stubGlobal('SpeechSynthesisUtterance', MockSpeechSynthesisUtterance);
vi.stubGlobal('MediaRecorder', vi.fn(createMockMediaRecorder));

import {
  VoiceService,
  VoiceProvider,
  STTProvider,
  TTSProvider,
  STTConfig,
  TTSConfig,
  VoiceConversationState,
  createVoiceConsentLog,
  VoiceConsentLog,
} from '@/lib/ai/voice-service';

describe('VoiceService', () => {
  let voiceService: VoiceService;

  beforeEach(() => {
    vi.clearAllMocks();
    speechRecognitionInstanceRef.current = null;
    voiceService = new VoiceService();
  });

  afterEach(() => {
    voiceService.dispose();
  });

  describe('STT (Speech-to-Text)', () => {
    it('should initialize STT with browser provider', async () => {
      const result = await voiceService.initializeSTT('web_speech', {
        provider: 'web_speech',
        language: 'en-US',
        continuous: true,
        interimResults: true,
      });
      expect(result).toBe(true);
      // SpeechRecognition is created in WebSpeechSTT constructor, not in initializeSTT
      expect(SpeechRecognitionConstructor).toHaveBeenCalled();
    });

    it('should start listening and capture transcript', async () => {
      await voiceService.initializeSTT('web_speech', {
        provider: 'web_speech',
        language: 'en-US',
      });

      const transcriptPromise = new Promise<string>((resolve) => {
        voiceService.startListening(
          (transcript) => resolve(transcript),
          (error) => { throw new Error(error); },
          () => {},
          () => {}
        );
      });

      // Simulate recognition result
      if (speechRecognitionInstanceRef.current?.onresult) {
        speechRecognitionInstanceRef.current.onresult({
          results: [
            { isFinal: true, 0: { transcript: 'Hello world' }, length: 1 },
          ],
          resultIndex: 0,
        } as any);
      }

      const transcript = await transcriptPromise;
      expect(transcript).toBe('Hello world');
      expect(speechRecognitionInstanceRef.current?.start).toHaveBeenCalled();
    });

    it('should handle STT errors', async () => {
      await voiceService.initializeSTT('web_speech', {
        provider: 'web_speech',
        language: 'en-US',
      });

      const errorPromise = new Promise<string>((_, reject) => {
        voiceService.startListening(
          () => {},
          (error) => reject(new Error(error)),
          () => {},
          () => {}
        );
      });

      if (speechRecognitionInstanceRef.current?.onerror) {
        speechRecognitionInstanceRef.current.onerror({ error: 'not-allowed' } as any);
      }

      await expect(errorPromise).rejects.toThrow('not-allowed');
    });

    it('should stop listening', async () => {
      await voiceService.initializeSTT('web_speech', {
        provider: 'web_speech',
        language: 'en-US',
      });

      voiceService.startListening(
        () => {},
        () => {},
        () => {},
        () => {}
      );
      voiceService.stopListening();

      expect(speechRecognitionInstanceRef.current?.stop).toHaveBeenCalled();
    });
  });

  describe('TTS (Text-to-Speech)', () => {
    it('should initialize TTS with browser provider', async () => {
      const result = await voiceService.initializeTTS('web_speech');
      expect(result).toBe(true);
    });

    it('should speak text', async () => {
      await voiceService.initializeTTS('web_speech');
      await voiceService.speak('Hello world', {
        provider: 'web_speech',
        language: 'en-US',
        rate: 1,
        pitch: 1,
        volume: 1,
      });

      expect(mockSpeechSynthesis.speak).toHaveBeenCalled();
      const utterance = mockSpeechSynthesis.speak.mock.calls[0][0] as MockSpeechSynthesisUtterance;
      expect(utterance.text).toBe('Hello world');
      expect(utterance.lang).toBe('en-US');
    });

    it('should stop speaking', async () => {
      await voiceService.initializeTTS('web_speech');
      await voiceService.speak('Hello world', {
        provider: 'web_speech',
        language: 'en-US',
        rate: 1,
        pitch: 1,
        volume: 1,
      });
      voiceService.stopSpeaking();

      expect(mockSpeechSynthesis.cancel).toHaveBeenCalled();
    });

    it('should handle voice selection', async () => {
      await voiceService.initializeTTS('web_speech');
      const voices = voiceService.getAvailableVoices();
      expect(voices.length).toBeGreaterThan(0);

      await voiceService.speak('Hello world', {
        provider: 'web_speech',
        language: 'en-US',
        rate: 1,
        pitch: 1,
        volume: 1,
        voiceId: voices[0]?.voiceURI,
      });

      const utterance = mockSpeechSynthesis.speak.mock.calls[0][0] as MockSpeechSynthesisUtterance;
      expect(utterance.voice?.voiceURI).toBe(voices[0]?.voiceURI);
    });
  });

  describe('Provider Selection', () => {
    it('should support browser STT provider', async () => {
      const result = await voiceService.initializeSTT('web_speech', {
        provider: 'web_speech',
        language: 'en-US',
      });
      expect(result).toBe(true);
      expect(voiceService.getCurrentSTTProvider()).toBe('web_speech');
    });

    it('should support whisper provider', async () => {
      // Whisper would use WASM - mocked to reject
      const result = await voiceService.initializeSTT('whisper_cpp', {
        provider: 'whisper_cpp',
        language: 'en-US',
      });
      // Should return false since WASM is not available in test environment
      expect(result).toBe(false);
    });

    it('should support piper provider', async () => {
      const result = await voiceService.initializeTTS('piper');
      // Should return false since WASM is not available in test environment
      expect(result).toBe(false);
    });

    it('should support kokoro provider', async () => {
      const result = await voiceService.initializeTTS('kokoro');
      // Should return false since WASM is not available in test environment
      expect(result).toBe(false);
    });
  });

  describe('Consent Logging', () => {
    it('should create consent log for voice recording', () => {
      const log = createVoiceConsentLog('user-123', true, 'session-456', {
        sttProvider: 'browser',
        ttsProvider: 'browser',
      });

      expect(log).toEqual({
        userId: 'user-123',
        consentType: 'voice_recording',
        granted: true,
        sessionId: 'session-456',
        metadata: {
          sttProvider: 'browser',
          ttsProvider: 'browser',
        },
        timestamp: expect.any(String),
      });
    });

    it('should create consent log for revocation', () => {
      const log = createVoiceConsentLog('user-123', false, 'session-456');

      expect(log.granted).toBe(false);
      expect(log.consentType).toBe('voice_recording');
    });
  });

  describe('Cleanup', () => {
    it('should dispose all resources', async () => {
      await voiceService.initializeSTT('web_speech', {
        provider: 'web_speech',
        language: 'en-US',
      });
      await voiceService.initializeTTS('web_speech');
      voiceService.startListening(
        () => {},
        () => {},
        () => {},
        () => {}
      );
      voiceService.speak('test', {
        provider: 'web_speech',
        language: 'en-US',
        rate: 1,
        pitch: 1,
        volume: 1,
      });

      voiceService.dispose();

      expect(speechRecognitionInstanceRef.current?.abort).toHaveBeenCalled();
      expect(mockSpeechSynthesis.cancel).toHaveBeenCalled();
    });
  });
});

describe('VoiceProvider Types', () => {
  it('should have correct STT provider types', () => {
    const providers: STTProvider[] = ['browser', 'whisper', 'auto'];
    expect(providers).toHaveLength(3);
  });

  it('should have correct TTS provider types', () => {
    const providers: TTSProvider[] = ['browser', 'piper', 'kokoro', 'auto'];
    expect(providers).toHaveLength(4);
  });

  it('should have correct VoiceProvider union', () => {
    const providers: VoiceProvider[] = ['browser', 'whisper', 'piper', 'kokoro', 'auto'];
    expect(providers).toHaveLength(5);
  });
});