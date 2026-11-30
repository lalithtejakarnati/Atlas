// Mock for @whisper-cpp/wasm - used in tests
export interface WhisperCppModule {
  createWhisper: (options: { modelUrl: string; wasmUrl: string }) => Promise<WhisperInstance>;
}

export interface WhisperInstance {
  transcribe: (audioData: Float32Array, options?: { language?: string }) => Promise<{
    text: string;
    segments: Array<{ text: string; start: number; end: number }>;
  }>;
  free: () => void;
}

export function createWhisper(_options: { modelUrl: string; wasmUrl: string }): Promise<WhisperInstance> {
  return Promise.reject(new Error('WASM not available in test environment'));
}
