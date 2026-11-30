/**
 * Phase 9: Debug Assistant Panel
 * Side panel for AI debugging assistance
 */

'use client';

import { createBrowserClient } from '@supabase/ssr';
import { useState, useCallback } from 'react';

interface DebugAssistantProps {
  contextType: 'lesson' | 'exercise' | 'project';
  contextId: string;
  code: string;
  error: string;
  expected: string;
  onClose?: () => void;
  className?: string;
}

export function DebugAssistant({
  contextType,
  contextId,
  code,
  error,
  expected,
  onClose,
  className = '',
}: DebugAssistantProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [debugHelp, setDebugHelp] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  const requestDebugHelp = useCallback(async () => {
    if (isLoading) return;

    setIsLoading(true);
    setErrorMsg(null);

    try {
      const response = await fetch('/api/ai/debug', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          error,
          expected,
          context_type: contextType,
          context_id: contextId,
        }),
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error ?? 'Failed to get debug help');
      }

      const data = await response.json();
      setDebugHelp(data.debugHelp);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to get debug help');
    } finally {
      setIsLoading(false);
    }
  }, [contextType, contextId, code, error, expected, isLoading]);

  // Auto-request on mount
  // useEffect(() => {
  //   requestDebugHelp();
  // }, [requestDebugHelp]);

  return (
    <div className={`fixed inset-y-0 right-0 z-50 w-96 bg-white dark:bg-gray-900 shadow-xl border-l border-gray-200 dark:border-gray-700 flex flex-col ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
            <svg className="w-5 h-5 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
            </svg>
          </div>
          <div>
            <h3 className="font-semibold text-gray-900 dark:text-white">Debug Assistant</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">AI-powered debugging help</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          aria-label="Close debug assistant"
        >
          <svg className="w-5 h-5 text-gray-600 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {/* Error Context */}
        <div className="space-y-4">
          <h4 className="font-medium text-gray-900 dark:text-white">Error Context</h4>
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3">
            <p className="text-sm font-medium text-red-800 dark:text-red-200">Error</p>
            <p className="text-sm text-red-700 dark:text-red-300 mt-1 font-mono">{error}</p>
          </div>
          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
            <p className="text-sm font-medium text-blue-800 dark:text-blue-200">Expected Behavior</p>
            <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">{expected}</p>
          </div>
        </div>

        {/* Code */}
        <div className="space-y-2">
          <h4 className="font-medium text-gray-900 dark:text-white">Your Code</h4>
          <pre className="bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-3 max-h-64 overflow-auto">
            <code className="text-sm text-gray-900 dark:text-gray-100 font-mono">{code}</code>
          </pre>
        </div>

        {/* Debug Help */}
        {debugHelp && (
          <div className="space-y-2 border-t border-gray-200 dark:border-gray-700 pt-4">
            <h4 className="font-medium text-gray-900 dark:text-white flex items-center gap-2">
              <svg className="w-5 h-5 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Debug Assistance
            </h4>
            <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4">
              <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap text-green-800 dark:text-green-200">
                {debugHelp}
              </div>
            </div>
          </div>
        )}

        {/* Request Button */}
        {!debugHelp && !isLoading && (
          <button
            onClick={requestDebugHelp}
            className="w-full px-4 py-3 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 transition-colors flex items-center justify-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Get Debug Help
          </button>
        )}

        {isLoading && (
          <div className="text-center py-4">
            <div className="inline-flex items-center gap-2 text-gray-600 dark:text-gray-400">
              <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              <span>Analyzing your code...</span>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3 text-red-700 dark:text-red-300 text-sm">
            {errorMsg}
          </div>
        )}
      </div>

      {/* Tips */}
      <div className="p-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
        <p className="text-xs text-gray-600 dark:text-gray-400 text-center">
          The AI will analyze your code and error to help you understand the bug without giving away the solution.
        </p>
      </div>
    </div>
  );
}