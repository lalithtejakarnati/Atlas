// Monaco Editor wrapper component for Phase 4
// This file will be called by:
// - apps/web/src/components/coding-exercise/CodingExercise.tsx (imports CodeEditor)
// No existing file serves this purpose - new Phase 4 editor component
// Data schemas: reads/writes code string, handles onChange, onRun callbacks, ExecutionResult, ExecutionStatus, Language
// User instruction: "Implement a real browser-based code editor. Monaco Editor if already compatible."

"use client";

import Editor, { type Monaco } from '@monaco-editor/react';
import { Play, RotateCcw, Trash2, CheckCircle, XCircle, Loader2, Lightbulb } from 'lucide-react';
import { useRef, useEffect, useState, useCallback } from 'react';

import { Button } from '@/components/button';
import type { ExecutionResult, ExecutionStatus, Language } from '@/lib/execution/types';

export interface CodeEditorProps {
  language: Language;
  value: string;
  onChange: (value: string) => void;
  onRun: () => void;
  onReset: () => void;
  onClear: () => void;
  executionStatus: ExecutionStatus;
  executionResult?: ExecutionResult;
  readOnly?: boolean;
  height?: number;
  theme?: 'vs-dark' | 'vs' | 'hc-black';
  onHint?: () => void;
  showHint?: boolean;
}

const DEFAULT_CODE: Record<Language, string> = {
  python: '# Write your Python code here\ndef hello():\n    print("Hello, World!")\n\nhello()',
  sql: '-- Write your SQL query here\nSELECT 1 as test;',
  javascript: '// Write your JavaScript code here\nfunction hello() {\n  console.log("Hello, World!");\n}\n\nhello();',
  typescript: '// Write your TypeScript code here\nfunction hello(name: string): string {\n  return `Hello, ${name}!`;\n}\n\nconsole.log(hello("World"));',
  html: '<!DOCTYPE html>\n<html>\n<head>\n  <title>Hello</title>\n</head>\n<body>\n  <h1>Hello, World!</h1>\n</body>\n</html>',
};

const STARTER_CODE: Record<Language, string> = {
  python: '# Your solution here',
  sql: '-- Your query here',
  javascript: '// Your JavaScript code here',
  typescript: '// Your TypeScript code here',
  html: '<!-- Your HTML here -->',
};

export function CodeEditor({
  language,
  value,
  onChange,
  onRun,
  onReset,
  onClear,
  executionStatus,
  executionResult,
  readOnly = false,
  height = 400,
  theme = 'vs-dark',
  onHint,
  showHint = false,
}: CodeEditorProps) {
  const editorRef = useRef<Monaco | null>(null);
  const [isEditorReady, setIsEditorReady] = useState(false);
  const [showOutput, setShowOutput] = useState(false);

  // Handle editor mount
  const handleEditorDidMount = useCallback((editor: any) => {
    editorRef.current = editor;
    setIsEditorReady(true);

    // Set up formatting on paste
    editor.onDidPaste(() => {
      editor.getAction('editor.action.formatDocument').run();
    });
  }, []);

  // Handle editor value change
  const handleEditorChange = useCallback((newValue: string | undefined) => {
    if (newValue !== undefined) {
      onChange(newValue);
    }
  }, [onChange]);

  // Run code with current editor value
  const handleRun = useCallback(() => {
    if (editorRef.current) {
      const currentValue = editorRef.current.getValue();
      onChange(currentValue);
    }
    onRun();
  }, [onChange, onRun]);

  // Reset to starter code
  const handleReset = useCallback(() => {
    if (editorRef.current) {
      editorRef.current.setValue(STARTER_CODE[language]);
    }
    onChange(STARTER_CODE[language]);
    onReset();
  }, [language, onChange, onReset]);

  // Clear editor
  const handleClear = useCallback(() => {
    if (editorRef.current) {
      editorRef.current.setValue('');
    }
    onChange('');
    onClear();
  }, [onChange, onClear]);

  // Get language identifier for Monaco
  const getMonacoLanguage = (lang: Language): string => {
    switch (lang) {
      case 'python':
        return 'python';
      case 'sql':
        return 'sql';
      case 'javascript':
        return 'javascript';
      case 'typescript':
        return 'typescript';
      case 'html':
        return 'html';
      default:
        return 'plaintext';
    }
  };

  // Format execution time
  const formatTime = (ms: number): string => {
    if (ms < 1000) return `${ms.toFixed(0)}ms`;
    return `${(ms / 1000).toFixed(2)}s`;
  };

  return (
    <div className="flex flex-col h-full bg-background border rounded-lg overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center gap-2 p-2 border-b bg-muted/50">
        <div className="flex items-center gap-1">
          <span className="text-xs text-muted-foreground uppercase tracking-wider">
            {language.toUpperCase()}
          </span>
          <span className="w-px h-4 bg-border mx-1" />
        </div>

        <div className="flex-1" />

        {/* Action buttons */}
        <div className="flex items-center gap-1">
          <Button
            variant={executionStatus === 'running' ? 'default' : 'outline'}
            size="icon"
            onClick={handleRun}
            disabled={executionStatus === 'running' || executionStatus === 'initializing' || readOnly}
            title="Run code (Ctrl+Enter)"
            aria-label="Run code"
          >
            {executionStatus === 'running' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-4 w-4" />
            )}
          </Button>

          {showHint && onHint && (
            <Button
              variant="outline"
              size="icon"
              onClick={onHint}
              disabled={executionStatus === 'running' || readOnly}
              title="Get a hint"
              aria-label="Get a hint"
            >
              <Lightbulb className="h-4 w-4 text-amber-500" />
            </Button>
          )}

          <Button
            variant="outline"
            size="icon"
            onClick={handleReset}
            disabled={executionStatus === 'running' || readOnly}
            title="Reset to starter code"
            aria-label="Reset to starter code"
          >
            <RotateCcw className="h-4 w-4" />
          </Button>

          <Button
            variant="outline"
            size="icon"
            onClick={handleClear}
            disabled={executionStatus === 'running' || readOnly}
            title="Clear editor"
            aria-label="Clear editor"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Editor */}
      <div className="flex-1 relative min-h-0">
        <Editor
          height={`${height}px`}
          language={getMonacoLanguage(language)}
          theme={theme}
          value={value}
          onChange={handleEditorChange}
          onMount={handleEditorDidMount}
          options={{
            minimap: { enabled: false },
            fontSize: 14,
            lineNumbers: 'on',
            scrollBeyondLastLine: false,
            automaticLayout: true,
            tabSize: language === 'python' ? 4 : 2,
            insertSpaces: true,
            wordWrap: 'on',
            bracketPairColorization: { enabled: true },
            renderLineHighlight: 'all',
            readOnly,
          }}
          // Custom command for Ctrl+Enter
          beforeMount={(monaco) => {
            monaco.editor.addCommand({
              id: 'coding-exercise-run',
              keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter],
              run: () => {
                handleRun();
              },
            });
          }}
        />

        {/* Loading overlay */}
        {(executionStatus === 'initializing' || executionStatus === 'ready') && !isEditorReady && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/90 z-10">
            <div className="text-center">
              <Loader2 className="h-8 w-8 animate-spin mx-auto mb-2 text-primary" />
              <p className="text-sm text-muted-foreground">
                {executionStatus === 'initializing'
                  ? `Loading ${language} runtime...`
                  : 'Preparing editor...'}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Output panel */}
      {showOutput && executionResult && (
        <div className="border-t bg-muted/30 max-h-64 overflow-auto">
          <div className="flex items-center justify-between p-2 border-b bg-muted/50">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Output
            </span>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowOutput(false)}
              aria-label="Close output"
            >
              <XCircle className="h-4 w-4" />
            </Button>
          </div>
          <div className="p-3 font-mono text-sm">
            {executionResult.status === 'success' && (
              <>
                {executionResult.stdout && (
                  <div className="text-green-600 dark:text-green-400 whitespace-pre-wrap">
                    {executionResult.stdout}
                  </div>
                )}
                {executionResult.result && executionResult.result.length > 0 && (
                  <div className="mt-2 text-blue-600 dark:text-blue-400 whitespace-pre-wrap">
                    {JSON.stringify(executionResult.result, null, 2)}
                  </div>
                )}
                {!executionResult.stdout && !executionResult.result && (
                  <span className="text-muted-foreground">(no output)</span>
                )}
                <div className="mt-2 text-xs text-muted-foreground">
                  Execution time: {formatTime(executionResult.executionTimeMs)}
                </div>
              </>
            )}
            {executionResult.status === 'error' && (
              <div className="text-red-600 dark:text-red-400 whitespace-pre-wrap">
                {executionResult.stderr || executionResult.error}
              </div>
            )}
            {executionResult.status === 'timeout' && (
              <div className="text-orange-600 dark:text-orange-400">
                Execution timed out
              </div>
            )}
          </div>
        </div>
      )}

      {/* Show output button when there's a result but panel is closed */}
      {executionResult && !showOutput && (
        <div className="border-t bg-muted/30 px-3 py-2">
          <Button
            variant="ghost"
            size="sm"
            className="w-full"
            onClick={() => setShowOutput(true)}
          >
            {executionResult.status === 'success' ? (
              <>
                <CheckCircle className="h-4 w-4 mr-2 text-green-600" />
                Execution succeeded - Click to view output
              </>
            ) : executionResult.status === 'error' ? (
              <>
                <XCircle className="h-4 w-4 mr-2 text-red-600" />
                Execution failed - Click to view error
              </>
            ) : (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Execution timed out - Click to view
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}