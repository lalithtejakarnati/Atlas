/**
 * Phase 13: Practice Generator Component
 * Interactive practice exercises with deterministic validation
 */

'use client';

import React, { useState, useEffect, useCallback } from 'react';

import { PracticeInstance } from '@/lib/ai/types';

// ============================================================================
// TYPES
// ============================================================================

export interface PracticeGeneratorProps {
  practice: PracticeInstance;
  onSubmit: (response: string) => Promise<{ valid: boolean; score: number; feedback: string }>;
  onHint?: () => Promise<string>;
  onComplete?: (score: number) => void;
  readOnly?: boolean;
}

export interface ValidationResult {
  valid: boolean;
  score: number;
  feedback: string;
  details?: Record<string, unknown>;
}

// ============================================================================
// PRACTICE GENERATOR MAIN COMPONENT
// ============================================================================

export function PracticeGenerator({
  practice,
  onSubmit,
  onHint,
  onComplete,
  readOnly = false
}: PracticeGeneratorProps) {
  const [response, setResponse] = useState(practice.studentResponse ?? practice.starterCode ?? '');
  const [status, setStatus] = useState<'idle' | 'running' | 'success' | 'error'>(practice.status === 'completed' ? 'success' : 'idle');
  const [validationResult, setValidationResult] = useState<ValidationResult | null>(
    practice.validationResult ? {
      valid: practice.validationResult.valid as boolean,
      score: practice.score ?? 0,
      feedback: practice.feedback ?? '',
      details: practice.validationResult
    } : null
  );
  const [hintsUsed, setHintsUsed] = useState(0);
  const [currentHint, setCurrentHint] = useState<string | null>(null);
  const [showSolution, setShowSolution] = useState(false);

  // Load starter code if no response yet
  useEffect(() => {
    if (!response && practice.starterCode) {
      setResponse(practice.starterCode);
    }
  }, [practice.starterCode, response]);

  const handleSubmit = useCallback(async () => {
    if (readOnly) return;

    setStatus('running');
    try {
      const result = await onSubmit(response);
      setValidationResult(result);
      setStatus(result.valid ? 'success' : 'error');

      if (result.valid && onComplete) {
        onComplete(result.score);
      }
    } catch (err) {
      setStatus('error');
      setValidationResult({
        valid: false,
        score: 0,
        feedback: err instanceof Error ? err.message : 'Submission failed',
      });
    }
  }, [response, onSubmit, onComplete, readOnly]);

  const handleHint = useCallback(async () => {
    if (!onHint) return;

    try {
      const hint = await onHint();
      setCurrentHint(hint);
      setHintsUsed(prev => prev + 1);
    } catch (err) {
      console.error('Failed to get hint:', err);
    }
  }, [onHint]);

  const handleReset = useCallback(() => {
    setResponse(practice.starterCode ?? '');
    setStatus('idle');
    setValidationResult(null);
    setCurrentHint(null);
    setShowSolution(false);
  }, [practice.starterCode]);

  const getPracticeTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      guided_exercise: 'Guided Exercise',
      debugging: 'Debugging Challenge',
      code_completion: 'Code Completion',
      concept_check: 'Concept Check',
      sql_query: 'SQL Query',
      mini_project: 'Mini Project',
    };
    return labels[type] || type;
  };

  const vc = practice.validationConfig ?? {};
  const hints = (Array.isArray(vc.hints) ? vc.hints : []) as string[];
  const options = (Array.isArray(vc.options) ? vc.options : []) as string[];
  const estimatedMinutes = typeof vc.estimated_minutes === 'number' ? vc.estimated_minutes : undefined;

  return (
    <div className="practice-generator" data-practice-type={vc.type || 'unknown'}>
      {/* Header */}
      <div className="practice-header">
        <div className="practice-type-badge">{getPracticeTypeLabel((vc.type as string) || 'unknown')}</div>
        <h3 className="practice-title">{practice.prompt}</h3>
        {estimatedMinutes && (
          <span className="practice-duration">⏱ ~{estimatedMinutes} min</span>
        )}
      </div>

      {/* Hints */}
      {practice.templateId && hints && (
        <div className="practice-hints">
          <details className="hints-container">
            <summary>Hints ({hintsUsed}/{Array.isArray(hints) ? hints.length : 0} used)</summary>
            <div className="hints-list">
              {currentHint && (
                <div className="current-hint">
                  <strong>Current hint:</strong> {currentHint}
                </div>
              )}
              {(Array.isArray(hints) ? hints as string[] : []).map((hint: string, i: number) => (
                <div key={i} className={`hint-item ${i < hintsUsed ? 'used' : ''}`}>
                  {hint}
                </div>
              )) as React.ReactNode}
              {!currentHint && hintsUsed === 0 && (
                <button onClick={handleHint} className="btn btn-secondary btn-sm hint-button">
                  Get first hint
                </button>
              )}
            </div>
          </details>
        </div>
      )}

      {/* Editor Area */}
      <div className="practice-editor-area">
        {/* Instructions/Starter Code */}
        <div className="practice-instructions">
          {practice.starterCode && (
            <div className="starter-code-section">
              <label>Starter code:</label>
              <pre><code className={`language-${(vc.language as string) || 'javascript'}`}>{practice.starterCode}</code></pre>
            </div>
          )}
        </div>

        {/* Student Response Editor */}
        <div className="practice-response-section">
          <label>Your solution:</label>
          <textarea
            value={response}
            onChange={(e) => setResponse(e.target.value)}
            className="code-textarea"
            readOnly={readOnly || status === 'success'}
            rows={20}
            spellCheck={false}
          />
        </div>
      </div>

      {/* Actions */}
      <div className="practice-actions">
        {!readOnly && status !== 'success' && (
          <>
            <button
              onClick={handleSubmit}
              disabled={status === 'running'}
              className="btn btn-primary"
            >
              {status === 'running' ? 'Validating...' : 'Submit'}
            </button>
            <button
              onClick={handleReset}
              className="btn btn-secondary"
            >
              Reset
            </button>
            {onHint && (
              <button
                onClick={handleHint}
                className="btn btn-secondary"
              >
                Get Hint ({hintsUsed})
              </button>
            )}
          </>
        )}

        {status === 'success' && (
          <div className="practice-success">
            <span className="success-icon">✓</span>
            <span>Completed! Score: {validationResult?.score}%</span>
            <button onClick={handleReset} className="btn btn-secondary btn-sm">Try Again</button>
          </div>
        )}

        {showSolution && practice.expectedSolution && (
          <details className="solution-reveal">
            <summary>Show expected solution</summary>
            <pre><code className={`language-${(vc.language as string) || 'javascript'}`}>{practice.expectedSolution}</code></pre>
          </details>
        )}

        {validationResult && !validationResult.valid && (
          <div className="practice-feedback error" role="alert">
            <strong>Not quite right:</strong> {validationResult.feedback}
            {validationResult.details && (
              <details>
                <summary>Details</summary>
                <pre>{JSON.stringify(validationResult.details, null, 2)}</pre>
              </details>
            )}
          </div>
        )}

        {validationResult && validationResult.valid && (
          <div className="practice-feedback success" role="status">
            <strong>Great job!</strong> {validationResult.feedback}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// SPECIFIC PRACTICE TYPE COMPONENTS
// ============================================================================

/**
 * Debugging Practice - shows buggy code, student must fix it
 */
export function DebuggingPractice({
  practice,
  onSubmit,
  onComplete
}: PracticeGeneratorProps) {
  const [fixedCode, setFixedCode] = useState(practice.studentResponse ?? practice.starterCode ?? '');
  const [status, setStatus] = useState<'idle' | 'running' | 'success' | 'error'>('idle');
  const [validationResult, setValidationResult] = useState<ValidationResult | null>(null);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [currentHint, setCurrentHint] = useState<string | null>(null);

  const handleSubmit = useCallback(async () => {
    setStatus('running');
    try {
      const result = await onSubmit(fixedCode);
      setValidationResult(result);
      setStatus(result.valid ? 'success' : 'error');
      if (result.valid && onComplete) {
        onComplete(result.score);
      }
    } catch (err) {
      setStatus('error');
      setValidationResult({
        valid: false,
        score: 0,
        feedback: err instanceof Error ? err.message : 'Submission failed',
      });
    }
  }, [fixedCode, onSubmit, onComplete]);

  const handleHint = useCallback(async () => {
    // Would call onHint if provided
    setHintsUsed(prev => prev + 1);
  }, []);

  const handleReset = useCallback(() => {
    setFixedCode(practice.starterCode ?? '');
    setStatus('idle');
    setValidationResult(null);
    setCurrentHint(null);
  }, [practice.starterCode]);

  const bugType = typeof practice.validationConfig?.bug_type === 'string' ? practice.validationConfig.bug_type : undefined;

  return (
    <div className="debugging-practice practice-generator">
      <div className="practice-header">
        <div className="practice-type-badge">Debugging Challenge</div>
        <h3 className="practice-title">{practice.prompt}</h3>
      </div>

      <div className="buggy-code-section">
        <label>Buggy code:</label>
        <pre><code className={`language-${(practice.validationConfig?.language as string) || 'javascript'}`}>{practice.starterCode ?? ''}</code></pre>
        {bugType && (
          <p className="bug-description">
            <span className="bug-type">Bug type: {bugType}</span>
          </p>
        )}
      </div>

      <div className="fix-section">
        <label>Your fix:</label>
        <textarea
          value={fixedCode}
          onChange={(e) => setFixedCode(e.target.value)}
          className="code-textarea"
          rows={15}
          spellCheck={false}
        />
      </div>

      <div className="practice-actions">
        <button onClick={handleSubmit} disabled={status === 'running'} className="btn btn-primary">
          {status === 'running' ? 'Validating...' : 'Submit Fix'}
        </button>
        <button onClick={handleReset} className="btn btn-secondary">Reset</button>
      </div>

      {validationResult && !validationResult.valid && (
        <div className="practice-feedback error" role="alert">
          <strong>Not quite right:</strong> {validationResult.feedback}
        </div>
      )}

      {validationResult && validationResult.valid && (
        <div className="practice-feedback success" role="status">
          <strong>Great job!</strong> {validationResult.feedback}
        </div>
      )}
    </div>
  );
}

/**
 * Code Completion Practice - fill in the blank
 */
export function CodeCompletionPractice({
  practice,
  onSubmit,
  onComplete
}: PracticeGeneratorProps) {
  return (
    <PracticeGenerator
      practice={practice}
      onSubmit={onSubmit}
      onComplete={onComplete}
    />
  );
}

/**
 * Concept Check - multiple choice
 */
export function ConceptCheckPractice({
  practice,
  onSubmit,
  onComplete
}: PracticeGeneratorProps) {
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const options = (practice.validationConfig?.options as string[]) ?? [];

  const handleSubmit = async () => {
    if (selectedOption === null) return;
    await onSubmit(String(selectedOption));
  };

  return (
    <div className="concept-check-practice">
      <div className="practice-header">
        <div className="practice-type-badge">Concept Check</div>
        <h3 className="practice-title">{practice.prompt}</h3>
      </div>

      {typeof practice.validationConfig?.question === 'string' && (
        <div className="concept-question">
          <p>{practice.validationConfig.question}</p>
        </div>
      )}

      <div className="concept-options" role="radiogroup" aria-label="Answer options">
        {options.map((option, i) => (
          <label key={i} className={`option-item ${selectedOption === i ? 'selected' : ''}`}>
            <input
              type="radio"
              name="concept-check"
              value={i}
              checked={selectedOption === i}
              onChange={() => setSelectedOption(i)}
            />
            <span>{option}</span>
          </label>
        ))}
      </div>

      <div className="practice-actions">
        <button
          onClick={handleSubmit}
          disabled={selectedOption === null}
          className="btn btn-primary"
        >
          Submit Answer
        </button>
      </div>
    </div>
  );
}

/**
 * SQL Query Practice
 */
export function SQLQueryPractice({
  practice,
  onSubmit,
  onComplete
}: PracticeGeneratorProps) {
  const [query, setQuery] = useState(practice.studentResponse ?? practice.starterCode ?? '');

  return (
    <div className="sql-practice">
      <div className="practice-header">
        <div className="practice-type-badge">SQL Query</div>
        <h3 className="practice-title">{practice.prompt}</h3>
      </div>

      {typeof practice.validationConfig?.schema === 'string' && (
        <details className="schema-info">
          <summary>Database Schema</summary>
          <pre>{practice.validationConfig.schema}</pre>
        </details>
      )}

      <div className="sql-editor">
        <label>Write your query:</label>
        <textarea
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="code-textarea"
          rows={15}
          spellCheck={false}
        />
      </div>

      <div className="practice-actions">
        <button
          onClick={() => onSubmit(query)}
          className="btn btn-primary"
        >
          Run Query
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// PRACTICE FACTORY
// ============================================================================

export function createPracticeComponent(type: string) {
  const componentMap: Record<string, React.ComponentType<PracticeGeneratorProps>> = {
    debugging: DebuggingPractice,
    code_completion: CodeCompletionPractice,
    concept_check: ConceptCheckPractice,
    sql_query: SQLQueryPractice,
    guided_exercise: PracticeGenerator,
    mini_project: PracticeGenerator,
  };

  return componentMap[type] || PracticeGenerator;
}

// ============================================================================
// VALIDATION HELPERS (Client-side validation for immediate feedback)
// ============================================================================

export async function validateCodeExecution(
  code: string,
  language: string,
  testCases: Array<{ input: string; expected: string }>
): Promise<ValidationResult> {
  // This would use Pyodide/WASM for client-side validation
  // For now, return a mock result - real implementation calls API
  return {
    valid: true,
    score: 100,
    feedback: 'Code executed successfully',
  };
}

export function validateMultipleChoice(
  selected: number,
  correct: number,
  explanation: string
): ValidationResult {
  return {
    valid: selected === correct,
    score: selected === correct ? 100 : 0,
    feedback: selected === correct ? 'Correct!' : `Incorrect. ${explanation}`,
  };
}

export function validateSQLQuery(
  query: string,
  expectedPattern: string
): ValidationResult {
  // Simple pattern matching - real validation would execute query
  const normalizedQuery = query.toLowerCase().replace(/\s+/g, ' ').trim();
  const normalizedExpected = expectedPattern.toLowerCase().replace(/\s+/g, ' ').trim();

  return {
    valid: normalizedQuery.includes(normalizedExpected),
    score: normalizedQuery.includes(normalizedExpected) ? 100 : 0,
    feedback: normalizedQuery.includes(normalizedExpected)
      ? 'Query matches expected pattern'
      : 'Query does not match expected structure',
  };
}