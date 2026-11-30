// Mock for kokoro-tts-wasm - used in tests
export interface KokoroModule {
  createKokoro(options: { modelUrl: string; voicesUrl: string; wasmUrl: string }): Promise<KokoroInstance>;
}

export interface KokoroInstance {
  synthesize(text: string, voice: string, speed: number): Promise<Float32Array>;
  free(): void;
  sampleRate: number;
  voices: string[];
}

export function createKokoro(_options: { modelUrl: string; voicesUrl: string; wasmUrl: string }): Promise<KokoroInstance> {
  return Promise.reject(new Error('WASM not available in test environment'));
}
