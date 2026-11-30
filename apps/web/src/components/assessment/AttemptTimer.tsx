/**
 * Phase 7: Assessment & Competency Tracking
 * Attempt Timer Component with server synchronization
 */

'use client';

import { useEffect, useState, useCallback, useRef } from 'react';

interface AttemptTimerProps {
  initialTimeRemaining: number; // seconds
  timeLimit?: number; // total seconds
  assessmentId: string;
  attemptId: string;
  onTimeExpire: () => void;
  onSync?: (serverTimeRemaining: number) => void;
  syncInterval?: number; // milliseconds
}

export function AttemptTimer({
  initialTimeRemaining,
  timeLimit,
  assessmentId,
  attemptId,
  onTimeExpire,
  onSync,
  syncInterval = 30000, // sync every 30 seconds
}: AttemptTimerProps) {
  const [timeRemaining, setTimeRemaining] = useState(initialTimeRemaining);
  const [isExpired, setIsExpired] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const syncIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const onTimeExpireRef = useRef(onTimeExpire);

  // Keep callback ref updated
  useEffect(() => {
    onTimeExpireRef.current = onTimeExpire;
  }, [onTimeExpire]);

  // Timer tick
  useEffect(() => {
    if (isExpired || timeRemaining <= 0) {
      if (!isExpired) {
        setIsExpired(true);
        onTimeExpireRef.current();
      }
      return;
    }

    intervalRef.current = setInterval(() => {
      setTimeRemaining((prev) => {
        const newTime = prev - 1;
        if (newTime <= 0) {
          setIsExpired(true);
          if (intervalRef.current) clearInterval(intervalRef.current);
          onTimeExpireRef.current();
          return 0;
        }
        return newTime;
      });
    }, 1000);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isExpired, timeRemaining]);

  // Server synchronization
  const syncWithServer = useCallback(async () => {
    if (isSyncing || isExpired) return;

    setIsSyncing(true);
    try {
      const response = await fetch(`/api/assessments/${assessmentId}/attempts/${attemptId}/sync`);
      if (response.ok) {
        const data = await response.json();
        const serverTimeRemaining = data.time_remaining_seconds;

        // Check for significant drift (>5 seconds)
        const drift = Math.abs(serverTimeRemaining - timeRemaining);
        if (drift > 5) {
          setTimeRemaining(serverTimeRemaining);
          onSync?.(serverTimeRemaining);
        }

        // Handle server-reported expiration
        if (data.is_expired && !isExpired) {
          setIsExpired(true);
          setTimeRemaining(0);
          onTimeExpireRef.current();
        }
      }
    } catch (error) {
      console.warn('Timer sync failed:', error);
    } finally {
      setIsSyncing(false);
    }
  }, [isSyncing, isExpired, assessmentId, attemptId, timeRemaining, onSync]);

  // Sync interval
  useEffect(() => {
    if (!timeLimit) return; // No sync needed for untimed assessments

    syncIntervalRef.current = setInterval(syncWithServer, syncInterval);

    return () => {
      if (syncIntervalRef.current) clearInterval(syncIntervalRef.current);
    };
  }, [syncWithServer, syncInterval, timeLimit]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (syncIntervalRef.current) clearInterval(syncIntervalRef.current);
    };
  }, []);

  // Format time as MM:SS or HH:MM:SS
  const formatTime = (seconds: number): string => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hrs > 0) {
      return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Get progress percentage
  const progress = timeLimit ? ((timeLimit - timeRemaining) / timeLimit) * 100 : 0;

  // Determine color based on time remaining
  const getTimerColor = () => {
    if (!timeLimit) return 'text-blue-600';
    const ratio = timeRemaining / timeLimit;
    if (ratio <= 0.1) return 'text-red-600';
    if (ratio <= 0.25) return 'text-orange-600';
    return 'text-blue-600';
  };

  const getProgressColor = () => {
    if (!timeLimit) return 'bg-blue-500';
    const ratio = timeRemaining / timeLimit;
    if (ratio <= 0.1) return 'bg-red-500';
    if (ratio <= 0.25) return 'bg-orange-500';
    return 'bg-blue-500';
  };

  if (!timeLimit) {
    return (
      <div className="flex items-center gap-2 text-sm text-gray-500">
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <span>No time limit</span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-4">
      {/* Progress Bar */}
      <div className="flex-1 max-w-xs h-2 bg-gray-200 rounded-full overflow-hidden">
        <div
          className={`h-full transition-all duration-300 ${getProgressColor()}`}
          style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
        />
      </div>

      {/* Timer Display */}
      <div
        className={`font-mono font-semibold text-lg tabular-nums transition-colors ${getTimerColor()}`}
        role="timer"
        aria-live={timeRemaining < 60 ? 'assertive' : 'polite'}
        aria-label={`Time remaining: ${formatTime(timeRemaining)}`}
      >
        {formatTime(timeRemaining)}
      </div>

      {/* Warning indicator */}
      {timeRemaining < 60 && timeRemaining > 0 && (
        <div className="flex items-center gap-1 text-red-600 animate-pulse">
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
          <span className="text-xs font-medium">Hurry</span>
        </div>
      )}

      {isExpired && (
        <div className="flex items-center gap-1 text-red-600">
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
          </svg>
          <span className="text-sm font-medium">Time&apos;s up!</span>
        </div>
      )}
    </div>
  );
}

// Compact version for headers
export function CompactTimer({ initialTimeRemaining, timeLimit, onTimeExpire }: AttemptTimerProps) {
  const [timeRemaining, setTimeRemaining] = useState(initialTimeRemaining);
  const [isExpired, setIsExpired] = useState(false);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isExpired || timeRemaining <= 0) {
      if (!isExpired) {
        setIsExpired(true);
        onTimeExpire();
      }
      return;
    }

    intervalRef.current = setInterval(() => {
      setTimeRemaining((prev) => {
        const newTime = prev - 1;
        if (newTime <= 0) {
          setIsExpired(true);
          if (intervalRef.current) clearInterval(intervalRef.current);
          onTimeExpire();
          return 0;
        }
        return newTime;
      });
    }, 1000);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isExpired, timeRemaining, onTimeExpire]);

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (!timeLimit) return null;

  const color = timeRemaining <= 60 ? 'text-red-600' : timeRemaining <= 300 ? 'text-orange-600' : 'text-gray-600';

  return (
    <span className={`font-mono font-medium ${color}`} aria-live={timeRemaining < 60 ? 'assertive' : 'off'}>
      {isExpired ? '0:00' : formatTime(timeRemaining)}
    </span>
  );
}