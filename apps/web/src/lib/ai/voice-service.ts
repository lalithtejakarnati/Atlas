/**
 * Phase 14: Voice Service
 * Handles STT (Web Speech API, Whisper.cpp) and TTS (Web Speech API, Piper, Kokoro)
 */

import {
  VoiceProvider,
  TTSProvider,
  VoiceSession,
  VoiceMessage,
  STTOptions,
  TTSOptions,
  VoiceConversationState,
  VoiceTurnState,
  VoiceInterruptionMode,
  VoiceUIState,
} from './types';

// Re-export types for consumers
export type {
  VoiceProvider,
  TTSProvider,
  VoiceSession,
  VoiceMessage,
  STTOptions,
  TTSOptions,
  VoiceConversationState,
  VoiceTurnState,
  VoiceInterruptionMode,
  VoiceUIState,
} from './types';

// ============================================================================
// WEB SPEECH API - SPEECH RECOGNITION (STT)
// ============================================================================

// Extend Window interface for SpeechRecognition
interface SpeechRecognitionConstructor {
  new (): SpeechRecognitionInstance;
}

interface WindowWithSpeechRecognition extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

const getWindow = (): WindowWithSpeechRecognition => window as WindowWithSpeechRecognition;

interface SpeechRecognitionInstance {
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: ((ev: Event) => void) | null;
  onend: ((ev: Event) => void) | null;
  onresult: ((ev: SpeechRecognitionEvent) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEvent) => void) | null;
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
}

interface SpeechRecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    isFinal: boolean;
    [index: number]: {
      transcript: string;
      confidence: number;
    };
  }[];
}

interface SpeechRecognitionErrorEvent extends Event {
  error: string;
  message: string;
}

class WebSpeechSTT {
  private recognition: SpeechRecognitionInstance | null = null;
  private onResult: ((transcript: string, isFinal: boolean, confidence: number) => void) | null = null;
  private onError: ((error: string) => void) | null = null;
  private onStart: (() => void) | null = null;
  private onEnd: (() => void) | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      const win = getWindow();
      const SpeechRecognition = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (SpeechRecognition) {
        this.recognition = new SpeechRecognition();
        this.setupRecognition();
      }
    }
  }

  private setupRecognition() {
    if (!this.recognition) return;

    this.recognition.onstart = () => {
      this.onStart?.();
    };

    this.recognition.onend = () => {
      this.onEnd?.();
    };

    this.recognition.onresult = (event: SpeechRecognitionEvent) => {
      const result = event.results[event.resultIndex];
      if (result) {
        const transcript = result[0]?.transcript ?? '';
        const isFinal = result.isFinal;
        const confidence = result[0]?.confidence ?? 0;
        this.onResult?.(transcript, isFinal, confidence);
      }
    };

    this.recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      this.onError?.(event.error);
    };
  }

  configure(options: STTOptions) {
    if (!this.recognition) return false;

    this.recognition.continuous = options.continuous ?? true;
    this.recognition.interimResults = options.interimResults ?? true;
    this.recognition.lang = options.language;
    this.recognition.maxAlternatives = options.maxAlternatives ?? 1;

    return true;
  }

  start() {
    this.recognition?.start();
  }

  stop() {
    this.recognition?.stop();
  }

  abort() {
    this.recognition?.abort();
  }

  isAvailable(): boolean {
    return this.recognition !== null;
  }

  setCallbacks(callbacks: {
    onResult?: (transcript: string, isFinal: boolean, confidence: number) => void;
    onError?: (error: string) => void;
    onStart?: () => void;
    onEnd?: () => void;
  }) {
    this.onResult = callbacks.onResult ?? null;
    this.onError = callbacks.onError ?? null;
    this.onStart = callbacks.onStart ?? null;
    this.onEnd = callbacks.onEnd ?? null;
  }
}

// ============================================================================
// WHISPER.CPP WASM - LOCAL STT
// ============================================================================

interface WhisperCppModule {
  createWhisper: (options: { modelUrl: string; wasmUrl: string }) => Promise<WhisperInstance>;
}

interface WhisperInstance {
  transcribe: (audioData: Float32Array, options?: { language?: string }) => Promise<{
    text: string;
    segments: Array<{ text: string; start: number; end: number }>;
  }>;
  free: () => void;
}

class WhisperCppSTT {
  private instance: WhisperInstance | null = null;
  private loading: boolean = false;
  private modelLoaded: boolean = false;

  async loadModel(modelUrl: string = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny.bin'): Promise<boolean> {
    if (this.modelLoaded) return true;
    if (this.loading) {
      // Wait for existing load
      while (this.loading) {
        await new Promise(r => setTimeout(r, 100));
      }
      return this.modelLoaded;
    }

    this.loading = true;
    try {
      // Dynamic import of whisper.cpp WASM - optional dependency
      // Using function to avoid static analysis by bundlers during tests
      const loadWhisperCpp = async (): Promise<WhisperCppModule | null> => {
        try {
          const module = await import(/* webpackIgnore: true */ '@whisper-cpp/wasm') as unknown as WhisperCppModule;
          return module;
        } catch {
          console.warn('@whisper-cpp/wasm not installed, Whisper.cpp STT unavailable');
          return null;
        }
      };

      const module = await loadWhisperCpp();
      if (!module) return false;

      this.instance = await module.createWhisper({
        modelUrl,
        wasmUrl: 'https://cdn.jsdelivr.net/npm/@whisper-cpp/wasm@0.2.0/dist/whisper.wasm',
      });
      this.modelLoaded = true;
      return true;
    } catch (err) {
      console.error('Failed to load Whisper.cpp:', err);
      this.modelLoaded = false;
      return false;
    } finally {
      this.loading = false;
    }
  }

  async transcribe(audioData: Float32Array, language?: string): Promise<{ text: string; confidence: number }> {
    if (!this.instance || !this.modelLoaded) {
      throw new Error('Whisper.cpp not loaded');
    }

    try {
      const result = await this.instance.transcribe(audioData, { language });
      // Calculate average confidence from segments
      const avgConfidence = result.segments.length > 0
        ? result.segments.reduce((sum, s) => sum + 1, 0) / result.segments.length  // Whisper doesn't give confidence, assume high
        : 0;

      return {
        text: result.text.trim(),
        confidence: avgConfidence,
      };
    } catch (err) {
      throw new Error(`Transcription failed: ${err instanceof Error ? err.message : 'Unknown error'}`, { cause: err });
    }
  }

  isLoaded(): boolean {
    return this.modelLoaded;
  }

  free() {
    this.instance?.free();
    this.instance = null;
    this.modelLoaded = false;
  }
}

// ============================================================================
// WEB SPEECH API - SPEECH SYNTHESIS (TTS)
// ============================================================================

class WebSpeechTTS {
  private synthesis: SpeechSynthesis | null = null;
  private voices: SpeechSynthesisVoice[] = [];
  private currentUtterance: SpeechSynthesisUtterance | null = null;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.synthesis = window.speechSynthesis;
      this.loadVoices();
    }
  }

  private loadVoices() {
    if (!this.synthesis) return;
    this.voices = this.synthesis.getVoices();
    if (this.voices.length === 0) {
      this.synthesis.onvoiceschanged = () => {
        this.voices = this.synthesis!.getVoices();
      };
    }
  }

  getVoices(): SpeechSynthesisVoice[] {
    return this.voices;
  }

  speak(text: string, options: TTSOptions): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.synthesis) {
        reject(new Error('Speech synthesis not available'));
        return;
      }

      // Cancel any ongoing speech
      this.synthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = options.language;
      utterance.rate = options.rate ?? 1;
      utterance.pitch = options.pitch ?? 1;
      utterance.volume = options.volume ?? 1;

      // Find matching voice
      if (options.voiceId) {
        const voice = this.voices.find(v => v.name === options.voiceId || v.voiceURI === options.voiceId);
        if (voice) utterance.voice = voice;
      }

      utterance.onend = () => {
        this.currentUtterance = null;
        resolve();
      };

      utterance.onerror = (event) => {
        this.currentUtterance = null;
        reject(new Error(`Speech synthesis error: ${event.error}`));
      };

      this.currentUtterance = utterance;
      this.synthesis.speak(utterance);
    });
  }

  stop() {
    this.synthesis?.cancel();
    this.currentUtterance = null;
  }

  pause() {
    this.synthesis?.pause();
  }

  resume() {
    this.synthesis?.resume();
  }

  isSpeaking(): boolean {
    return this.synthesis?.speaking ?? false;
  }

  isAvailable(): boolean {
    return this.synthesis !== null;
  }
}

// ============================================================================
// PIPER TTS - LOCAL TTS (WASM)
// ============================================================================

interface PiperModule {
  createPiper: (options: { modelUrl: string; configUrl: string; wasmUrl: string }) => Promise<PiperInstance>;
}

interface PiperInstance {
  synthesize: (text: string, options?: { speakerId?: number; lengthScale?: number; noiseScale?: number; noiseW?: number }) => Promise<Float32Array>;
  free: () => void;
  sampleRate: number;
}

class PiperTTS {
  private instance: PiperInstance | null = null;
  private loading: boolean = false;
  private modelLoaded: boolean = false;
  private audioContext: AudioContext | null = null;

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    return new AudioContextClass();
  }

  async loadModel(
    modelUrl: string = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/lessac/low/en_US-lessac-low.onnx',
    configUrl: string = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/lessac/low/en_US-lessac-low.onnx.json'
  ): Promise<boolean> {
    if (this.modelLoaded) return true;
    if (this.loading) {
      while (this.loading) {
        await new Promise(r => setTimeout(r, 100));
      }
      return this.modelLoaded;
    }

    this.loading = true;
    try {
      // Dynamic import of piper-tts-wasm - optional dependency
      // Using function to avoid static analysis by bundlers during tests
      const loadPiperTTS = async (): Promise<PiperModule | null> => {
        try {
          const module = await import(/* webpackIgnore: true */ 'piper-tts-wasm') as unknown as PiperModule;
          return module;
        } catch {
          console.warn('piper-tts-wasm not installed, Piper TTS unavailable');
          return null;
        }
      };

      const module = await loadPiperTTS();
      if (!module) return false;

      this.instance = await module.createPiper({
        modelUrl,
        configUrl,
        wasmUrl: 'https://cdn.jsdelivr.net/npm/piper-tts-wasm@0.2.0/dist/piper.wasm',
      });
      this.audioContext = this.getAudioContext();
      this.modelLoaded = true;
      return true;
    } catch (err) {
      console.error('Failed to load Piper TTS:', err);
      this.modelLoaded = false;
      return false;
    } finally {
      this.loading = false;
    }
  }

  async speak(text: string, options: TTSOptions): Promise<void> {
    if (!this.instance || !this.modelLoaded || !this.audioContext) {
      throw new Error('Piper TTS not loaded');
    }

    try {
      const audioData = await this.instance.synthesize(text, {
        speakerId: 0,
        lengthScale: options.rate ? 1 / options.rate : 1,
      });

      // Play audio - cast to Float32Array<ArrayBuffer> for compatibility
      const audioDataTyped = audioData as Float32Array<ArrayBuffer>;
      const audioBuffer = this.audioContext.createBuffer(1, audioDataTyped.length, this.instance.sampleRate);
      audioBuffer.copyToChannel(audioDataTyped, 0);
      const source = this.audioContext.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(this.audioContext.destination);
      source.start(0);

      // Wait for playback to complete
      await new Promise<void>((resolve) => {
        source.onended = () => resolve();
      });
    } catch (err) {
      throw new Error(`Piper synthesis failed: ${err instanceof Error ? err.message : 'Unknown error'}`, { cause: err });
    }
  }

  stop() {
    // Piper doesn't have easy stop, would need to track source
  }

  isLoaded(): boolean {
    return this.modelLoaded;
  }

  free() {
    this.instance?.free();
    this.instance = null;
    this.modelLoaded = false;
    this.audioContext?.close();
    this.audioContext = null;
  }
}

// ============================================================================
// KOKORO TTS - LOCAL TTS (ONNX WASM)
// ============================================================================

interface KokoroModule {
  createKokoro: (options: { modelUrl: string; voicesUrl: string; wasmUrl: string }) => Promise<KokoroInstance>;
}

interface KokoroInstance {
  synthesize: (text: string, voice: string, speed: number) => Promise<Float32Array>;
  free: () => void;
  sampleRate: number;
  voices: string[];
}

class KokoroTTS {
  private instance: KokoroInstance | null = null;
  private loading: boolean = false;
  private modelLoaded: boolean = false;
  private audioContext: AudioContext | null = null;

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    return new AudioContextClass();
  }

  async loadModel(
    modelUrl: string = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx',
    voicesUrl: string = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin'
  ): Promise<boolean> {
    if (this.modelLoaded) return true;
    if (this.loading) {
      while (this.loading) {
        await new Promise(r => setTimeout(r, 100));
      }
      return this.modelLoaded;
    }

    this.loading = true;
    try {
      // Dynamic import of kokoro-tts-wasm - optional dependency
      // Using function to avoid static analysis by bundlers during tests
      const loadKokoroTTS = async (): Promise<KokoroModule | null> => {
        try {
          const module = await import(/* webpackIgnore: true */ 'kokoro-tts-wasm') as unknown as KokoroModule;
          return module;
        } catch {
          console.warn('kokoro-tts-wasm not installed, Kokoro TTS unavailable');
          return null;
        }
      };

      const module = await loadKokoroTTS();
      if (!module) return false;

      this.instance = await module.createKokoro({
        modelUrl,
        voicesUrl,
        wasmUrl: 'https://cdn.jsdelivr.net/npm/kokoro-tts-wasm@0.2.0/dist/kokoro.wasm',
      });
      this.audioContext = this.getAudioContext();
      this.modelLoaded = true;
      return true;
    } catch (err) {
      console.error('Failed to load Kokoro TTS:', err);
      this.modelLoaded = false;
      return false;
    } finally {
      this.loading = false;
    }
  }

  async speak(text: string, options: TTSOptions): Promise<void> {
    if (!this.instance || !this.modelLoaded || !this.audioContext) {
      throw new Error('Kokoro TTS not loaded');
    }

    const voice = options.voiceId || 'af_heart'; // Default voice

    try {
      const audioData = await this.instance.synthesize(text, voice, options.rate ?? 1);

      // Cast to Float32Array<ArrayBuffer> for compatibility
      const audioDataTyped = audioData as Float32Array<ArrayBuffer>;
      const audioBuffer = this.audioContext.createBuffer(1, audioDataTyped.length, this.instance.sampleRate);
      audioBuffer.copyToChannel(audioDataTyped, 0);
      const source = this.audioContext.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(this.audioContext.destination);
      source.start(0);

      await new Promise<void>((resolve) => {
        source.onended = () => resolve();
      });
    } catch (err) {
      throw new Error(`Kokoro synthesis failed: ${err instanceof Error ? err.message : 'Unknown error'}`, { cause: err });
    }
  }

  getVoices(): string[] {
    return this.instance?.voices ?? [];
  }

  isLoaded(): boolean {
    return this.modelLoaded;
  }

  free() {
    this.instance?.free();
    this.instance = null;
    this.modelLoaded = false;
    this.audioContext?.close();
    this.audioContext = null;
  }
}

// ============================================================================
// VOICE SERVICE FACTORY
// ============================================================================

export class VoiceService {
  private webSpeechSTT = new WebSpeechSTT();
  private whisperSTT = new WhisperCppSTT();
  private webSpeechTTS = new WebSpeechTTS();
  private piperTTS = new PiperTTS();
  private kokoroTTS = new KokoroTTS();

  private currentSTTProvider: VoiceProvider = 'web_speech';
  private currentTTSProvider: TTSProvider = 'web_speech';

  // Getters for availability
  getSTTProviders(): VoiceProvider[] {
    const providers: VoiceProvider[] = ['web_speech'];
    if (this.whisperSTT.isLoaded()) providers.push('whisper_cpp');
    return providers;
  }

  getTTSProviders(): TTSProvider[] {
    const providers: TTSProvider[] = ['web_speech'];
    if (this.piperTTS.isLoaded()) providers.push('piper');
    if (this.kokoroTTS.isLoaded()) providers.push('kokoro');
    return providers;
  }

  // STT Methods
  async initializeSTT(provider: VoiceProvider, options?: STTOptions): Promise<boolean> {
    this.currentSTTProvider = provider;

    switch (provider) {
      case 'web_speech':
        return this.webSpeechSTT.isAvailable() && this.webSpeechSTT.configure(options ?? { provider: 'web_speech', language: 'en-US' });
      case 'whisper_cpp':
        return await this.whisperSTT.loadModel();
      case 'openai_whisper':
      case 'deepgram':
        // Would need API keys - return true if keys available
        return false;
      default:
        return false;
    }
  }

  startListening(
    onResult: (transcript: string, isFinal: boolean, confidence: number) => void,
    onError: (error: string) => void,
    onStart: () => void,
    onEnd: () => void
  ) {
    this.webSpeechSTT.setCallbacks({ onResult, onError, onStart, onEnd });
    this.webSpeechSTT.start();
  }

  stopListening() {
    this.webSpeechSTT.stop();
  }

  abortListening() {
    this.webSpeechSTT.abort();
  }

  async transcribeWithWhisper(audioData: Float32Array, language?: string): Promise<{ text: string; confidence: number }> {
    return this.whisperSTT.transcribe(audioData, language);
  }

  getCurrentSTTProvider(): VoiceProvider {
    return this.currentSTTProvider;
  }

  // TTS Methods
  async initializeTTS(provider: TTSProvider): Promise<boolean> {
    this.currentTTSProvider = provider;

    switch (provider) {
      case 'web_speech':
        return this.webSpeechTTS.isAvailable();
      case 'piper':
        return await this.piperTTS.loadModel();
      case 'kokoro':
        return await this.kokoroTTS.loadModel();
      case 'elevenlabs':
      case 'playht':
        // Would need API keys
        return false;
      default:
        return false;
    }
  }

  async speak(text: string, options: TTSOptions): Promise<void> {
    switch (this.currentTTSProvider) {
      case 'web_speech':
        return this.webSpeechTTS.speak(text, options);
      case 'piper':
        return this.piperTTS.speak(text, options);
      case 'kokoro':
        return this.kokoroTTS.speak(text, options);
      default:
        return this.webSpeechTTS.speak(text, options);
    }
  }

  stopSpeaking() {
    this.webSpeechTTS.stop();
    // Piper/Kokoro would need source tracking
  }

  pauseSpeaking() {
    this.webSpeechTTS.pause();
  }

  resumeSpeaking() {
    this.webSpeechTTS.resume();
  }

  isSpeaking(): boolean {
    return this.webSpeechTTS.isSpeaking();
  }

  getCurrentTTSProvider(): TTSProvider {
    return this.currentTTSProvider;
  }

  getAvailableVoices(): SpeechSynthesisVoice[] {
    return this.webSpeechTTS.getVoices();
  }

  getPiperVoices(): string[] {
    return [];
  }

  getKokoroVoices(): string[] {
    return this.kokoroTTS.getVoices();
  }

  // Cleanup
  dispose() {
    this.webSpeechSTT.abort();
    this.whisperSTT.free();
    this.webSpeechTTS.stop();
    this.piperTTS.free();
    this.kokoroTTS.free();
  }
}

// Singleton instance
export const voiceService = new VoiceService();

// ============================================================================
// AUDIO UTILITIES
// ============================================================================

export async function getUserMedia(constraints: MediaStreamConstraints = { audio: true }): Promise<MediaStream | null> {
  try {
    return await navigator.mediaDevices.getUserMedia(constraints);
  } catch (err) {
    console.error('Failed to get user media:', err);
    return null;
  }
}

export function createAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
  return new AudioContextClass();
}

export function createAnalyserNode(audioContext: AudioContext, mediaStream: MediaStream): AnalyserNode {
  const source = audioContext.createMediaStreamSource(mediaStream);
  const analyser = audioContext.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.8;
  source.connect(analyser);
  return analyser;
}

export function getMicLevel(analyser: AnalyserNode): number {
  const dataArray = new Uint8Array(analyser.frequencyBinCount);
  analyser.getByteFrequencyData(dataArray);
  const sum = dataArray.reduce((a, b) => a + b, 0);
  return sum / (dataArray.length * 255); // Normalize to 0-1
}

export async function recordAudio(
  mediaStream: MediaStream,
  durationMs: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const mediaRecorder = new MediaRecorder(mediaStream);
    const chunks: Blob[] = [];

    mediaRecorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        chunks.push(event.data);
      }
    };

    mediaRecorder.onstop = () => {
      const blob = new Blob(chunks, { type: 'audio/webm' });
      resolve(blob);
    };

    mediaRecorder.onerror = (event) => {
      reject(new Error(`Recording failed: ${event}`));
    };

    mediaRecorder.start();
    setTimeout(() => mediaRecorder.stop(), durationMs);
  });
}

export function audioBlobToFloat32Array(blob: Blob): Promise<Float32Array> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async () => {
      let audioContext: AudioContext | null = null;
      try {
        const arrayBuffer = reader.result as ArrayBuffer;
        audioContext = createAudioContext();
        if (!audioContext) {
          reject(new Error('AudioContext not available'));
          return;
        }
        const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
        const channelData = audioBuffer.getChannelData(0);
        resolve(new Float32Array(channelData));
      } catch (err) {
        reject(err);
      } finally {
        // Close AudioContext to prevent resource leak
        if (audioContext && audioContext.state !== 'closed') {
          await audioContext.close().catch(() => {});
        }
      }
    };
    reader.onerror = () => reject(new Error('Failed to read blob'));
    reader.readAsArrayBuffer(blob);
  });
}

// ============================================================================
// VOICE CONVERSATION MANAGER
// ============================================================================

export class VoiceConversationManager {
  private state: VoiceConversationState;
  private voiceService: VoiceService;
  private onStateChange: ((state: VoiceConversationState) => void) | null = null;
  private onUserTranscript: ((transcript: string, isFinal: boolean) => void) | null = null;
  private onAssistantResponse: ((text: string) => void) | null = null;
  private abortController: AbortController | null = null;

  constructor(sessionId: string, voiceService: VoiceService) {
    this.voiceService = voiceService;
    this.state = {
      sessionId,
      turnState: 'idle',
      currentUserTranscript: '',
      currentAssistantText: '',
      interruptionMode: 'barge_in',
      isMuted: false,
      volume: 1,
    };
  }

  setCallbacks(callbacks: {
    onStateChange?: (state: VoiceConversationState) => void;
    onUserTranscript?: (transcript: string, isFinal: boolean) => void;
    onAssistantResponse?: (text: string) => void;
  }) {
    this.onStateChange = callbacks.onStateChange ?? null;
    this.onUserTranscript = callbacks.onUserTranscript ?? null;
    this.onAssistantResponse = callbacks.onAssistantResponse ?? null;
  }

  getState(): VoiceConversationState {
    return { ...this.state };
  }

  private updateState(partial: Partial<VoiceConversationState>) {
    this.state = { ...this.state, ...partial };
    this.onStateChange?.(this.state);
  }

  async startSession(sttProvider: VoiceProvider, ttsProvider: TTSProvider, language: string): Promise<boolean> {
    const sttReady = await this.voiceService.initializeSTT(sttProvider, { provider: sttProvider, language });
    const ttsReady = await this.voiceService.initializeTTS(ttsProvider);

    if (!sttReady || !ttsReady) {
      return false;
    }

    this.updateState({ turnState: 'idle' });
    return true;
  }

  async startListening() {
    if (this.state.turnState !== 'idle' && this.state.turnState !== 'speaking') return;

    this.updateState({ turnState: 'listening', currentUserTranscript: '' });

    this.voiceService.startListening(
      (transcript, isFinal, confidence) => {
        this.updateState({ currentUserTranscript: transcript });
        this.onUserTranscript?.(transcript, isFinal);

        if (isFinal && transcript.trim()) {
          this.updateState({ turnState: 'processing', lastUserSpeechAt: new Date().toISOString() });
          this.voiceService.stopListening();
        }
      },
      (error) => {
        console.error('STT error:', error);
        this.updateState({ turnState: 'idle' });
      },
      () => {
        this.updateState({ turnState: 'listening' });
      },
      () => {
        if (this.state.turnState === 'listening') {
          this.updateState({ turnState: 'idle' });
        }
      }
    );
  }

  stopListening() {
    this.voiceService.stopListening();
    if (this.state.turnState === 'listening') {
      this.updateState({ turnState: 'idle' });
    }
  }

  async speakResponse(text: string, options: TTSOptions) {
    if (this.state.isMuted) return;

    this.updateState({
      turnState: 'speaking',
      currentAssistantText: text,
      lastAssistantSpeechAt: new Date().toISOString(),
    });

    this.onAssistantResponse?.(text);

    try {
      await this.voiceService.speak(text, options);
    } catch (err) {
      console.error('TTS error:', err);
    } finally {
      this.updateState({ turnState: 'idle', currentAssistantText: '' });
    }
  }

  interrupt() {
    // Barge-in: stop TTS immediately and start listening
    this.voiceService.stopSpeaking();
    this.updateState({ turnState: 'listening', pendingInterruption: true });
    this.startListening();
  }

  setInterruptionMode(mode: VoiceInterruptionMode) {
    this.updateState({ interruptionMode: mode });
  }

  setMuted(muted: boolean) {
    this.updateState({ isMuted: muted });
    if (muted) {
      this.voiceService.stopSpeaking();
    }
  }

  setVolume(volume: number) {
    this.updateState({ volume: Math.max(0, Math.min(1, volume)) });
  }

  async endSession() {
    this.voiceService.stopListening();
    this.voiceService.stopSpeaking();
    this.updateState({ turnState: 'idle' });
  }
}

// ============================================================================
// CONSENT LOGGING
// ============================================================================

export interface VoiceConsentLog {
  userId: string;
  consentType: 'voice_recording';
  granted: boolean;
  sessionId?: string;
  metadata?: Record<string, unknown>;
  timestamp: string;
}

export function createVoiceConsentLog(
  userId: string,
  granted: boolean,
  sessionId?: string,
  metadata?: Record<string, unknown>
): VoiceConsentLog {
  return {
    userId,
    consentType: 'voice_recording',
    granted,
    sessionId,
    metadata,
    timestamp: new Date().toISOString(),
  };
}