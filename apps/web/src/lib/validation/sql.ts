// SQL validation logic for Phase 4
// This file will be called by:
// - apps/web/src/components/coding-exercise/CodingExercise.tsx (validateSQL)
// No existing file serves this purpose - new Phase 4 SQL validation
// Data schemas: reads ValidationContext, writes ValidationResult
// User instruction: "Support meaningful validation such as expected result set, schema/query behavior, deterministic assertions"

import type { ValidationContext, ValidationResult } from './types';

/**
 * Create a canonical JSON string with sorted keys for reliable comparison
 */
function canonicalJSON(obj: any): string {
  if (obj === null || typeof obj !== 'object') {
    return JSON.stringify(obj);
  }
  if (Array.isArray(obj)) {
    return '[' + obj.map(canonicalJSON).join(',') + ']';
  }
  // Object: sort keys and serialize
  const keys = Object.keys(obj).sort();
  return '{' + keys.map(k => JSON.stringify(k) + ':' + canonicalJSON(obj[k])).join(',') + '}';
}

/**
 * Compare two result sets for equality (order-insensitive for rows)
 * Compares by normalizing to arrays of objects with column names
 * Requires that actual has at least all expected columns (exact match by default)
 */
function compareResultSets(expected: any[][], actual: any[][], expectedFields?: string[], actualFields?: string[]): boolean {
  if (expected.length !== actual.length) return false;

  // If we have field names for both, convert to objects for comparison by column name
  if (expectedFields && actualFields && expectedFields.length > 0 && actualFields.length > 0) {
    // Find common fields between expected and actual
    const commonFields = expectedFields.filter(f => actualFields.includes(f));

    // If no common fields, fall back to array comparison
    if (commonFields.length === 0) {
      const sortedExpected = [...expected].sort((a, b) => canonicalJSON(a).localeCompare(canonicalJSON(b)));
      const sortedActual = [...actual].sort((a, b) => canonicalJSON(a).localeCompare(canonicalJSON(b)));

      for (let i = 0; i < sortedExpected.length; i++) {
        if (canonicalJSON(sortedExpected[i]) !== canonicalJSON(sortedActual[i])) {
          return false;
        }
      }
      return true;
    }

    // Require that actual has all expected fields (not just a subset)
    // This ensures "SELECT * FROM users" matches, but "SELECT id FROM users" does not
    const hasAllExpectedFields = expectedFields.every(f => actualFields.includes(f));
    if (!hasAllExpectedFields) {
      return false;
    }

    // Create objects from rows using only common fields (which now equals expectedFields)
    const expectedObjects = expected.map(row => {
      const obj: Record<string, any> = {};
      expectedFields.forEach((field, i) => {
        obj[field] = row[i];
      });
      return obj;
    });
    const actualObjects = actual.map(row => {
      const obj: Record<string, any> = {};
      actualFields.forEach((field, i) => {
        if (expectedFields.includes(field)) {
          obj[field] = row[i];
        }
      });
      return obj;
    });

    // Sort by canonical JSON for reliable comparison
    const sortedExpected = [...expectedObjects].sort((a, b) => canonicalJSON(a).localeCompare(canonicalJSON(b)));
    const sortedActual = [...actualObjects].sort((a, b) => canonicalJSON(a).localeCompare(canonicalJSON(b)));

    for (let i = 0; i < sortedExpected.length; i++) {
      if (canonicalJSON(sortedExpected[i]) !== canonicalJSON(sortedActual[i])) {
        return false;
      }
    }
    return true;
  }

  // If we only have actualFields but not expectedFields, we can't do column-name matching
  // Fallback: compare as arrays but only if lengths match
  if (!expectedFields && actualFields && actualFields.length > 0) {
    // We don't know expected field order, so compare by values after sorting
    const sortedExpected = [...expected].sort((a, b) => canonicalJSON(a).localeCompare(canonicalJSON(b)));
    const sortedActual = [...actual].sort((a, b) => canonicalJSON(a).localeCompare(canonicalJSON(b)));

    for (let i = 0; i < sortedExpected.length; i++) {
      if (canonicalJSON(sortedExpected[i]) !== canonicalJSON(sortedActual[i])) {
        return false;
      }
    }
    return true;
  }

  // Fallback: compare as arrays (original behavior)
  const sortedExpected = [...expected].sort((a, b) => canonicalJSON(a).localeCompare(canonicalJSON(b)));
  const sortedActual = [...actual].sort((a, b) => canonicalJSON(a).localeCompare(canonicalJSON(b)));

  for (let i = 0; i < sortedExpected.length; i++) {
    if (canonicalJSON(sortedExpected[i]) !== canonicalJSON(sortedActual[i])) {
      return false;
    }
  }

  return true;
}

/**
 * Format result set for display
 */
function formatResultSet(rows: any[][], fields?: string[]): string {
  if (!rows || rows.length === 0) return '(no rows)';
  if (fields) {
    // Show with column headers
    const header = fields.join(' | ');
    const data = rows.map((row) => row.map((cell) => String(cell)).join(' | ')).join('\n');
    return header + '\n' + data;
  }
  return rows.map((row) => row.map((cell) => String(cell)).join(' | ')).join('\n');
}

/**
 * Validate SQL execution result against expected result set
 */
export function validateSQL(context: ValidationContext): ValidationResult {
  const { config, executionResult } = context;

  console.log('[validateSQL] executionResult.status:', executionResult.status);
  console.log('[validateSQL] validation.type:', config.validation.type);
  console.log('[validateSQL] validation.expectedRows:', config.validation.expectedRows);

  // If execution failed, validation fails
  if (executionResult.status === 'error') {
    return {
      passed: false,
      message: 'SQL execution failed',
      details: {
        expected: config.validation.expectedRows ? formatResultSet(config.validation.expectedRows) : '',
        actual: executionResult.stderr,
      },
    };
  }

  if (executionResult.status === 'timeout') {
    return {
      passed: false,
      message: 'SQL execution timed out',
      details: {
        expected: config.validation.expectedRows ? formatResultSet(config.validation.expectedRows) : '',
        actual: 'Execution timed out',
      },
    };
  }

  const validation = config.validation;

  // Type: sql_result - compare result sets
  if (validation.type === 'sql_result' && validation.expectedRows) {
    const actualRows = executionResult.result || [];
    const expectedRows = validation.expectedRows;

    // Get field names from execution result if available
    const actualFields = executionResult.fields;
    // For expected rows from challenge_tests, we don't have field names stored
    // The expected values are stored as arrays in the order they were in the JSON
    // For this test case: age, email, last_name, first_name (no id)
    // We need to match by column name, not position
    // Since we don't have expected field names, we'll infer them from the challenge test data
    // For now, let's try to infer from the first test case expected data
    let expectedFields: string[] = [];
    if (validation.testCases && validation.testCases.length > 0) {
      const firstTest = validation.testCases[0];
      if (firstTest.expected && Array.isArray(firstTest.expected) && firstTest.expected.length > 0) {
        // The expected is an array of objects - get keys from first object
        if (typeof firstTest.expected[0] === 'object' && firstTest.expected[0] !== null) {
          expectedFields = Object.keys(firstTest.expected[0]);
        }
      }
    }

    console.log('[validateSQL] actualRows:', actualRows);
    console.log('[validateSQL] expectedRows:', expectedRows);
    console.log('[validateSQL] actualFields:', actualFields);
    console.log('[validateSQL] expectedFields:', expectedFields);

    // Handle case where actualRows contains objects instead of arrays
    // This happens when PGlite returns rows as objects with column names as keys
    let normalizedActualRows = actualRows;
    if (actualRows.length > 0 && typeof actualRows[0] === 'object' && !Array.isArray(actualRows[0])) {
      // Convert array of objects to array of arrays using actualFields order
      normalizedActualRows = actualRows.map((row: any) => {
        if (!actualFields || actualFields.length === 0) return Object.values(row);
        return actualFields.map((field: string) => row[field]);
      });
    }

    console.log('[validateSQL] normalizedActualRows:', normalizedActualRows);

    // Compare actual row data - using field names if available for proper column matching
    const passed = compareResultSets(expectedRows, normalizedActualRows, expectedFields, actualFields);

    return {
      passed,
      message: passed ? 'Query result matches expected output!' : 'Query result does not match expected output',
      details: {
        expected: formatResultSet(expectedRows, expectedFields),
        actual: formatResultSet(normalizedActualRows, actualFields),
      },
    };
  }

  // Default: if query runs without error, consider it a pass
  return {
    passed: true,
    message: 'Query executed successfully',
    details: {
      expected: '',
      actual: formatResultSet(executionResult.result || [], executionResult.fields),
    },
  };
}
