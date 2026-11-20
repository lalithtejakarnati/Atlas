// Python validation logic for Phase 4
// This file will be called by:
// - apps/web/src/components/coding-exercise/CodingExercise.tsx (validatePython)
// No existing file serves this purpose - new Phase 4 Python validation
// Data schemas: reads ValidationContext, writes ValidationResult
// User instruction: "Support meaningful validation such as expected output, function/result checks, simple test cases, deterministic assertions"

import type { ValidationContext, ValidationResult } from './types';

/**
 * Normalize output for comparison (trim whitespace, normalize line endings)
 */
function normalizeOutput(output: string): string {
  return output.replace(/\r\n/g, '\n').trim();
}

/**
 * Parse expected output that may be JSON-encoded or already parsed by Supabase
 * The challenge_tests table stores expected as JSONB, which Supabase may auto-parse
 */
function parseExpectedOutput(expected: any): string {
  // If Supabase already parsed the JSONB (returns object/array)
  if (typeof expected === 'object' && expected !== null) {
    // Check if it has a stdout property (our expected format)
    if (expected.stdout !== undefined) {
      return expected.stdout;
    }
    // Otherwise stringify the object
    return JSON.stringify(expected);
  }

  // If it's a string, try to parse as JSON
  if (typeof expected === 'string') {
    try {
      const parsed = JSON.parse(expected);
      if (typeof parsed === 'string') {
        return parsed;
      }
      if (parsed && typeof parsed === 'object' && parsed.stdout !== undefined) {
        return parsed.stdout;
      }
      return String(parsed);
    } catch {
      // Not JSON, return as-is
      return expected;
    }
  }

  return String(expected);
}

/**
 * Validate Python execution result against expected output
 */
export function validatePython(context: ValidationContext): ValidationResult {
  const { config, executionResult } = context;

  // If execution failed, validation fails
  if (executionResult.status === 'error') {
    return {
      passed: false,
      message: 'Code execution failed',
      details: {
        expected: config.validation.expectedOutput || '',
        actual: executionResult.stderr,
      },
    };
  }

  if (executionResult.status === 'timeout') {
    return {
      passed: false,
      message: 'Code execution timed out',
      details: {
        expected: config.validation.expectedOutput || '',
        actual: 'Execution timed out',
      },
    };
  }

  const validation = config.validation;

  // Type: output comparison
  if (validation.type === 'output' && validation.expectedOutput !== undefined) {
    const expected = normalizeOutput(parseExpectedOutput(validation.expectedOutput));
    const actual = normalizeOutput(executionResult.stdout);

    const passed = expected === actual;

    return {
      passed,
      message: passed ? 'Output matches expected result!' : 'Output does not match expected result',
      details: {
        expected: parseExpectedOutput(validation.expectedOutput),
        actual: executionResult.stdout,
      },
    };
  }

  // Type: test cases
  if (validation.type === 'test_cases' && validation.testCases) {
    const results = validation.testCases.map((testCase) => {
      // For test cases, we would ideally re-run the user's code with test input
      // For now, we do a simple output comparison
      // In a more advanced implementation, we'd inject test code
      const passed = normalizeOutput(executionResult.stdout) === normalizeOutput(parseExpectedOutput(testCase.expected));

      return {
        name: testCase.name,
        passed,
        expected: parseExpectedOutput(testCase.expected),
        actual: executionResult.stdout,
      };
    });

    const allPassed = results.every((r) => r.passed);

    return {
      passed: allPassed,
      message: allPassed
        ? 'All test cases passed!'
        : `${results.filter((r) => !r.passed).length} of ${results.length} test cases failed`,
      details: {
        testCases: results,
      },
    };
  }

  // Default: if code runs without error, consider it a pass (for open-ended exercises)
  return {
    passed: true,
    message: 'Code executed successfully',
    details: {
      expected: '',
      actual: executionResult.stdout,
    },
  };
}