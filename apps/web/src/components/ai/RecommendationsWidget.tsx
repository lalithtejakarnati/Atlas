/**
 * Phase 9: Recommendations Widget
 * Displays personalized learning recommendations
 */

'use client';

import { createBrowserClient } from '@supabase/ssr';
import { useState, useEffect, useCallback } from 'react';

interface Recommendation {
  id: string;
  type: 'next_lesson' | 'practice' | 'weak_area' | 'project_milestone';
  title: string;
  description: string;
  reason: string;
  priority: number;
  actionUrl: string;
  payload: Record<string, unknown>;
  status: 'pending' | 'accepted' | 'dismissed';
  createdAt: string;
  expiresAt: string | null;
}

interface RecommendationsWidgetProps {
  contextType?: 'lesson' | 'exercise' | 'project' | 'general';
  contextId?: string | null;
  maxRecommendations?: number;
  className?: string;
}

export function RecommendationsWidget({
  contextType = 'general',
  contextId = null,
  maxRecommendations = 5,
  className = '',
}: RecommendationsWidgetProps) {
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  const fetchRecommendations = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      if (contextType) params.set('context_type', contextType);
      if (contextId) params.set('context_id', contextId);
      params.set('limit', maxRecommendations.toString());

      const response = await fetch(`/api/ai/recommendations?${params}`);
      if (!response.ok) throw new Error('Failed to fetch recommendations');

      const data = await response.json();
      setRecommendations(data.recommendations ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load recommendations');
    } finally {
      setIsLoading(false);
    }
  }, [contextType, contextId, maxRecommendations]);

  useEffect(() => {
    fetchRecommendations();
  }, [fetchRecommendations]);

  const handleAction = async (recommendation: Recommendation, action: 'accept' | 'dismiss') => {
    try {
      const status = action === 'accept' ? 'accepted' : 'dismissed';
      const response = await fetch(`/api/ai/recommendations/${recommendation.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });

      if (!response.ok) throw new Error('Failed to update recommendation');

      setRecommendations(prev =>
        prev.map(r =>
          r.id === recommendation.id ? { ...r, status } : r
        )
      );
    } catch (err) {
      console.error('Failed to update recommendation:', err);
    }
  };

  const getTypeIcon = (type: Recommendation['type']) => {
    switch (type) {
      case 'next_lesson':
        return (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        );
      case 'practice':
        return (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
          </svg>
        );
      case 'weak_area':
        return (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        );
      case 'project_milestone':
        return (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
        );
    }
  };

  const getTypeColor = (type: Recommendation['type']) => {
    switch (type) {
      case 'next_lesson': return 'blue';
      case 'practice': return 'green';
      case 'weak_area': return 'orange';
      case 'project_milestone': return 'purple';
    }
  };

  if (isLoading) {
    return (
      <div className={`space-y-3 ${className}`}>
        {[...Array(3)].map((_, i) => (
          <div key={i} className="animate-pulse">
            <div className="h-20 bg-gray-200 dark:bg-gray-700 rounded-lg" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className={`text-center py-4 ${className}`}>
        <p className="text-red-600 dark:text-red-400 text-sm">{error}</p>
        <button
          onClick={fetchRecommendations}
          className="mt-2 text-sm text-primary hover:underline"
        >
          Try again
        </button>
      </div>
    );
  }

  if (recommendations.length === 0) {
    return (
      <div className={`text-center py-8 ${className}`}>
        <svg className="w-12 h-12 mx-auto text-gray-400 dark:text-gray-600 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
        <p className="text-gray-500 dark:text-gray-400">No recommendations at this time</p>
        <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">Keep learning to get personalized suggestions!</p>
      </div>
    );
  }

  return (
    <div className={`space-y-3 ${className}`}>
      {recommendations.slice(0, maxRecommendations).map(rec => (
        <div
          key={rec.id}
          className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4 hover:shadow-md transition-shadow"
        >
          <div className="flex items-start gap-3">
            <div className={`flex-shrink-0 w-10 h-10 rounded-lg bg-${getTypeColor(rec.type)}-100 dark:bg-${getTypeColor(rec.type)}-900/30 flex items-center justify-center`}>
              {getTypeIcon(rec.type)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <h4 className="font-medium text-gray-900 dark:text-white truncate pr-2">{rec.title}</h4>
                <span className={`text-xs px-2 py-1 rounded-full bg-${getTypeColor(rec.type)}-100 dark:bg-${getTypeColor(rec.type)}-900/30 text-${getTypeColor(rec.type)}-700 dark:text-${getTypeColor(rec.type)}-300`}>
                  {rec.type.replace('_', ' ')}
                </span>
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{rec.description}</p>
              <p className="text-xs text-gray-500 dark:text-gray-500 mt-2">{rec.reason}</p>
              <div className="flex items-center gap-2 mt-3">
                <a
                  href={rec.actionUrl}
                  className="text-sm font-medium text-primary hover:underline flex items-center gap-1"
                >
                  Get Started
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                  </svg>
                </a>
                {rec.status === 'pending' && (
                  <>
                    <button
                      onClick={() => handleAction(rec, 'dismiss')}
                      className="text-sm text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
                    >
                      Dismiss
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}