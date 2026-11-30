/**
 * Phase 14: Expression Analysis UI Components
 * Camera preview, expression display, and controls with privacy-first design
 */

'use client';


import { Button } from '@atlas/ui';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@atlas/ui';
import { Eye, EyeOff, Video, VideoOff, AlertCircle, CheckCircle, Loader2, Brain } from 'lucide-react';
import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from 'react';

import {
  ExpressionAnalysisService,
  useExpressionAnalysis,
  AffectSignal,
  ExpressionAnalysisConfig,
  createFaceConsentLog,
} from '@/lib/ai/expression-service';

// ============================================================================
// TYPES
// ============================================================================

export interface ExpressionAnalysisPanelProps {
  sessionId: string;
  userId: string;
  teachingSessionId?: string;
  onSignal?: (signal: AffectSignal) => void;
  onConsentChange?: (consentGiven: boolean, log: ReturnType<typeof createFaceConsentLog>) => void;
  onError?: (error: Error) => void;
  config?: Partial<ExpressionAnalysisConfig>;
  autoStart?: boolean;
  readOnly?: boolean;
  className?: string;
}

export interface CameraPreviewProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  isActive: boolean;
  permissionState: 'granted' | 'denied' | 'prompt';
  onPermissionRequest: () => void;
  className?: string;
  showLandmarks?: boolean;
}

export interface ExpressionDisplayProps {
  signal: AffectSignal | null;
  isActive: boolean;
  className?: string;
}

export interface ExpressionControlsProps {
  isActive: boolean;
  permissionState: 'granted' | 'denied' | 'prompt';
  onStart: () => void;
  onStop: () => void;
  onPermissionRequest: () => void;
  onConsentToggle: (given: boolean) => void;
  consentGiven: boolean;
  readOnly?: boolean;
  disabled?: boolean;
}

// ============================================================================
// CAMERA PREVIEW
// ============================================================================

export function CameraPreview({
  videoRef,
  canvasRef,
  isActive,
  permissionState,
  onPermissionRequest,
  className = '',
  showLandmarks = false,
}: CameraPreviewProps) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');

  // Request camera permission and start stream
  const startCamera = useCallback(async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode,
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
      });
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        await videoRef.current.play();
      }
    } catch (err) {
      console.error('Camera access failed:', err);
    }
  }, [facingMode, videoRef]);

  // Stop camera stream
  const stopCamera = useCallback(() => {
    stream?.getTracks().forEach(track => track.stop());
    setStream(null);
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, [stream, videoRef]);

  // Handle permission state changes
  useEffect(() => {
    if (permissionState === 'granted' && isActive && !stream) {
      startCamera();
    } else if ((permissionState === 'denied' || !isActive) && stream) {
      stopCamera();
    }
  }, [permissionState, isActive, stream, startCamera, stopCamera]);

  // Cleanup on unmount
  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  // Draw landmarks on canvas if enabled
  useEffect(() => {
    if (!showLandmarks || !canvasRef.current || !videoRef.current) return;

    const canvas = canvasRef.current;
    const video = videoRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const draw = () => {
      if (!isActive || video.paused || video.ended) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      requestAnimationFrame(draw);
    };
    draw();
  }, [showLandmarks, isActive, canvasRef, videoRef]);

  return (
    <div className={`camera-preview ${className}`} role="region" aria-label="Camera preview">
      <div className="camera-container">
        {permissionState === 'prompt' ? (
          <div className="camera-permission-prompt">
            <VideoOff className="camera-icon" aria-hidden="true" size={48} />
            <p>Camera access required for expression analysis</p>
            <Button
              onClick={onPermissionRequest}
              variant="default"
              aria-label="Grant camera permission"
            >
              <Video className="mr-2" size={16} aria-hidden="true" />
              Allow Camera
            </Button>
          </div>
        ) : permissionState === 'denied' ? (
          <div className="camera-permission-denied">
            <AlertCircle className="camera-icon" aria-hidden="true" size={48} />
            <p>Camera access denied</p>
            <p className="camera-hint">Enable camera in browser settings to use expression analysis</p>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="camera-video"
              aria-hidden="true"
            />
            <canvas
              ref={canvasRef}
              className="camera-canvas"
              aria-hidden="true"
            />
            {isActive && (
              <div className="camera-active-indicator" aria-live="polite">
                <span className="recording-dot" aria-hidden="true"></span>
                <span>Camera Active</span>
              </div>
            )}
          </>
        )}
      </div>
      <div className="camera-controls">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setFacingMode(prev => prev === 'user' ? 'environment' : 'user')}
          disabled={!stream}
          aria-label="Switch camera"
        >
          <Video className="mr-1" size={14} aria-hidden="true" />
          Switch Camera
        </Button>
      </div>
    </div>
  );
}

// ============================================================================
// EXPRESSION DISPLAY
// ============================================================================

const SIGNAL_CONFIG = [
  { key: 'attention', label: 'Attention', icon: Eye, color: 'text-blue-600', description: 'Looking at screen' },
  { key: 'engagement', label: 'Engagement', icon: Brain, color: 'text-green-600', description: 'Active participation' },
  { key: 'confusion', label: 'Confusion', icon: AlertCircle, color: 'text-amber-600', description: 'May need clarification' },
  { key: 'frustration', label: 'Frustration', icon: AlertCircle, color: 'text-red-600', description: 'May need support' },
  { key: 'satisfaction', label: 'Satisfaction', icon: CheckCircle, color: 'text-emerald-600', description: 'Understanding content' },
] as const;

export function ExpressionDisplay({
  signal,
  isActive,
  className = '',
}: ExpressionDisplayProps) {
  if (!isActive) {
    return (
      <div className={`expression-display inactive ${className}`} role="status" aria-live="polite">
        <Brain className="expression-icon" size={32} aria-hidden="true" />
        <p>Expression analysis inactive</p>
        <p className="expression-hint">Enable camera and start analysis to see signals</p>
      </div>
    );
  }

  if (!signal) {
    return (
      <div className={`expression-display loading ${className}`} role="status" aria-live="polite">
        <Loader2 className="expression-icon animate-spin" size={32} aria-hidden="true" />
        <p>Analyzing...</p>
        <p className="expression-hint">Waiting for face detection</p>
      </div>
    );
  }

  return (
    <div className={`expression-display active ${className}`} role="region" aria-label="Expression signals" aria-live="polite">
      <div className="expression-header">
        <Brain className="expression-icon" size={20} aria-hidden="true" />
        <h3>Expression Signals</h3>
        <span className={`quality-indicator ${signal.quality !== undefined && signal.quality > 0.5 ? 'good' : 'poor'}`}>
          {signal.quality !== undefined ? `Quality: ${Math.round(signal.quality * 100)}%` : 'Detecting...'}
        </span>
      </div>

      <div className="expression-grid" role="list" aria-label="Facial expression signals">
        {SIGNAL_CONFIG.map(({ key, label, icon: Icon, color, description }) => {
          const value = signal[key as keyof AffectSignal] as number | undefined;
          const percentage = value !== undefined ? Math.round(value * 100) : 0;
          const showValue = value !== undefined;

          return (
            <div key={key} className="expression-card" role="listitem">
              <div className="expression-card-header">
                <Icon className={`${color} expression-card-icon`} size={18} aria-hidden="true" />
                <span className="expression-card-label">{label}</span>
              </div>
              {showValue && (
                <>
                  <div className="expression-bar" role="progressbar" aria-valuenow={percentage} aria-valuemin={0} aria-valuemax={100} aria-label={`${label}: ${percentage}%`}>
                    <div
                      className="expression-bar-fill"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                  <div className="expression-card-footer">
                    <span className="expression-value">{percentage}%</span>
                    <span className="expression-description">{description}</span>
                  </div>
                </>
              )}
              {!showValue && (
                <div className="expression-card-footer">
                  <span className="expression-value">—</span>
                  <span className="expression-description">No data</span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="expression-disclaimer">
        <p>
          <strong>Important:</strong> These signals are experimental estimates from local facial analysis.
          They do not determine your emotions, abilities, or learning outcomes.
          <a href="/privacy#expression-analysis" target="_blank" rel="noopener noreferrer">Learn more</a>
        </p>
      </div>
    </div>
  );
}

// ============================================================================
// EXPRESSION CONTROLS
// ============================================================================

export function ExpressionControls({
  isActive,
  permissionState,
  onStart,
  onStop,
  onPermissionRequest,
  onConsentToggle,
  consentGiven,
  readOnly = false,
  disabled = false,
}: ExpressionControlsProps) {
  if (readOnly) {
    return (
      <div className="expression-controls read-only" role="status" aria-live="polite">
        <span className={`status-indicator ${isActive ? 'active' : 'inactive'}`}>
          {isActive ? '🟢 Analyzing' : '⭕ Inactive'}
        </span>
      </div>
    );
  }

  return (
    <div className="expression-controls" role="group" aria-label="Expression analysis controls">
      {/* Consent toggle */}
      <div className="control-group consent-toggle">
        <label className="consent-label">
          <input
            type="checkbox"
            checked={consentGiven}
            onChange={e => onConsentToggle(e.target.checked)}
            disabled={disabled}
            aria-label="Allow facial expression analysis"
          />
          <span className="consent-text">
            <strong>Allow Expression Analysis</strong>
            <p className="consent-description">
              Locally analyze heuristic facial-expression signals to adapt teaching. No images leave your device.
            </p>
          </span>
        </label>
        {!consentGiven && (
          <span className="consent-required" aria-live="polite">
            Required to start
          </span>
        )}
      </div>

      {/* Main controls */}
      <div className="control-group main-controls">
        {permissionState === 'prompt' && (
          <Button
            onClick={onPermissionRequest}
            disabled={disabled || !consentGiven}
            variant="default"
            className="start-button"
            aria-label="Grant camera permission and start analysis"
          >
            <Video className="mr-2" size={16} aria-hidden="true" />
            Start Analysis
          </Button>
        )}

        {permissionState === 'granted' && !isActive && (
          <Button
            onClick={onStart}
            disabled={disabled || !consentGiven}
            variant="default"
            className="start-button"
            aria-label="Start expression analysis"
          >
            <Brain className="mr-2" size={16} aria-hidden="true" />
            Start Analysis
          </Button>
        )}

        {isActive && (
          <Button
            onClick={onStop}
            disabled={disabled}
            variant="destructive"
            className="stop-button"
            aria-label="Stop expression analysis"
          >
            <VideoOff className="mr-2" size={16} aria-hidden="true" />
            Stop Analysis
          </Button>
        )}

        {permissionState === 'denied' && (
          <Button
            variant="outline"
            disabled={disabled}
            onClick={onPermissionRequest}
            aria-label="Open camera settings"
          >
            <VideoOff className="mr-2" size={16} aria-hidden="true" />
            Camera Blocked
          </Button>
        )}
      </div>

      {/* Status */}
      <div className="control-group status" role="status" aria-live="polite">
        <span className={`status-badge ${isActive ? 'active' : permissionState === 'granted' ? 'ready' : 'inactive'}`}>
          {isActive ? '🟢 Analyzing' : permissionState === 'granted' ? '⭕ Ready' : '⭕ Inactive'}
        </span>
      </div>
    </div>
  );
}

// ============================================================================
// EXPRESSION ANALYSIS PANEL (Main Component)
// ============================================================================

export function ExpressionAnalysisPanel({
  sessionId,
  userId,
  teachingSessionId,
  onSignal,
  onConsentChange,
  onError,
  config,
  autoStart = false,
  readOnly = false,
  className = '',
}: ExpressionAnalysisPanelProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [permissionState, setPermissionState] = useState<'granted' | 'denied' | 'prompt'>('prompt');
  const [consentGiven, setConsentGiven] = useState(false);
  const [wantsToStart, setWantsToStart] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  // Use the hook for signal processing - hook manages its own service and isActive state
  const { signals, isActive, setConsent, service } = useExpressionAnalysis(
    videoRef,
    wantsToStart && consentGiven && permissionState === 'granted',
    config,
    consentGiven
  );

  // Forward signals to parent
  useEffect(() => {
    if (signals) {
      const enrichedSignal = {
        ...signals,
        sessionId,
        userId,
      };
      onSignal?.(enrichedSignal);
    }
  }, [signals, sessionId, userId, onSignal]);

  // Handle errors from hook
  useEffect(() => {
    // The hook doesn't expose error directly, but we can check service
  }, []);

  // Log consent changes when isActive changes (actual service state)
  useEffect(() => {
    if (isActive && consentGiven) {
      const consentLog = createFaceConsentLog(userId, true, sessionId, {
        teachingSessionId,
        config: config?.model,
      });
      onConsentChange?.(true, consentLog);
    } else if (!isActive && consentGiven) {
      // Consent was given but analysis stopped (not by user toggle)
      const consentLog = createFaceConsentLog(userId, false, sessionId);
      onConsentChange?.(false, consentLog);
    }
  }, [isActive, consentGiven, sessionId, userId, teachingSessionId, config, onConsentChange]);

  // Request camera permission
  const handlePermissionRequest = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach(track => track.stop()); // Just test permission
      setPermissionState('granted');
    } catch {
      setPermissionState('denied');
    }
  }, []);

  // Start analysis - just set intent, hook handles the rest
  const handleStart = useCallback(() => {
    if (!consentGiven || permissionState !== 'granted') return;
    setWantsToStart(true);
  }, [consentGiven, permissionState]);

  // Stop analysis - clear intent, hook stops service
  const handleStop = useCallback(() => {
    setWantsToStart(false);
    setConsent(false);
    setConsentGiven(false);

    const consentLog = createFaceConsentLog(userId, false, sessionId);
    onConsentChange?.(false, consentLog);
  }, [sessionId, userId, onConsentChange, setConsent]);

  // Handle consent toggle with persistence
  const handleConsentToggle = useCallback(async (given: boolean) => {
    // Persist consent to database first
    try {
      const response = await fetch('/api/consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          consent_type: 'expression_analysis',
          granted: given,
          metadata: { sessionId, teachingSessionId, config: config?.model },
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
    setConsentGiven(given);
    setConsent(given);
    if (!given) {
      setWantsToStart(false);
    }
  }, [sessionId, teachingSessionId, config, setConsent, onError]);

  // Auto-start if configured
  useEffect(() => {
    if (autoStart && consentGiven && permissionState === 'granted' && !wantsToStart) {
      setWantsToStart(true);
    }
  }, [autoStart, consentGiven, permissionState, wantsToStart]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      service?.dispose();
    };
  }, [service]);

  return (
    <div className={`expression-analysis-panel ${className}`} data-session-id={sessionId}>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Brain className="h-5 w-5" aria-hidden="true" />
            Expression Analysis
          </CardTitle>
          <CardDescription>
            Local, privacy-first facial expression analysis to adapt teaching. Optional and opt-in only.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Camera Preview */}
          <div className="camera-section">
            <h4 className="section-title">Camera Preview</h4>
            <CameraPreview
              videoRef={videoRef}
              canvasRef={canvasRef}
              isActive={isActive}
              permissionState={permissionState}
              onPermissionRequest={handlePermissionRequest}
              showLandmarks={isActive}
            />
          </div>

          {/* Expression Display */}
          <div className="expression-section">
            <h4 className="section-title">Live Signals</h4>
            <ExpressionDisplay
              signal={signals}
              isActive={isActive}
            />
          </div>

          {/* Controls */}
          <div className="controls-section">
            <h4 className="section-title">Controls</h4>
            <ExpressionControls
              isActive={isActive}
              permissionState={permissionState}
              onStart={handleStart}
              onStop={handleStop}
              onPermissionRequest={handlePermissionRequest}
              onConsentToggle={handleConsentToggle}
              consentGiven={consentGiven}
              readOnly={readOnly}
              disabled={permissionState !== 'granted'}
            />
          </div>

          {/* Error Display */}
          {error && (
            <div className="expression-error" role="alert">
              <AlertCircle className="mr-2" size={16} aria-hidden="true" />
              <span>{error.message}</span>
              <Button variant="ghost" size="sm" onClick={() => setError(null)}>Dismiss</Button>
            </div>
          )}

          {/* Privacy Notice */}
          <div className="privacy-notice">
            <p className="privacy-text">
              <strong>Privacy:</strong> All analysis runs locally in your browser. No camera images, facial data,
              or heuristic facial-expression signals leave your device. You can stop analysis anytime.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ============================================================================
// MINIMAL EXPRESSION INDICATOR (for embedding in lesson header)
// ============================================================================

export interface ExpressionIndicatorProps {
  signal: AffectSignal | null;
  isActive: boolean;
  onClick?: () => void;
}

export function ExpressionIndicator({ signal, isActive, onClick }: ExpressionIndicatorProps) {
  if (!isActive) return null;

  const primarySignal = signal?.confusion !== undefined && signal.confusion > 0.6 ? 'confusion' :
                        signal?.frustration !== undefined && signal.frustration > 0.6 ? 'frustration' :
                        signal?.engagement !== undefined && signal.engagement > 0.7 ? 'engagement' :
                        signal?.attention !== undefined && signal.attention > 0.7 ? 'attention' : null;

  return (
    <button
      onClick={onClick}
      className={`expression-indicator ${primarySignal ? `signal-${primarySignal}` : ''}`}
      aria-label={primarySignal ? `Expression signal: ${primarySignal}` : 'Expression analysis active'}
      title={primarySignal ? `Detected: ${primarySignal}` : 'Expression analysis active'}
    >
      <Brain className="h-4 w-4" aria-hidden="true" />
      {primarySignal && (
        <span className="signal-badge" aria-hidden="true">
          {primarySignal.charAt(0).toUpperCase() + primarySignal.slice(1)}
        </span>
      )}
    </button>
  );
}