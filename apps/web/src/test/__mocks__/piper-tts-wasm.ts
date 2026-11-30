// Mock for piper-tts-wasm - used in tests
export interface PiperModule {
  createPiper(options: { modelUrl: string; configUrl: string; wasmUrl: string }): Promise<PiperInstance>;
}

export interface PiperInstance {
  synthesize(text: string, options?: { speakerId?: number; lengthScale?: number; noiseScale?: number; noiseW?: number }): Promise<Float32Array>;
  free(): void;
  sampleRate: number;
}

export function createPiper(_options: { modelUrl: string; configUrl: string; wasmUrl: string }): Promise<PiperInstance> {
  return Promise.reject(new Error('WASM not available in test environment'));
}
