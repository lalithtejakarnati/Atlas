// Execution engine types for Phase 4 Interactive Coding Environment
// This file will be called by:
// - apps/web/src/lib/execution/pyodide.ts (PyodideRuntime interface)
// - apps/web/src/lib/execution/pglite.ts (PGliteRuntime interface)
// - apps/web/src/lib/validation/python.ts (ValidationResult, ExerciseConfig)
// - apps/web/src/lib/validation/sql.ts (ValidationResult, ExerciseConfig)
// - apps/web/src/components/code-editor/CodeEditor.tsx (ExecutionResult, ExecutionStatus)
// - apps/web/src/components/coding-exercise/CodingExercise.tsx (ExerciseConfig, ExerciseState, ValidationResult)
// No existing file serves this purpose - new Phase 4 execution types
// Data schemas: defines TypeScript interfaces for execution results, validation, exercise config
// User instruction: "Work through the entire Phase 4 scope autonomously."

export type Language = 'python' | 'sql' | 'javascript' | 'typescript' | 'html';

export type ExecutionStatus = 'idle' | 'initializing' | 'ready' | 'running' | 'success' | 'error' | 'timeout' | 'validation_failed';

export interface ExecutionResult {
  status: 'success' | 'error' | 'timeout';
  stdout: string;
  stderr: string;
  error?: string;
  executionTimeMs: number;
  result?: any; // For SQL query results
  fields?: string[]; // For SQL query column names
}

export interface ValidationResult {
  passed: boolean;
  message: string;
  details?: {
    expected?: string;
    actual?: string;
    testCases?: Array<{
      name: string;
      passed: boolean;
      expected: string;
      actual: string;
    }>;
  };
}

export interface ExerciseConfig {
  id: string;
  title: string;
  description: string;
  language: Language;
  starterCode: string;
  solution?: string;
  validation: {
    type: 'output' | 'test_cases' | 'sql_result';
    expectedOutput?: string;
    testCases?: Array<{
      name: string;
      input: any;
      expected: any;
    }>;
    expectedRows?: any[][];
  };
}

export interface ExerciseState {
  id: string;
  userId: string;
  challengeId: string;
  sourceCode: string;
  solved: boolean;
  lastExecutionStatus: 'not_run' | 'running' | 'success' | 'error' | 'validation_failed';
  lastExecutionOutput: string;
  lastExecutionError: string;
  createdAt: string;
  updatedAt: string;
}

// Runtime initialization states
export interface PyodideRuntime {
  runPython: (code: string) => Promise<ExecutionResult>;
  loadPyodidePackages: (packages: string[]) => Promise<void>;
  isPyodideReady: () => boolean;
}

export interface PGliteRuntime {
  query: (sql: string) => Promise<ExecutionResult>;
  exec: (sql: string) => Promise<ExecutionResult>;
  isPGliteReady: () => boolean;
  isPGliteLoading: () => boolean;
}