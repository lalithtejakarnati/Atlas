// Validation types for Phase 4
// This file will be called by:
// - apps/web/src/lib/validation/python.ts (imports ValidationContext, ValidationResult)
// - apps/web/src/lib/validation/sql.ts (imports ValidationContext, ValidationResult)
// - apps/web/src/components/coding-exercise/CodingExercise.tsx (imports ValidationResult, ValidationContext)
// No existing file serves this purpose - new Phase 4 validation types
// Data schemas: defines ValidationContext interface for validation functions
// User instruction: "Work through the entire Phase 4 scope autonomously."

import type { ExerciseConfig, ValidationResult } from '@/lib/execution/types';

export { type ExerciseConfig, type ValidationResult } from '@/lib/execution/types';

export interface ValidationContext {
  language: 'python' | 'sql';
  userCode: string;
  config: ExerciseConfig;
  executionResult: {
    status: 'success' | 'error' | 'timeout';
    stdout: string;
    stderr: string;
    result?: any;
    fields?: string[];
  };
}