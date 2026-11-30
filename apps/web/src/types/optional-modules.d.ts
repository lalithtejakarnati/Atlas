// Type declarations for optional dependencies used in Phase 14
// These modules are loaded dynamically and may not be installed

// @mediapipe/tasks-vision
declare module '@mediapipe/tasks-vision' {
  export class FaceLandmarker {
    static createFromOptions(vision: any, options: any): Promise<FaceLandmarker>;
    detectForVideo(video: HTMLVideoElement, timestampMs: number): FaceLandmarkerResult;
    close(): void;
  }

  export class FilesetResolver {
    static forVisionTasks(wasmPath: string): Promise<any>;
  }

  export interface FaceLandmarkerOptions {
    baseOptions: {
      modelAssetPath: string;
      delegate: 'CPU' | 'GPU';
    };
    runningMode: 'VIDEO';
    numFaces: number;
    minFaceDetectionConfidence: number;
    minFacePresenceConfidence: number;
    minTrackingConfidence: number;
    outputFaceBlendshapes: boolean;
    outputFacialTransformationMatrixes: boolean;
  }

  export interface FaceLandmarkerResult {
    faceLandmarks: NormalizedLandmark[][];
    faceBlendshapes: FaceBlendshapesCategory[][];
    facialTransformationMatrixes: number[][];
  }

  export interface NormalizedLandmark {
    x: number;
    y: number;
    z: number;
    visibility?: number;
    presence?: number;
  }

  export interface FaceBlendshapesCategory {
    categoryName: string;
    score: number;
  }
}

// @whisper-cpp/wasm
declare module '@whisper-cpp/wasm' {
  export interface WhisperCppModule {
    createWhisper(options: { modelUrl: string; wasmUrl: string }): Promise<WhisperInstance>;
  }

  export interface WhisperInstance {
    transcribe(audioData: Float32Array, options?: { language?: string }): Promise<{
      text: string;
      segments: Array<{ text: string; start: number; end: number }>;
    }>;
    free(): void;
  }

  const module: WhisperCppModule;
  export default module;
}

// piper-tts-wasm
declare module 'piper-tts-wasm' {
  export interface PiperModule {
    createPiper(options: { modelUrl: string; configUrl: string; wasmUrl: string }): Promise<PiperInstance>;
  }

  export interface PiperInstance {
    synthesize(text: string, options?: { speakerId?: number; lengthScale?: number; noiseScale?: number; noiseW?: number }): Promise<Float32Array>;
    free(): void;
    sampleRate: number;
  }

  const module: PiperModule;
  export default module;
}

// kokoro-tts-wasm
declare module 'kokoro-tts-wasm' {
  export interface KokoroModule {
    createKokoro(options: { modelUrl: string; voicesUrl: string; wasmUrl: string }): Promise<KokoroInstance>;
  }

  export interface KokoroInstance {
    synthesize(text: string, voice: string, speed: number): Promise<Float32Array>;
    free(): void;
    sampleRate: number;
    voices: string[];
  }

  const module: KokoroModule;
  export default module;
}