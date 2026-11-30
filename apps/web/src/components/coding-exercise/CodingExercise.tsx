// Coding Exercise component for Phase 4
// This file will be called by:
// - apps/web/src/app/learning/[journey]/[course]/[lesson]/page.tsx (interactive-exercise renderer)
// No existing file serves this purpose - new Phase 4 exercise component
// Data schemas: reads ExerciseConfig, ExerciseState, writes ValidationResult
// User instruction: "Integrate exercises naturally into the existing lesson experience. A learner should be able to encounter a coding exercise."

"use client";

import {
  Play,
  RotateCcw,
  CheckCircle,
  XCircle,
  AlertCircle,
  Loader2,
  Save,
  Zap,
  Database,
  Terminal,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useEffect, useCallback, useRef } from 'react';

import { Button } from '@/components/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/card';
import { CodeEditor } from '@/components/code-editor';
import { analytics } from '@/lib/analytics';
import { runPython, query, exec, isPyodideReady, isPGliteReady, isPGliteLoading, initPyodide } from '@/lib/execution';
import type { ExerciseConfig, ExerciseState, ValidationResult, ExecutionResult, ExecutionStatus, Language } from '@/lib/execution/types';
import { validatePython, validateSQL } from '@/lib/validation';

export interface CodingExerciseProps {
  challengeId: string;
  lessonId: string;
  userId: string;
  onExerciseComplete?: () => void;
}

const INITIAL_STATUS: ExecutionStatus = 'idle';

export function CodingExercise({ challengeId, lessonId, userId, onExerciseComplete }: CodingExerciseProps) {
  const router = useRouter();

  // Exercise configuration (fetched from server)
  const [config, setConfig] = useState<ExerciseConfig | null>(null);
  const [configLoading, setConfigLoading] = useState(true);
  const [configError, setConfigError] = useState<string | null>(null);

  // User exercise state
  const [exerciseState, setExerciseState] = useState<ExerciseState | null>(null);
  const [stateLoading, setStateLoading] = useState(true);
  const [stateError, setStateError] = useState<string | null>(null);

  // Editor state
  const [sourceCode, setSourceCode] = useState('');
  const sourceCodeRef = useRef('');
  const [executionStatus, setExecutionStatus] = useState<ExecutionStatus>(INITIAL_STATUS);
  const [executionResult, setExecutionResult] = useState<ExecutionResult | null>(null);
  const [validationResult, setValidationResult] = useState<ValidationResult | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Runtime ready states
  const [pyodideReady, setPyodideReady] = useState(false);
  const [pgliteReady, setPGliteReady] = useState(false);

  // Debounce timer for auto-save
  const saveTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Fetch exercise configuration
  const fetchConfig = useCallback(async () => {
    try {
      const response = await fetch(`/api/challenges/${challengeId}`, { credentials: 'include' });
      if (!response.ok) {
        throw new Error('Failed to fetch exercise configuration');
      }
      const data = await response.json();
      console.log('[CodingExercise] fetchConfig data:', JSON.stringify(data, null, 2));
      setConfig(data);
      // Track exercise_started
      if (data.starterCode) {
        analytics.trackExerciseStarted(
          challengeId,
          data.language === 'python' ? 'coding' : data.language === 'sql' ? 'sql' : 'coding',
          lessonId,
          data.starterCode.length
        );
      }
    } catch (error) {
      setConfigError(error instanceof Error ? error.message : 'Unknown error');
    } finally {
      setConfigLoading(false);
    }
  }, [challengeId, lessonId]);

  // Fetch user exercise state
  const fetchState = useCallback(async () => {
    try {
      const response = await fetch(`/api/exercise-state?challenge_id=${challengeId}`, { credentials: 'include' });
      if (response.ok) {
        const data = await response.json();
        if (data.state) {
          setExerciseState(data.state);
          setSourceCode(data.state.source_code);
        }
      }
    } catch (error) {
      setStateError(error instanceof Error ? error.message : 'Unknown error');
    } finally {
      setStateLoading(false);
    }
  }, [challengeId]);

  // Save exercise state
  // Called by: handleRun (line 345) when validation passes, debouncedSave (line 158) for auto-save
  // Reads: ExerciseState schema from '@/lib/execution/types'
  // Writes: exercise_state table via /api/exercise-state POST
  const saveState = useCallback(async (code: string, updates: Partial<ExerciseState> = {}) => {
    setIsSaving(true);
    setSaveError(null);

    try {
      // API expects snake_case for database columns
      console.log('[CodingExercise] saveState called with:', { challengeId, code: code.substring(0, 50), updates });
      const response = await fetch('/api/exercise-state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challenge_id: challengeId,
          source_code: code,
          solved: updates.solved,
          last_execution_status: (updates as any).lastExecutionStatus,
          last_execution_output: (updates as any).lastExecutionOutput,
          last_execution_error: (updates as any).lastExecutionError,
        }),
        credentials: 'include',
      });

      console.log('[CodingExercise] saveState response status:', response.status);
      if (!response.ok) {
        const errorData = await response.json();
        console.error('[CodingExercise] saveState error response:', errorData);
        throw new Error(errorData.error || 'Failed to save exercise state');
      }

      const data = await response.json();
      console.log('[CodingExercise] saveState success, data:', data);
      setExerciseState(data.state);
      return true;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Failed to save';
      console.error('[CodingExercise] saveState error:', errorMsg);
      setSaveError(errorMsg);
      throw error; // Re-throw so caller knows save failed
    } finally {
      setIsSaving(false);
    }
  }, [challengeId]);

  // Debounced auto-save
  const debouncedSave = useCallback((code: string) => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = setTimeout(() => {
      // Only auto-save non-solved state; don't overwrite solved=true
      if (!exerciseState?.solved) {
        saveState(code);
      }
    }, 1000);
  }, [saveState, exerciseState?.solved]);

  // Initialize runtimes
  useEffect(() => {
    console.log('[CodingExercise] useEffect init, config:', config);

    // Start Pyodide initialization immediately for Python exercises
    if (config?.language === 'python') {
      console.log('[CodingExercise] Triggering Pyodide initialization');
      initPyodide().catch(err => console.error('[CodingExercise] Pyodide init failed:', err));
    }

    // Start PGlite initialization immediately for SQL exercises
    if (config?.language === 'sql') {
      console.log('[CodingExercise] Triggering PGlite initialization');
      isPGliteLoading(); // This triggers initialization
    }

    // If not an in-browser executed language, no runtime polling needed
    if (config?.language !== 'python' && config?.language !== 'sql') {
      return;
    }

    // Check periodically until ready
    const interval = setInterval(() => {
      setPyodideReady(isPyodideReady());
      setPGliteReady(isPGliteReady());
      console.log('[CodingExercise] Runtime check - pyodide:', isPyodideReady(), 'pglite:', isPGliteReady());
      if (isPyodideReady() && isPGliteReady()) {
        clearInterval(interval);
      }
    }, 500);
    return () => clearInterval(interval);
  }, [config]);

  // Load config and state on mount
  useEffect(() => {
    fetchConfig();
    fetchState();
  }, [fetchConfig, fetchState]);

  // Auto-save when source code changes
  useEffect(() => {
    if (sourceCode && !stateLoading) {
      debouncedSave(sourceCode);
    }
    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, [sourceCode, stateLoading, debouncedSave]);

  // Handle code change
  const handleCodeChange = useCallback((code: string) => {
    sourceCodeRef.current = code;
    setSourceCode(code);
    // Clear previous results when code changes
    setExecutionResult(null);
    setValidationResult(null);
  }, []);

  // Run code
  const handleRun = useCallback(async () => {
    const code = sourceCodeRef.current || sourceCode;
    if (!config || !code.trim()) return;

    const executionStartTime = Date.now();
    // Track code_execution_started
    if (config.language === 'python' || config.language === 'sql') {
      analytics.trackCodeExecutionStarted(challengeId, config.language, code.length);
    }

    setExecutionStatus('running');
    setExecutionResult(null);
    setValidationResult(null);

    try {
      let result: ExecutionResult;

      if (config.language === 'python') {
        // Ensure Pyodide is ready
        if (!isPyodideReady()) {
          setExecutionStatus('initializing');
          // Wait for Pyodide
          let attempts = 0;
          while (!isPyodideReady() && attempts < 60) {
            await new Promise((r) => setTimeout(r, 500));
            attempts++;
          }
        }
        console.log('[CodingExercise] Running Python code:', code.substring(0, 100));
        result = await runPython(code);
        console.log('[CodingExercise] Python result:', result);
      } else if (config.language === 'sql') {
        // Ensure PGlite is ready
        if (!isPGliteReady()) {
          setExecutionStatus('initializing');
          let attempts = 0;
          while (!isPGliteReady() && attempts < 60) {
            await new Promise((r) => setTimeout(r, 500));
            attempts++;
          }
        }

        console.log('[CodingExercise] Running SQL code:', code.substring(0, 100));

        // For SQL, we need to handle both queries and statements
        const trimmed = code.trim().toLowerCase();
        if (trimmed.startsWith('select') || trimmed.startsWith('with')) {
          console.log('[CodingExercise] Calling query() for SELECT');
          result = await query(code);
        } else {
          console.log('[CodingExercise] Calling exec() for statement');
          result = await exec(code);
        }
        console.log('[CodingExercise] SQL result:', result);
      } else {
        // Unsupported in-browser execution language (JavaScript, TypeScript, HTML)
        // Handled as a structured code-review & syntax practice exercise
        result = {
          status: 'success',
          stdout: `Saved implementation for ${config.language.toUpperCase()}.\nNote: In-browser sandboxed execution is active for Python (Pyodide) and SQL (PGlite).\nThis challenge is evaluated in Code Review mode.`,
          stderr: '',
          executionTimeMs: 1,
        };
      }

      setExecutionResult(result);
      const executionTimeMs = Date.now() - executionStartTime;
      setExecutionStatus(result.status === 'success' ? 'success' : 'error');

      // Track code execution result
      if (config.language === 'python') {
        if (result.status === 'success') {
          analytics.trackCodeExecutionSucceeded(challengeId, 'python', executionTimeMs, result.stdout?.length || 0);
        } else {
          const errorType = result.stderr?.includes('SyntaxError') ? 'syntax' :
                           result.stderr?.includes('Timeout') ? 'timeout' : 'runtime';
          analytics.trackCodeExecutionFailed(challengeId, 'python', executionTimeMs, errorType, result.stderr || result.error || 'Unknown error');
        }
      } else if (config.language === 'sql') {
        if (result.status === 'success') {
          analytics.trackSqlExecutionSucceeded(challengeId, executionTimeMs, result.result?.length || 0);
        } else {
          const errorType = result.stderr?.includes('syntax') ? 'syntax' :
                           result.stderr?.includes('schema') ? 'schema' : 'runtime';
          analytics.trackSqlExecutionFailed(challengeId, executionTimeMs, errorType, result.stderr || result.error || 'Unknown error');
        }
      }

      // Run validation if execution succeeded
      if (result.status === 'success') {
        let validation: ValidationResult;
        if (config.language === 'python') {
          validation = validatePython({
            language: 'python',
            userCode: code,
            config,
            executionResult: result,
          });
        } else if (config.language === 'sql') {
          validation = validateSQL({
            language: 'sql',
            userCode: code,
            config,
            executionResult: result,
          });
        } else {
          const isNonEmpty = code.trim().length > 0;
          validation = {
            passed: isNonEmpty,
            message: isNonEmpty
              ? `${config.language.toUpperCase()} code recorded. Compare your solution with reference patterns.`
              : 'Please enter your code before submitting.',
          };
        }

        console.log('[CodingExercise] Validation result:', validation);

        setValidationResult(validation);
        setExecutionStatus(validation.passed ? 'success' : 'validation_failed');

        // If validation passed, mark as solved (exerciseState may be null on first attempt)
        if (validation.passed) {
          try {
            await saveState(code, { solved: true, lastExecutionStatus: 'success' });
          } catch (saveError) {
            console.error('[CodingExercise] Failed to save solved state:', saveError);
            // Don't overwrite solved state with error - just log and continue
            // The UI shows solved based on validationResult.passed
          }
          // Track exercise_completed
          const testCases = config.validation?.testCases || [];
          analytics.trackExerciseCompleted(
            challengeId,
            true,
            testCases.length,
            testCases.filter((tc: any) => tc.passed).length || 0,
            Math.round((Date.now() - executionStartTime) / 1000),
            0, // hints used - not tracked yet
            code.length
          );
          onExerciseComplete?.();
        } else {
          await saveState(code, {
            lastExecutionStatus: 'validation_failed',
            lastExecutionOutput: result.stdout,
            lastExecutionError: result.stderr,
          });
        }
      } else {
        await saveState(code, {
          lastExecutionStatus: 'error',
          lastExecutionOutput: '',
          lastExecutionError: result.stderr,
        });
      }
    } catch (error) {
      const errorResult: ExecutionResult = {
        status: 'error',
        stdout: '',
        stderr: error instanceof Error ? error.message : 'Unknown error',
        error: error instanceof Error ? error.message : 'Unknown error',
        executionTimeMs: 0,
      };
      setExecutionResult(errorResult);
      setExecutionStatus('error');
      await saveState(code, {
        lastExecutionStatus: 'error',
        lastExecutionError: errorResult.error,
      });
    }
  }, [config, sourceCode, saveState, onExerciseComplete]);

  // Reset to starter code
  const handleReset = useCallback(() => {
    if (config) {
      setSourceCode(config.starterCode);
      setExecutionResult(null);
      setValidationResult(null);
      setExecutionStatus(INITIAL_STATUS);
    }
  }, [config]);

  // Clear editor
  const handleClear = useCallback(() => {
    setSourceCode('');
    setExecutionResult(null);
    setValidationResult(null);
    setExecutionStatus(INITIAL_STATUS);
  }, []);

  // Loading state
  if (configLoading || stateLoading) {
    return (
      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="p-6">
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <span className="ml-3 text-muted-foreground">Loading exercise...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Error state
  if (configError || !config) {
    return (
      <Card className="border-destructive/20 bg-destructive/5">
        <CardContent className="p-6">
          <div className="flex items-center gap-3 text-destructive">
            <AlertCircle className="h-6 w-6" />
            <div>
              <p className="font-medium">Failed to load exercise</p>
              <p className="text-sm text-muted-foreground">{configError || 'Unknown error'}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Consider exercise solved if either persisted state shows solved OR current validation passed
  const isSolved = exerciseState?.solved || validationResult?.passed || false;
  const lastStatus = exerciseState?.lastExecutionStatus || 'not_run';

  return (
    <Card className="border-primary/20 bg-primary/5">
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-primary" />
              {config.title}
            </CardTitle>
            <CardDescription>{config.description}</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            {isSolved && (
              <Button variant="default" disabled className="gap-1">
                <CheckCircle className="h-4 w-4 text-green-600" />
                <span className="text-green-600">Solved</span>
              </Button>
            )}
            <span className="px-2 py-1 text-xs rounded-full bg-muted text-muted-foreground uppercase tracking-wider">
              {config.language.toUpperCase()}
            </span>
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-0">
        {/* Validation feedback */}
        {validationResult && (
          <div
            className={`mb-4 p-4 rounded-lg border ${
              validationResult.passed
                ? 'bg-green-500/10 border-green-500/20 text-green-600 dark:text-green-400'
                : 'bg-red-500/10 border-red-500/20 text-red-600 dark:text-red-400'
            }`}
          >
            <div className="flex items-center gap-2">
              {validationResult.passed ? (
                <CheckCircle className="h-5 w-5" />
              ) : (
                <XCircle className="h-5 w-5" />
              )}
              <p className="font-medium">{validationResult.message}</p>
            </div>
            {validationResult.details && (
              <details className="mt-2 text-sm">
                <summary className="cursor-pointer opacity-70 hover:opacity-100">Details</summary>
                <div className="mt-2 font-mono text-xs whitespace-pre-wrap">
                  {validationResult.details.expected && (
                    <>
                      <div className="text-muted-foreground">Expected:</div>
                      <div>{validationResult.details.expected}</div>
                    </>
                  )}
                  {validationResult.details.actual && (
                    <>
                      <div className="text-muted-foreground mt-2">Actual:</div>
                      <div>{validationResult.details.actual}</div>
                    </>
                  )}
                  {validationResult.details.testCases && (
                    <div className="mt-2 space-y-1">
                      {validationResult.details.testCases.map((tc, i) => (
                        <div key={i} className="flex items-center gap-2 text-xs">
                          {tc.passed ? (
                            <CheckCircle className="h-3 w-3 text-green-600" />
                          ) : (
                            <XCircle className="h-3 w-3 text-red-600" />
                          )}
                          <span>{tc.name}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </details>
            )}
          </div>
        )}

        {/* Last execution status indicator */}
        {lastStatus !== 'not_run' && !validationResult && (
          <div className="mb-4 p-3 rounded-lg bg-muted/50 border">
            <div className="flex items-center gap-2 text-sm">
              {lastStatus === 'success' && <CheckCircle className="h-4 w-4 text-green-600" />}
              {lastStatus === 'error' && <XCircle className="h-4 w-4 text-red-600" />}
              {lastStatus === 'validation_failed' && <AlertCircle className="h-4 w-4 text-orange-600" />}
              <span className="capitalize text-muted-foreground">
                Last run: {lastStatus.replace('_', ' ')}
              </span>
            </div>
          </div>
        )}

        {/* Unsupported in-browser language review notice */}
        {config.language !== 'python' && config.language !== 'sql' && (
          <div className="mb-4 p-3 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200">
            <div className="flex items-center gap-2 text-sm font-medium">
              <AlertCircle className="h-4 w-4" />
              <span>Code Review & Syntax Mode</span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              In-browser execution is currently supported for Python (Pyodide) and SQL (PGlite). This {config.language.toUpperCase()} exercise operates in code-review mode: edit your code, verify syntax, and submit for self-assessment.
            </p>
          </div>
        )}

        {/* Code Editor */}
        <div className="h-[500px]">
          <CodeEditor
            language={config.language}
            value={sourceCode}
            onChange={handleCodeChange}
            onRun={handleRun}
            onReset={handleReset}
            onClear={handleClear}
            executionStatus={executionStatus}
            executionResult={executionResult ?? undefined}
            height={500}
            onHint={() => analytics.trackHintRequested(challengeId, 0, 'progressive')}
            showHint={config.language === 'python' || config.language === 'sql'}
          />
        </div>

        {/* Starter code hint */}
        {sourceCode === '' && config.starterCode && (
          <div className="mt-3 p-3 bg-muted/50 rounded-lg border">
            <p className="text-sm text-muted-foreground">
              Starter code available. Click <Button variant="ghost" size="sm" onClick={handleReset}>Reset</Button> to load it.
            </p>
          </div>
        )}

        {/* Save status */}
        {(isSaving || saveError) && (
          <div className="mt-3 flex items-center gap-2 text-sm">
            {isSaving && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
            {saveError && <span className="text-destructive">{saveError}</span>}
            {!saveError && isSaving && <span className="text-muted-foreground">Saving...</span>}
          </div>
        )}
      </CardContent>
    </Card>
  );
}