/**
 * Phase 14: Expression Analysis UI Components
 * Camera permission, video preview, and expression signals display
 */

'use client';

import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
} from 'react';

import {
  ExpressionAnalysisService,
  useExpressionAnalysis,
  AffectSignal,
  FaceConsentLog,
  createFaceConsentLog,
} from '@/lib/ai/expression-service';
import type { ExpressionAnalysisConfig } from '@/lib/ai/types';

// ============================================================================
// TYPES
// ============================================================================

export interface ExpressionAnalysisProps {
  sessionId: string;
  userId: string;
  teachingSessionId?: string;
  enabled?: boolean;
  config?: Partial<ExpressionAnalysisConfig>;
  onSignal?: (signal: AffectSignal) => void;
  onConsentChange?: (consent: FaceConsentLog) => void;
  showVisualization?: boolean;
  compact?: boolean;
}

export interface CameraPermissionProps {
  onPermissionGranted: (stream: MediaStream) => void;
  onPermissionDenied: (error: Error) => void;
  required?: boolean;
}

export interface ExpressionSignalsDisplayProps {
  signal: AffectSignal | null;
  compact?: boolean;
}

export interface ExpressionVisualizationProps {
  signal: AffectSignal | null;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
}

// ============================================================================
// CAMERA PERMISSION COMPONENT
// ============================================================================

export function CameraPermission({
  onPermissionGranted,
  onPermissionDenied,
  required = false,
}: CameraPermissionProps) {
  const [permissionState, setPermissionState] = useState<'prompt' | 'granted' | 'denied'>('prompt');
  const [error, setError] = useState<string | null>(null);
  const [isRequesting, setIsRequesting] = useState(false);

  const requestPermission = useCallback(async () => {
    setIsRequesting(true);
    setError(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user',
        },
      });

      setPermissionState('granted');
      onPermissionGranted(stream);
    } catch (err) {
      setPermissionState('denied');
      const errorMessage = err instanceof Error ? err.message : 'Camera access denied';
      setError(errorMessage);
      onPermissionDenied(err instanceof Error ? err : new Error(errorMessage));
    } finally {
      setIsRequesting(false);
    }
  }, [onPermissionGranted, onPermissionDenied]);

  // Auto-request if required
  useEffect(() => {
    if (required && permissionState === 'prompt') {
      requestPermission();
    }
  }, [required, permissionState, requestPermission]);

  if (permissionState === 'granted') {
    return null; // Parent will render video
  }

  return (
    <div className="camera-permission" role="region" aria-label="Camera permission">
      <div className="permission-card">
        <div className="permission-icon" aria-hidden="true">📷</div>
        <h3>Camera Access Required</h3>
        <p>
          {required
            ? 'Camera access is required for expression analysis to work.'
            : 'Enable camera to use facial expression analysis for adaptive teaching.'}
        </p>

        {error && (
          <div className="permission-error" role="alert">
            <span aria-hidden="true">⚠️</span>
            <span>{error}</span>
          </div>
        )}

        <div className="permission-actions">
          <button
            onClick={requestPermission}
            disabled={isRequesting}
            className="btn btn-primary"
            aria-busy={isRequesting}
          >
            {isRequesting ? 'Requesting...' : 'Allow Camera Access'}
          </button>

          {!required && (
            <button
              onClick={() => setPermissionState('denied')}
              className="btn btn-secondary"
            >
              Not Now
            </button>
          )}
        </div>

        <details className="permission-details">
          <summary>Privacy Information</summary>
          <ul>
            <li>All expression analysis runs locally in your browser</li>
            <li>No video or facial data leaves your device</li>
            <li>Only derived signals (attention, engagement, etc.) are used</li>
            <li>Raw landmarks are never stored or transmitted</li>
            <li>You can revoke permission anytime</li>
          </ul>
        </details>
      </div>
    </div>
  );
}

// ============================================================================
// VIDEO PREVIEW COMPONENT
// ============================================================================

export interface VideoPreviewProps {
  stream: MediaStream;
  className?: string;
  mirrored?: boolean;
  onLoaded?: () => void;
}

export const VideoPreview = React.forwardRef<HTMLVideoElement, VideoPreviewProps>(
  ({ stream, className = '', mirrored = true, onLoaded }, ref) => {
    const videoRef = useRef<HTMLVideoElement>(null);

    // Expose the ref to parent - handle both RefObject and callback ref
    useEffect(() => {
      if (typeof ref === 'function') {
        ref(videoRef.current);
      } else if (ref && 'current' in ref) {
        (ref as React.MutableRefObject<HTMLVideoElement | null>).current = videoRef.current;
      }
    }, [ref]);

    useEffect(() => {
      if (videoRef.current && stream) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(console.error);
      }
    }, [stream]);

    useEffect(() => {
      const video = videoRef.current;
      if (!video) return;

      const handleLoaded = () => {
        onLoaded?.();
      };

      video.addEventListener('loadeddata', handleLoaded);
      return () => video.removeEventListener('loadeddata', handleLoaded);
    }, [onLoaded]);

    return (
      <video
        ref={videoRef}
        className={`video-preview ${mirrored ? 'mirrored' : ''} ${className}`}
        autoPlay
        playsInline
        muted
        aria-hidden="true"
      />
    );
  }
);

VideoPreview.displayName = 'VideoPreview';

// ============================================================================
// EXPRESSION SIGNALS DISPLAY
// ============================================================================

export function ExpressionSignalsDisplay({
  signal,
  compact = false,
}: ExpressionSignalsDisplayProps) {
  if (!signal) {
    return (
      <div className="expression-signals no-signal">
        <p>No expression data available</p>
        {compact ? null : <p className="hint">Enable camera and start session to see signals</p>}
      </div>
    );
  }

  const signals = [
    { key: 'attention', label: 'Attention', color: '#3b82f6', icon: '👁️' },
    { key: 'engagement', label: 'Engagement', color: '#10b981', icon: '💡' },
    { key: 'confusion', label: 'Confusion', color: '#f59e0b', icon: '🤔' },
    { key: 'frustration', label: 'Frustration', color: '#ef4444', icon: '😤' },
    { key: 'satisfaction', label: 'Satisfaction', color: '#8b5cf6', icon: '😊' },
  ] as const;

  return (
    <div className={`expression-signals ${compact ? 'compact' : ''}`} role="region" aria-label="Expression signals">
      {!compact && (
        <div className="signals-header">
          <h4>Real-time Expression Signals</h4>
          <div className="signal-quality">
            Quality: {Math.round((signal.quality ?? 0) * 100)}%
          </div>
        </div>
      )}

      <div className="signals-grid">
        {signals.map(({ key, label, color, icon }) => {
          const value = signal[key as keyof AffectSignal] as number | undefined;
          if (value === undefined) return null;

          return (
            <div key={key} className="signal-bar" style={{ color } as React.CSSProperties}>
              <div className="signal-label">
                <span className="signal-icon" aria-hidden="true">{icon}</span>
                <span>{label}</span>
              </div>
              <div className="signal-track" role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`${label}: ${Math.round(value * 100)}%`}>
                <div
                  className="signal-fill"
                  style={{ width: `${value * 100}%`, backgroundColor: color } as React.CSSProperties}
                />
              </div>
              <span className="signal-value">{Math.round(value * 100)}%</span>
            </div>
          );
        })}
      </div>

      {!compact && signal.landmarks && (
        <details className="signal-debug">
          <summary>Debug: Raw Landmarks ({signal.landmarks.length} points)</summary>
          <pre>{JSON.stringify(signal.landmarks.slice(0, 10), null, 2)}...</pre>
        </details>
      )}
    </div>
  );
}

// ============================================================================
// EXPRESSION VISUALIZATION (Canvas overlay)
// ============================================================================

export function ExpressionVisualization({
  signal,
  videoRef,
  canvasRef,
}: ExpressionVisualizationProps) {
  useEffect(() => {
    if (!signal?.landmarks || !canvasRef.current || !videoRef.current) return;

    const canvas = canvasRef.current;
    const video = videoRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Match canvas to video size
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw landmarks
    ctx.fillStyle = 'rgba(0, 255, 0, 0.8)';
    ctx.strokeStyle = 'rgba(0, 255, 0, 0.4)';
    ctx.lineWidth = 1;

    const landmarks = signal.landmarks;

    // Draw connections (simplified face mesh)
    const connections = [
      // Face oval
      [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109, 10],
      // Left eye
      [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246, 33],
      // Right eye
      [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398, 362],
      // Left eyebrow
      [70, 63, 105, 66, 107, 55, 65, 52, 53, 46],
      // Right eyebrow
      [336, 296, 334, 293, 300, 276, 283, 282, 295, 285],
      // Mouth
      [61, 84, 17, 314, 405, 320, 307, 375, 321, 308, 324, 318, 61],
    ];

    // Draw connections
    for (const connection of connections) {
      ctx.beginPath();
      for (let i = 0; i < connection.length; i++) {
        const idx = connection[i];
        if (landmarks[idx]) {
          const x = landmarks[idx][0] * canvas.width;
          const y = landmarks[idx][1] * canvas.height;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
    }

    // Draw key points
    for (const [x, y, z] of landmarks) {
      ctx.beginPath();
      ctx.arc(x * canvas.width, y * canvas.height, 2, 0, 2 * Math.PI);
      ctx.fill();
    }
  }, [signal, videoRef, canvasRef]);

  return (
    <div className="expression-visualization" role="img" aria-label="Facial landmark visualization">
      <canvas ref={canvasRef} className="landmark-canvas" />
    </div>
  );
}

// ============================================================================
// MAIN EXPRESSION ANALYSIS COMPONENT
// ============================================================================

export function ExpressionAnalysis({
  sessionId,
  userId,
  teachingSessionId,
  enabled = false,
  config = {},
  onSignal,
  onConsentChange,
  showVisualization = true,
  compact = false,
}: ExpressionAnalysisProps) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [consentGiven, setConsentGiven] = useState(false);
  const [showConsentModal, setShowConsentModal] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const { signals, error, isActive, setConsent, service } = useExpressionAnalysis(
    videoRef,
    enabled && consentGiven,
    config
  );

  // Handle consent
  const handleConsentChange = useCallback((given: boolean) => {
    setConsentGiven(given);
    setConsent(given);
    setShowConsentModal(false);

    const consentLog = createFaceConsentLog(userId, given, sessionId, {
      teachingSessionId,
      config,
      timestamp: new Date().toISOString(),
    });
    onConsentChange?.(consentLog);
  }, [userId, sessionId, teachingSessionId, config, setConsent, onConsentChange]);

  // Handle camera permission
  const handlePermissionGranted = useCallback((mediaStream: MediaStream) => {
    setStream(mediaStream);
  }, []);

  const handlePermissionDenied = useCallback((err: Error) => {
    console.error('Camera permission denied:', err);
    setConsentGiven(false);
    setConsent(false);
  }, [setConsent]);

  // Forward signals
  useEffect(() => {
    if (signals) {
      const enrichedSignal: AffectSignal = {
        ...signals,
        sessionId,
        userId,
      };
      onSignal?.(enrichedSignal);
    }
  }, [signals, sessionId, userId, onSignal]);

  // Request consent on mount if enabled
  useEffect(() => {
    if (enabled && !consentGiven) {
      setShowConsentModal(true);
    }
  }, [enabled, consentGiven]);

  if (!enabled) {
    return (
      <div className="expression-analysis disabled" role="status">
        <p>Expression analysis is disabled</p>
      </div>
    );
  }

  return (
    <div className="expression-analysis" data-session-id={sessionId}>
      {/* Consent Modal */}
      {showConsentModal && (
        <ConsentModal
          isOpen={showConsentModal}
          onClose={() => setShowConsentModal(false)}
          onConsentChange={(given) => handleConsentChange(given)}
          currentConsents={{ expression_analysis: consentGiven }}
          requiredConsents={['expression_analysis']}
        />
      )}

      {/* Camera Permission / Video Preview */}
      <div className="expression-video-container">
        {stream ? (
          <>
            <VideoPreview
              stream={stream}
              mirrored
              ref={videoRef}
              onLoaded={() => console.log('Video loaded')}
            />
            {showVisualization && (
              <ExpressionVisualization
                signal={signals}
                videoRef={videoRef}
                canvasRef={canvasRef}
              />
            )}
          </>
        ) : (
          <CameraPermission
            onPermissionGranted={handlePermissionGranted}
            onPermissionDenied={handlePermissionDenied}
            required={true}
          />
        )}
      </div>

      {/* Signals Display */}
      {!compact && (
        <ExpressionSignalsDisplay signal={signals} compact={compact} />
      )}

      {/* Compact signals overlay */}
      {compact && signals && (
        <div className="expression-compact-overlay">
          <ExpressionSignalsDisplay signal={signals} compact={true} />
        </div>
      )}

      {/* Status */}
      <div className="expression-status" role="status" aria-live="polite">
        <span className={`status-indicator ${isActive ? 'active' : 'inactive'}`}>
          {isActive ? '🟢 Analyzing' : '🔴 Stopped'}
        </span>
        {error && (
          <span className="status-error" role="alert">
            ⚠️ {error.message}
          </span>
        )}
      </div>

      {/* Controls */}
      <div className="expression-controls">
        <button
          onClick={() => setShowConsentModal(true)}
          className="btn btn-secondary btn-sm"
          aria-label="Manage consent"
        >
          {consentGiven ? '✅ Consent Given' : '🔒 Manage Consent'}
        </button>
        <button
          onClick={() => {
            if (stream) {
              stream.getTracks().forEach(t => t.stop());
              setStream(null);
              setConsentGiven(false);
              setConsent(false);
            }
          }}
          className="btn btn-secondary btn-sm"
          disabled={!stream}
          aria-label="Stop camera"
        >
          📷 Stop Camera
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// CONSENT MODAL (Re-export from VoiceConversation or define here)
// ============================================================================

interface ConsentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConsentChange: (given: boolean) => void;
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

  return (
    <div className="consent-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="expression-consent-title">
      <div className="consent-modal">
        <header>
          <h2 id="expression-consent-title">Facial Expression Analysis Consent</h2>
          <button onClick={onClose} className="close-button" aria-label="Close">✕</button>
        </header>

        <div className="consent-content">
          <p>This feature uses your camera to analyze facial expressions in real-time to adapt the teaching experience.</p>

          <div className="consent-highlights">
            <h4>Privacy Guarantees:</h4>
            <ul>
              <li>✅ All processing happens locally in your browser</li>
              <li>✅ No video or facial images leave your device</li>
              <li>✅ Only abstract signals (attention, engagement) are derived</li>
              <li>✅ Raw landmark data is never stored or transmitted</li>
              <li>✅ You can revoke consent at any time</li>
            </ul>
          </div>

          <label className="consent-checkbox">
            <input
              type="checkbox"
              checked={currentConsents.expression_analysis ?? false}
              onChange={(e) => onConsentChange(e.target.checked)}
              required
            />
            <span>I consent to local facial expression analysis for adaptive teaching</span>
          </label>

          <div className="consent-footer">
            <p className="consent-note">
              <a href="/privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a> |{' '}
              <a href="/terms" target="_blank" rel="noopener noreferrer">Terms of Service</a>
            </p>
            <button
              onClick={onClose}
              disabled={!(currentConsents.expression_analysis ?? false)}
              className="btn btn-primary"
            >
              {currentConsents.expression_analysis ? 'Continue' : 'Please accept to continue'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}