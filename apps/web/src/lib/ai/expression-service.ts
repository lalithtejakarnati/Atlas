/**
 * Phase 14: Expression Analysis Service
 * Local-only facial expression analysis using MediaPipe Face Landmarker
 * Privacy-first: all processing happens in-browser, no data leaves the client
 */

import {
  useEffect,
  useRef,
  useState,
  useCallback,
} from 'react';

import {
  ExpressionAnalysisConfig,
  AffectSignal,
  FaceConsentLog,
  ConsentStatus,
} from './types';

// Re-export types for consumers
export type { ExpressionAnalysisConfig, AffectSignal, FaceConsentLog } from './types';

// MediaPipe types (declared for TypeScript)
interface FaceLandmarker {
  detectForVideo: (video: HTMLVideoElement, timestampMs: number) => FaceLandmarkerResult;
  close: () => void;
}

interface FaceLandmarkerResult {
  faceLandmarks: NormalizedLandmark[][];
  faceBlendshapes: FaceBlendshapesCategory[][];
  facialTransformationMatrixes: number[][];
}

interface NormalizedLandmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
  presence?: number;
}

interface FaceBlendshapesCategory {
  categoryName: string;
  score: number;
}

interface FaceLandmarkerOptions {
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

// ============================================================================
// EXPRESSION ANALYSIS SERVICE
// ============================================================================

export class ExpressionAnalysisService {
  private faceLandmarker: FaceLandmarker | null = null;
  private config: ExpressionAnalysisConfig;
  private videoElement: HTMLVideoElement | null = null;
  private canvasElement: HTMLCanvasElement | null = null;
  private animationFrameId: number | null = null;
  private lastTimestamp: number = 0;
  private sampleInterval: number = 100; // ms between samples
  private onSignal: ((signal: AffectSignal) => void) | null = null;
  private onError: ((error: Error) => void) | null = null;
  private isRunning: boolean = false;
  private consentGiven: boolean = false;

  // Test/mock mode for E2E testing
  private static mockMode: boolean = false;
  private static mockSignals: AffectSignal = {
    attention: 0.8,
    engagement: 0.7,
    confusion: 0.1,
    frustration: 0.05,
    satisfaction: 0.6,
    quality: 0.9,
    timestamp: Date.now(),
    sessionId: 'mock-session',
    userId: 'mock-user',
    source: 'mock',
  };

  static enableMockMode(enabled: boolean, mockSignals?: Partial<AffectSignal>): void {
    ExpressionAnalysisService.mockMode = enabled;
    if (mockSignals) {
      ExpressionAnalysisService.mockSignals = {
        ...ExpressionAnalysisService.mockSignals,
        ...mockSignals,
      } as AffectSignal;
    }
  }

  static isMockMode(): boolean {
    return ExpressionAnalysisService.mockMode;
  }

  // Landmark indices for specific features
  private readonly LANDMARK_INDICES = {
    // Eyes
    leftEye: [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246],
    rightEye: [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398],
    // Eyebrows
    leftEyebrow: [70, 63, 105, 66, 107, 55, 65, 52, 53, 46],
    rightEyebrow: [336, 296, 334, 293, 300, 276, 283, 282, 295, 285],
    // Mouth
    mouth: [61, 84, 17, 314, 405, 320, 307, 375, 321, 308, 324, 318],
    // Nose
    nose: [1, 2, 5, 4, 6, 19, 20, 94, 125, 141, 235, 236, 3, 51, 48, 115, 131, 134, 102, 49, 220, 305, 281, 360, 279],
    // Face oval
    faceOval: [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109],
  };

  constructor(config: Partial<ExpressionAnalysisConfig> = {}) {
    this.config = {
      enabled: config.enabled ?? false,
      model: config.model ?? 'mediapipe_face_mesh',
      sampleRateHz: config.sampleRateHz ?? 10,
      landmarksToTrack: config.landmarksToTrack ?? [
        ...this.LANDMARK_INDICES.leftEye,
        ...this.LANDMARK_INDICES.rightEye,
        ...this.LANDMARK_INDICES.leftEyebrow,
        ...this.LANDMARK_INDICES.rightEyebrow,
        ...this.LANDMARK_INDICES.mouth,
      ],
      derivedSignals: config.derivedSignals ?? ['attention', 'engagement', 'confusion', 'frustration', 'satisfaction'],
      privacyMode: config.privacyMode ?? 'strict',
      consentRequired: config.consentRequired ?? true,
      dataRetentionMs: config.dataRetentionMs ?? 5000, // 5 seconds default
    };
  }

  // ============================================================================
  // INITIALIZATION
  // ============================================================================

  async initialize(videoElement: HTMLVideoElement): Promise<boolean> {
    if (this.config.enabled === false) {
      return false;
    }

    if (this.config.consentRequired && !this.consentGiven) {
      throw new Error('Consent required for expression analysis');
    }

    this.videoElement = videoElement;

    // Mock mode for E2E testing - skip MediaPipe initialization
    if (ExpressionAnalysisService.mockMode) {
      this.faceLandmarker = this.createMockFaceLandmarker();
      return true;
    }

    try {
      if (this.config.model === 'mediapipe_face_mesh') {
        await this.loadMediaPipeFaceMesh();
      }
      // Other models would be added here
      return this.faceLandmarker !== null;
    } catch (err) {
      this.onError?.(err instanceof Error ? err : new Error('Failed to initialize expression analysis'));
      return false;
    }
  }

  private createMockFaceLandmarker(): FaceLandmarker {
    return {
      detectForVideo: (_video: HTMLVideoElement, timestampMs: number) => {
        return {
          faceLandmarks: [[
            // Mock landmarks - minimal set for signal extraction
            { x: 0.5, y: 0.5, z: 0, visibility: 1, presence: 1 },
            ...Array.from({ length: 467 }, (_, i) => ({ x: 0.5 + Math.random() * 0.01, y: 0.5 + Math.random() * 0.01, z: 0, visibility: 1, presence: 1 }))
          ]],
          faceBlendshapes: [[
            { categoryName: 'eyeBlinkLeft', score: 0.1 },
            { categoryName: 'eyeBlinkRight', score: 0.1 },
            { categoryName: 'eyeLookDownLeft', score: 0.1 },
            { categoryName: 'eyeLookDownRight', score: 0.1 },
            { categoryName: 'eyeLookUpLeft', score: 0.1 },
            { categoryName: 'eyeLookUpRight', score: 0.1 },
            { categoryName: 'eyeLookInLeft', score: 0.1 },
            { categoryName: 'eyeLookInRight', score: 0.1 },
            { categoryName: 'eyeLookOutLeft', score: 0.1 },
            { categoryName: 'eyeLookOutRight', score: 0.1 },
            { categoryName: 'browInnerUp', score: 0.3 },
            { categoryName: 'browOuterUpLeft', score: 0.2 },
            { categoryName: 'browOuterUpRight', score: 0.2 },
            { categoryName: 'browDownLeft', score: 0.1 },
            { categoryName: 'browDownRight', score: 0.1 },
            { categoryName: 'mouthSmileLeft', score: 0.6 },
            { categoryName: 'mouthSmileRight', score: 0.6 },
            { categoryName: 'mouthOpen', score: 0.2 },
            { categoryName: 'mouthPressLeft', score: 0.05 },
            { categoryName: 'mouthPressRight', score: 0.05 },
            { categoryName: 'mouthDimple', score: 0.1 },
            { categoryName: 'eyeSquintLeft', score: 0.1 },
            { categoryName: 'eyeSquintRight', score: 0.1 },
            { categoryName: 'jawLeft', score: 0.05 },
            { categoryName: 'jawRight', score: 0.05 },
          ]],
          facialTransformationMatrixes: [],
        };
      },
      close: () => {},
    };
  }

  private async loadMediaPipeFaceMesh(): Promise<void> {
    // Dynamic import of MediaPipe Face Landmarker
    const { FaceLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');

    const vision = await FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22/wasm'
    );

    this.faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
        delegate: 'GPU',
      },
      runningMode: 'VIDEO',
      numFaces: 1,
      minFaceDetectionConfidence: 0.5,
      minFacePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
      outputFaceBlendshapes: true,
      outputFacialTransformationMatrixes: true,
    });
  }

  // ============================================================================
  // CONSENT MANAGEMENT
  // ============================================================================

  setConsent(given: boolean): void {
    this.consentGiven = given;
    if (!given) {
      this.stop();
    }
  }

  getConsent(): boolean {
    return this.consentGiven;
  }

  async requestConsent(): Promise<boolean> {
    // This would show a consent UI - for now return the current state
    return this.consentGiven;
  }

  // ============================================================================
  // ANALYSIS LOOP
  // ============================================================================

  start(onSignal: (signal: AffectSignal) => void, onError?: (error: Error) => void): void {
    if (!this.faceLandmarker || !this.videoElement || this.isRunning) {
      return;
    }

    if (this.config.consentRequired && !this.consentGiven) {
      onError?.(new Error('Consent not given for expression analysis'));
      return;
    }

    this.onSignal = onSignal;
    this.onError = onError ?? null;
    this.isRunning = true;
    this.lastTimestamp = 0;
    this.sampleInterval = 1000 / this.config.sampleRateHz;
    this.processFrame();
  }

  stop(): void {
    this.isRunning = false;
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    this.onSignal = null;
    this.onError = null;
  }

  private processFrame = (): void => {
    if (!this.isRunning || !this.faceLandmarker || !this.videoElement) {
      return;
    }

    const now = performance.now();

    // Throttle to sample rate
    if (now - this.lastTimestamp < this.sampleInterval) {
      this.animationFrameId = requestAnimationFrame(this.processFrame);
      return;
    }

    this.lastTimestamp = now;

    try {
      const result = this.faceLandmarker.detectForVideo(this.videoElement, now);
      const signal = this.extractSignals(result, now);

      if (signal) {
        this.onSignal?.(signal);
      }
    } catch (err) {
      this.onError?.(err instanceof Error ? err : new Error('Frame processing failed'));
    }

    if (this.isRunning) {
      this.animationFrameId = requestAnimationFrame(this.processFrame);
    }
  };

  // ============================================================================
  // SIGNAL EXTRACTION
  // ============================================================================

  private extractSignals(result: FaceLandmarkerResult, timestamp: number): AffectSignal | null {
    if (!result.faceLandmarks || result.faceLandmarks.length === 0) {
      return null;
    }

    const landmarks = result.faceLandmarks[0];
    const blendshapes = result.faceBlendshapes?.[0] ?? [];

    // Convert landmarks to array format
    const landmarkArray = landmarks.map(lm => [lm.x, lm.y, lm.z]);

    // Extract derived signals from blendshapes and landmarks
    const signals = this.computeDerivedSignals(landmarks, blendshapes);

    // Quality based on detection confidence
    const quality = result.faceLandmarks.length > 0 ? 1 : 0;

    const signal: AffectSignal = {
      timestamp,
      sessionId: '', // Will be filled by caller
      userId: '',    // Will be filled by caller
      landmarks: this.config.privacyMode === 'strict' ? undefined : landmarkArray,
      ...signals,
      quality,
      source: 'mediapipe',
    };

    return signal;
  }

  private computeDerivedSignals(
    landmarks: NormalizedLandmark[],
    blendshapes: FaceBlendshapesCategory[]
  ): Partial<AffectSignal> {
    const signals: Partial<AffectSignal> = {};

    // Helper to get blendshape score
    const getBlendshape = (name: string): number => {
      const bs = blendshapes.find(b => b.categoryName === name);
      return bs?.score ?? 0;
    };

    // Attention: based on eye openness and gaze direction
    if (this.config.derivedSignals.includes('attention')) {
      const leftEyeOpen = getBlendshape('eyeLookDownLeft') + getBlendshape('eyeLookUpLeft') +
                          getBlendshape('eyeLookInLeft') + getBlendshape('eyeLookOutLeft');
      const rightEyeOpen = getBlendshape('eyeLookDownRight') + getBlendshape('eyeLookUpRight') +
                           getBlendshape('eyeLookInRight') + getBlendshape('eyeLookOutRight');
      // Also check eye blink
      const leftBlink = getBlendshape('eyeBlinkLeft');
      const rightBlink = getBlendshape('eyeBlinkRight');
      const avgBlink = (leftBlink + rightBlink) / 2;

      // High attention = eyes open, not blinking excessively, looking forward
      signals.attention = Math.max(0, 1 - avgBlink - Math.abs(leftEyeOpen - rightEyeOpen) * 0.5);
    }

    // Engagement: combination of attention, head pose stability, brow activity
    if (this.config.derivedSignals.includes('engagement')) {
      const browInnerUp = (getBlendshape('browInnerUp') + getBlendshape('browOuterUpLeft') + getBlendshape('browOuterUpRight')) / 3;
      const attention = signals.attention ?? 0.5;
      // Engagement = attention + brow activity (interest)
      signals.engagement = Math.min(1, attention * 0.7 + browInnerUp * 0.3);
    }

    // Confusion: brow furrow, head tilt, asymmetric expressions
    if (this.config.derivedSignals.includes('confusion')) {
      const browDownLeft = getBlendshape('browDownLeft');
      const browDownRight = getBlendshape('browDownRight');
      const mouthDimple = getBlendshape('mouthDimple');
      const eyeSquint = (getBlendshape('eyeSquintLeft') + getBlendshape('eyeSquintRight')) / 2;

      signals.confusion = Math.min(1, (browDownLeft + browDownRight) / 2 * 0.5 + eyeSquint * 0.3 + mouthDimple * 0.2);
    }

    // Frustration: brow down, lips press, jaw clench
    if (this.config.derivedSignals.includes('frustration')) {
      const browDown = (getBlendshape('browDownLeft') + getBlendshape('browDownRight')) / 2;
      const lipsPress = getBlendshape('mouthPressLeft') + getBlendshape('mouthPressRight');
      const jawClench = getBlendshape('jawLeft') + getBlendshape('jawRight');

      signals.frustration = Math.min(1, browDown * 0.4 + lipsPress * 0.3 + jawClench * 0.3);
    }

    // Satisfaction: smile, relaxed brows, open posture
    if (this.config.derivedSignals.includes('satisfaction')) {
      const smile = (getBlendshape('mouthSmileLeft') + getBlendshape('mouthSmileRight')) / 2;
      const browRelaxed = 1 - (getBlendshape('browDownLeft') + getBlendshape('browDownRight')) / 2;
      const mouthOpen = getBlendshape('mouthOpen');

      signals.satisfaction = Math.min(1, smile * 0.5 + browRelaxed * 0.3 + (1 - mouthOpen) * 0.2);
    }

    return signals;
  }

  // ============================================================================
  // VISUALIZATION (Optional debug overlay)
  // ============================================================================

  drawLandmarks(canvas: HTMLCanvasElement, landmarks: NormalizedLandmark[]): void {
    if (!this.videoElement) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = this.videoElement.videoWidth;
    canvas.height = this.videoElement.videoHeight;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw face mesh
    ctx.strokeStyle = 'rgba(0, 255, 0, 0.5)';
    ctx.lineWidth = 1;

    // Draw specific landmark points
    ctx.fillStyle = 'rgba(255, 0, 0, 0.8)';
    for (const idx of this.config.landmarksToTrack) {
      const lm = landmarks[idx];
      if (lm) {
        const x = lm.x * canvas.width;
        const y = lm.y * canvas.height;
        ctx.beginPath();
        ctx.arc(x, y, 2, 0, 2 * Math.PI);
        ctx.fill();
      }
    }
  }

  // ============================================================================
  // CLEANUP
  // ============================================================================

  dispose(): void {
    this.stop();
    this.faceLandmarker?.close();
    this.faceLandmarker = null;
    this.videoElement = null;
    this.canvasElement = null;
  }

  // ============================================================================
  // CONFIGURATION
  // ============================================================================

  updateConfig(config: Partial<ExpressionAnalysisConfig>): void {
    this.config = { ...this.config, ...config };
    this.sampleInterval = 1000 / this.config.sampleRateHz;
  }

  getConfig(): ExpressionAnalysisConfig {
    return { ...this.config };
  }

  isActive(): boolean {
    return this.isRunning;
  }
}

// ============================================================================
// EXPRESSION ANALYSIS HOOK (for React components)
// ============================================================================

export function useExpressionAnalysis(
  videoRef: React.RefObject<HTMLVideoElement | null>,
  enabled: boolean = false,
  config: Partial<ExpressionAnalysisConfig> = {},
  consentGiven: boolean = false
) {
  const serviceRef = useRef<ExpressionAnalysisService | null>(null);
  const [signals, setSignals] = useState<AffectSignal | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [isActive, setIsActive] = useState(false);

  // Memoize config to prevent infinite re-renders
  const configRef = useRef(config);
  configRef.current = config;

  useEffect(() => {
    if (!enabled || !videoRef.current) return;

    // Merge enabled state into config for the service
    const serviceConfig = { ...configRef.current, enabled: true };
    const service = new ExpressionAnalysisService(serviceConfig);

    // Set consent on the service immediately after creation
    if (consentGiven) {
      service.setConsent(true);
    }

    serviceRef.current = service;

    service.initialize(videoRef.current)
      .then(success => {
        if (success) {
          service.start(
            (signal) => setSignals(signal),
            (err) => setError(err)
          );
          setIsActive(true);
        }
      })
      .catch(err => setError(err));

    return () => {
      service.dispose();
      setIsActive(false);
    };
  }, [enabled, videoRef, consentGiven]); // Include consentGiven in deps

  const setConsent = useCallback((given: boolean) => {
    serviceRef.current?.setConsent(given);
  }, []);

  return { signals, error, isActive, setConsent, service: serviceRef.current };
}

// ============================================================================
// UTILITY: CREATE CONSENT LOG ENTRY
// ============================================================================

export function createFaceConsentLog(
  userId: string,
  consentGiven: boolean,
  sessionId?: string,
  details: Record<string, unknown> = {}
): FaceConsentLog {
  return {
    id: `face-consent-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    userId,
    sessionId,
    consentGiven,
    consentDetails: details,
    createdAt: new Date().toISOString(),
  };
}