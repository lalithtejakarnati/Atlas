/**
 * Phase 8: Projects & Portfolio
 * Monaco Editor Component
 * Wrapper around Monaco Editor with custom toolbar and language support
 */

'use client';

import dynamic from 'next/dynamic';
import { ComponentType } from 'react';

interface MonacoEditorProps {
  path: string;
  language: string;
  value: string;
  onChange: (value: string) => void;
  theme?: string;
  height?: string;
  readOnly?: boolean;
  minimap?: boolean;
  lineNumbers?: boolean;
  wordWrap?: 'on' | 'off' | 'wordWrapColumn' | 'bounded';
  onExecute?: (code: string, language: string) => Promise<string>;
}

const MonacoEditor = dynamic(() => import('./MonacoEditorClient').then(mod => mod.MonacoEditorClient), {
  ssr: false,
  loading: () => <MonacoEditorFallback />,
}) as ComponentType<MonacoEditorProps>;

// Ensure onExecute is passed through
(MonacoEditor as any).displayName = 'MonacoEditor';

export { MonacoEditor };

function MonacoEditorFallback() {
  return (
    <div className="flex-1 flex items-center justify-center bg-gray-100 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
      <div className="text-center text-gray-500 dark:text-gray-400">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
        <p>Loading Monaco Editor...</p>
      </div>
    </div>
  );
}