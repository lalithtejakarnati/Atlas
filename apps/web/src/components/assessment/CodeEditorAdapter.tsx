"use client";

import { CodeEditor } from '@/components/code-editor';
import type { CodeEditorProps } from '@/components/code-editor';
import type { Language } from '@/lib/execution/types';

interface AssessmentCodeEditorProps {
  language: Language;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  readOnly?: boolean;
  height?: number;
  theme?: 'vs-dark' | 'vs' | 'hc-black';
}

/**
 * Adapter for CodeEditor to work in assessment context.
 * Provides no-op implementations for execution-related callbacks
 * since assessment code execution happens server-side via Pyodide/PGlite.
 */
export function CodeEditorAdapter({
  language,
  value,
  onChange,
  disabled = false,
  readOnly = false,
  height = 400,
  theme = 'vs-dark',
}: AssessmentCodeEditorProps) {
  // No-op handlers for execution callbacks (not used in assessment)
  const noop = () => {};

  return (
    <CodeEditor
      language={language}
      value={value}
      onChange={onChange}
      onRun={noop}
      onReset={noop}
      onClear={noop}
      executionStatus="ready"
      executionResult={undefined}
      readOnly={readOnly || disabled}
      height={height}
      theme={theme}
    />
  );
}