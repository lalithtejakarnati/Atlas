'use client';

import { useState, useEffect, useCallback, useRef, createContext, useContext } from 'react';

interface FeedbackWidgetProps {
  contextType: 'lesson' | 'exercise' | 'general' | 'onboarding' | 'week1' | 'final';
  contextId?: string;
  trigger?: 'auto' | 'manual';
  onSubmit?: () => void;
}

interface FeedbackFormData {
  rating: number;
  category: string;
  text: string;
}

const CATEGORIES = [
  { value: 'confusing', label: 'Confusing' },
  { value: 'broken', label: 'Broken / Bug' },
  { value: 'missing', label: 'Missing Feature' },
  { value: 'suggestion', label: 'Suggestion' },
  { value: 'praise', label: 'Praise' },
  { value: 'other', label: 'Other' },
];

export function FeedbackWidget({
  contextType,
  contextId,
  trigger = 'manual',
  onSubmit
}: FeedbackWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [formData, setFormData] = useState<FeedbackFormData>({
    rating: 0,
    category: '',
    text: '',
  });
  const [error, setError] = useState<string | null>(null);
  const widgetRef = useRef<HTMLButtonElement>(null);
  const dismissKey = `feedback_dismissed_${contextType}_${contextId || 'global'}`;

  // Check if dismissed
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem(dismissKey);
      if (stored) {
        const dismissTime = parseInt(stored, 10);
        // Re-show after 24 hours
        if (Date.now() - dismissTime < 24 * 60 * 60 * 1000) {
          setDismissed(true);
        } else {
          localStorage.removeItem(dismissKey);
        }
      }
    }
  }, [dismissKey]);

  // Auto-trigger logic
  useEffect(() => {
    if (trigger === 'auto' && !dismissed && !isOpen && !submitted) {
      const timer = setTimeout(() => {
        setIsOpen(true);
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [trigger, dismissed, isOpen, submitted]);

  const handleDismiss = useCallback(() => {
    setIsOpen(false);
    localStorage.setItem(dismissKey, Date.now().toString());
    setDismissed(true);
  }, [dismissKey]);

  const handleSubmit = async () => {
    if (formData.rating === 0 || !formData.category) {
      setError('Please select a rating and category');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rating: formData.rating,
          category: formData.category,
          text: formData.text,
          context_type: contextType,
          context_id: contextId,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to submit feedback');
      }

      setSubmitted(true);
      setIsOpen(false);
      onSubmit?.();

      // Track analytics
      if (typeof window !== 'undefined' && (window as any).analytics) {
        (window as any).analytics.trackFeedbackSubmitted(
          contextType,
          contextId,
          formData.rating,
          formData.category,
          formData.text.length
        );
      }

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit feedback');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRatingChange = (rating: number) => {
    setFormData(prev => ({ ...prev, rating }));
    setError(null);
  };

  const handleCategoryChange = (category: string) => {
    setFormData(prev => ({ ...prev, category }));
    setError(null);
  };

  const handleTextChange = (text: string) => {
    setFormData(prev => ({ ...prev, text }));
  };

  const resetForm = () => {
    setFormData({ rating: 0, category: '', text: '' });
    setSubmitted(false);
    setError(null);
  };

  if (dismissed && trigger === 'auto') {
    return null;
  }

  // Floating button (always shown for manual trigger)
  if (trigger === 'manual' && !isOpen && !submitted) {
    return (
      <button
        ref={widgetRef}
        onClick={() => { setIsOpen(true); resetForm(); }}
        className="fixed bottom-6 right-6 z-50 p-3 rounded-full bg-primary text-primary-foreground shadow-lg hover:shadow-xl transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
        aria-label="Send feedback"
        title="Send feedback"
      >
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
        </svg>
      </button>
    );
  }

  // Modal
  if (isOpen) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => handleDismiss()}>
        <div
          className="bg-background w-full max-w-md rounded-lg shadow-xl border p-6 animate-in fade-in zoom-in-95 duration-200"
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-labelledby="feedback-title"
        >
          <div className="flex justify-between items-start mb-4">
            <h2 id="feedback-title" className="text-lg font-semibold">We'd love your feedback</h2>
            <button
              onClick={handleDismiss}
              className="text-muted-foreground hover:text-foreground transition-colors p-1"
              aria-label="Close feedback"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {submitted ? (
            <div className="text-center py-8">
              <svg className="w-12 h-12 text-green-500 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              <p className="text-lg font-medium">Thank you!</p>
              <p className="text-muted-foreground mt-1">Your feedback helps us improve Atlas.</p>
              <button
                onClick={handleDismiss}
                className="mt-6 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:opacity-90 transition-opacity"
              >
                Close
              </button>
            </div>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); handleSubmit(); }}>
              <div className="space-y-4">
                {/* Rating */}
                <div>
                  <label className="block text-sm font-medium mb-2">How was your experience?</label>
                  <div className="flex gap-2" role="radiogroup" aria-label="Rating">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => handleRatingChange(star)}
                        className={`flex-1 aspect-square rounded-lg border-2 transition-all ${
                          formData.rating >= star
                            ? 'bg-primary border-primary text-primary-foreground'
                            : 'border-border hover:border-primary/50'
                        }`}
                        aria-label={`${star} star${star > 1 ? 's' : ''}`}
                        role="radio"
                        aria-checked={formData.rating >= star}
                      >
                        <svg className="w-6 h-6 mx-auto" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                        </svg>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Category */}
                <div>
                  <label className="block text-sm font-medium mb-2">Category</label>
                  <select
                    value={formData.category}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    className="w-full px-3 py-2 border border-border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary"
                    required
                  >
                    <option value="">Select a category</option>
                    {CATEGORIES.map(cat => (
                      <option key={cat.value} value={cat.value}>{cat.label}</option>
                    ))}
                  </select>
                </div>

                {/* Text */}
                <div>
                  <label className="block text-sm font-medium mb-2">Tell us more (optional)</label>
                  <textarea
                    value={formData.text}
                    onChange={(e) => handleTextChange(e.target.value)}
                    rows={4}
                    maxLength={2000}
                    className="w-full px-3 py-2 border border-border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary resize-none"
                    placeholder="What was confusing? What could be better? What did you like?"
                  />
                  <p className="text-xs text-muted-foreground mt-1 text-right">
                    {formData.text.length}/2000
                  </p>
                </div>

                {error && (
                  <div className="text-sm text-red-500 bg-red-50 border border-red-200 rounded-lg p-3" role="alert">
                    {error}
                  </div>
                )}

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleDismiss}
                    className="flex-1 px-4 py-2 border border-border rounded-lg text-foreground hover:bg-accent transition-colors"
                  >
                    Not now
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting || formData.rating === 0 || !formData.category}
                    className="flex-1 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSubmitting ? 'Sending...' : 'Send Feedback'}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  return null;
}

// FeedbackTriggerProvider - manages auto-triggers across the app
interface FeedbackTriggerContextValue {
  consecutiveFailures: number;
  lessonJustCompleted: string | null;
  errorCaught: boolean;
  incrementFailures: () => void;
  resetFailures: () => void;
  markLessonComplete: (lessonId: string) => void;
  markError: () => void;
}

const FeedbackTriggerContext = createContext<FeedbackTriggerContextValue | null>(null);

export function FeedbackTriggerProvider({ children }: { children: React.ReactNode }) {
  const [consecutiveFailures, setConsecutiveFailures] = useState(0);
  const [lessonJustCompleted, setLessonJustCompleted] = useState<string | null>(null);
  const [errorCaught, setErrorCaught] = useState(false);

  const incrementFailures = useCallback(() => {
    setConsecutiveFailures(prev => prev + 1);
  }, []);

  const resetFailures = useCallback(() => {
    setConsecutiveFailures(0);
  }, []);

  const markLessonComplete = useCallback((lessonId: string) => {
    setLessonJustCompleted(lessonId);
    // Reset after 5 seconds
    setTimeout(() => setLessonJustCompleted(null), 5000);
  }, []);

  const markError = useCallback(() => {
    setErrorCaught(true);
    setTimeout(() => setErrorCaught(false), 5000);
  }, []);

  return (
    <FeedbackTriggerContext.Provider value={{
      consecutiveFailures,
      lessonJustCompleted,
      errorCaught,
      incrementFailures,
      resetFailures,
      markLessonComplete,
      markError,
    }}>
      {children}
    </FeedbackTriggerContext.Provider>
  );
}

export function useFeedbackTriggers() {
  const context = useContext(FeedbackTriggerContext);
  if (!context) {
    throw new Error('useFeedbackTriggers must be used within FeedbackTriggerProvider');
  }
  return context;
}

// Hook to use analytics (for tracking feedback_submitted event)
export function useAnalytics() {
  if (typeof window !== 'undefined') {
    return (window as any).analytics;
  }
  return null;
}