/**
 * Phase 8: Projects & Portfolio
 * Validation utilities for project submissions
 * Extracted for testability
 */

export interface ValidationRule {
  requiredFiles?: string[];
  requiredFunctions?: string[];
  requiredPatterns?: string[];
  forbiddenPatterns?: string[];
  pythonSyntax?: boolean;
  sqlSyntax?: boolean;
  typescriptSyntax?: boolean;
  buildSucceeds?: boolean;
  testsPass?: boolean;
  customValidation?: Record<string, unknown>;
}

export interface ValidationCheck {
  id: string;
  name: string;
  description: string;
  passed: boolean;
  details?: string;
  severity: 'error' | 'warning' | 'info';
}

export interface ValidationResult {
  valid: boolean;
  checks: ValidationCheck[];
  summary: {
    total: number;
    passed: number;
    failed: number;
    warnings: number;
    errors: number;
  };
}

export interface SubmittedFile {
  path: string;
  content: string;
  language: string;
  sizeBytes?: number;
}

/**
 * Validates submitted files against project validation rules
 *
 * NOTE: The following validation types are PLACEHOLDERS and return `passed: true`
 * without actual validation:
 * - pythonSyntax
 * - sqlSyntax
 * - typescriptSyntax
 * - buildSucceeds
 * - testsPass
 * - customValidation
 *
 * These are marked with `severity: 'info'` to indicate they are not enforced.
 * Real implementation would require sandboxed execution environments.
 */
export function validateSubmission(
  files: SubmittedFile[],
  validationRules: ValidationRule = {}
): ValidationResult {
  const checks: ValidationCheck[] = [];

  // Required files check
  if (validationRules.requiredFiles && Array.isArray(validationRules.requiredFiles)) {
    const submittedPaths = new Set(files.map(f => f.path));
    for (const requiredPath of validationRules.requiredFiles) {
      const passed = submittedPaths.has(requiredPath);
      checks.push({
        id: `required-file-${requiredPath}`,
        name: `Required file: ${requiredPath}`,
        description: `Project requires ${requiredPath} to be present`,
        passed,
        severity: passed ? 'info' : 'error',
      });
    }
  }

  // Required functions check (for Python/JS/TS)
  if (validationRules.requiredFunctions && Array.isArray(validationRules.requiredFunctions)) {
    for (const funcName of validationRules.requiredFunctions) {
      let found = false;
      for (const file of files) {
        if ((file.language === 'python' || file.language === 'javascript' || file.language === 'typescript')
            && file.content.includes(funcName)) {
          found = true;
          break;
        }
      }
      checks.push({
        id: `required-function-${funcName}`,
        name: `Required function: ${funcName}`,
        description: `Code must contain function ${funcName}`,
        passed: found,
        severity: found ? 'info' : 'error',
      });
    }
  }

  // Required patterns check
  if (validationRules.requiredPatterns && Array.isArray(validationRules.requiredPatterns)) {
    for (const pattern of validationRules.requiredPatterns) {
      let found = false;
      for (const file of files) {
        try {
          const regex = new RegExp(pattern);
          if (regex.test(file.content)) {
            found = true;
            break;
          }
        } catch (e) {
          // Invalid regex, skip
        }
      }
      checks.push({
        id: `required-pattern-${pattern}`,
        name: `Required pattern: ${pattern}`,
        description: `Code must match pattern ${pattern}`,
        passed: found,
        severity: found ? 'info' : 'error',
      });
    }
  }

  // Forbidden patterns
  if (validationRules.forbiddenPatterns && Array.isArray(validationRules.forbiddenPatterns)) {
    for (const pattern of validationRules.forbiddenPatterns) {
      let found = false;
      let foundIn = '';
      for (const file of files) {
        if (file.content.includes(pattern)) {
          found = true;
          foundIn = file.path;
          break;
        }
      }
      checks.push({
        id: `forbidden-pattern-${pattern}`,
        name: `Forbidden pattern: ${pattern}`,
        description: `${pattern} should not be used`,
        passed: !found,
        details: found ? `Found in ${foundIn}` : undefined,
        severity: found ? 'error' : 'info',
      });
    }
  }

  // Syntax validation placeholders - marked as info (not enforced)
  // These return passed: true but with severity 'info' to indicate they're not actually validated
  const placeholderChecks: { key: keyof ValidationRule; label: string; description: string; language?: string }[] = [
    { key: 'pythonSyntax', label: 'Python syntax', description: 'Valid Python syntax', language: 'python' },
    { key: 'sqlSyntax', label: 'SQL syntax', description: 'Valid SQL syntax', language: 'sql' },
    { key: 'typescriptSyntax', label: 'TypeScript syntax', description: 'Valid TypeScript syntax', language: 'typescript' },
    { key: 'buildSucceeds', label: 'Build succeeds', description: 'Project builds without errors' },
    { key: 'testsPass', label: 'Tests pass', description: 'All tests pass' },
  ];

  for (const { key, label, description, language } of placeholderChecks) {
    if (validationRules[key]) {
      const targetFiles = language
        ? files.filter(f => f.language === language)
        : files;

      for (const file of targetFiles) {
        checks.push({
          id: `${key}-${file.path}`,
          name: `${label}: ${file.path}`,
          description,
          passed: true, // PLACEHOLDER - not actually validated
          severity: 'info', // Mark as info to indicate not enforced
        });
      }

      // If no files of that language, still add a check
      if (targetFiles.length === 0) {
        checks.push({
          id: `${key}-none`,
          name: `${label} (no ${language || 'files'})`,
          description,
          passed: true,
          severity: 'info',
        });
      }
    }
  }

  // Custom validation rules (placeholder)
  if (validationRules.customValidation) {
    for (const [key, rule] of Object.entries(validationRules.customValidation)) {
      checks.push({
        id: `custom-${key}`,
        name: `Custom: ${key}`,
        description: `Custom validation rule: ${key}`,
        passed: true, // PLACEHOLDER
        severity: 'info',
      });
    }
  }

  // If no validation rules, add a default check
  if (checks.length === 0) {
    checks.push({
      id: 'files-present',
      name: 'Files present',
      description: 'At least one file is present',
      passed: files.length > 0,
      severity: files.length > 0 ? 'info' : 'error',
    });
  }

  const passed = checks.filter(c => c.passed).length;
  const failed = checks.filter(c => !c.passed && c.severity === 'error').length;
  const warnings = checks.filter(c => !c.passed && c.severity === 'warning').length;
  const total = checks.length;

  return {
    valid: failed === 0,
    checks,
    summary: {
      total,
      passed,
      failed,
      warnings,
      errors: failed,
    },
  };
}

/**
 * Validates file path for security (prevents directory traversal)
 */
export function validateFilePath(path: string): { valid: boolean; error?: string } {
  if (!path || typeof path !== 'string') {
    return { valid: false, error: 'File path is required' };
  }

  // Prevent directory traversal
  if (path.includes('..') || path.startsWith('/') || path.includes('\\')) {
    return { valid: false, error: 'Invalid file path' };
  }

  // Prevent empty path segments
  if (path.split('/').some(segment => segment === '')) {
    return { valid: false, error: 'Invalid file path' };
  }

  return { valid: true };
}

/**
 * Detects programming language from file extension
 */
export function detectLanguage(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase();
  const languageMap: Record<string, string> = {
    'js': 'javascript',
    'jsx': 'javascript',
    'ts': 'typescript',
    'tsx': 'typescript',
    'py': 'python',
    'sql': 'sql',
    'html': 'html',
    'htm': 'html',
    'css': 'css',
    'json': 'json',
    'md': 'markdown',
    'txt': 'text',
    'yaml': 'yaml',
    'yml': 'yaml',
    'sh': 'bash',
    'dockerfile': 'dockerfile',
  };
  return languageMap[ext || ''] || 'text';
}

/**
 * Validates Python code against expected output or test cases
 * Used by CodingExercise component for interactive exercises
 */
export interface PythonValidationInput {
  language: 'python';
  userCode: string;
  config: {
    validation: {
      type: 'output' | 'test_cases' | 'sql_result';
      expectedOutput?: string;
      testCases?: Array<{ name: string; input: any; expected: any }>;
      expectedRows?: any[][];
    };
  };
  executionResult: {
    status: 'success' | 'error' | 'timeout';
    stdout: string;
    stderr: string;
  };
}

export interface ExerciseValidationResult {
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

export function validatePython(input: PythonValidationInput): ExerciseValidationResult {
  const { config, executionResult, userCode } = input;

  if (executionResult.status !== 'success') {
    return {
      passed: false,
      message: 'Code execution failed. Please fix errors and try again.',
      details: { actual: executionResult.stderr },
    };
  }

  const { validation } = config;

  if (validation.type === 'output') {
    const expected = validation.expectedOutput?.trim() || '';
    const actual = executionResult.stdout.trim();
    const passed = actual === expected;
    return {
      passed,
      message: passed
        ? 'Output matches expected result!'
        : `Output mismatch. Expected: "${expected}", Got: "${actual}"`,
      details: { expected, actual },
    };
  }

  if (validation.type === 'test_cases' && validation.testCases) {
    const results = validation.testCases.map((tc) => ({
      name: tc.name,
      passed: false,
      expected: String(tc.expected),
      actual: 'Test case validation not fully implemented in browser',
    }));

    // For now, pass if execution succeeded (placeholder)
    return {
      passed: true,
      message: 'Execution successful. Test case validation is a placeholder.',
      details: { testCases: results },
    };
  }

  // Default: non-empty output passes
  const passed = executionResult.stdout.trim().length > 0;
  return {
    passed,
    message: passed ? 'Code executed successfully.' : 'No output produced.',
    details: { actual: executionResult.stdout.trim() },
  };
}

/**
 * Validates SQL code against expected result
 * Used by CodingExercise component for interactive exercises
 */
export interface SQLValidationInput {
  language: 'sql';
  userCode: string;
  config: {
    validation: {
      type: 'output' | 'test_cases' | 'sql_result';
      expectedOutput?: string;
      testCases?: Array<{ name: string; input: any; expected: any }>;
      expectedRows?: any[][];
      expectedFields?: string[];
    };
  };
  executionResult: {
    status: 'success' | 'error' | 'timeout';
    stdout: string;
    stderr: string;
    result?: any;
    fields?: string[];
  };
}

export function validateSQL(input: SQLValidationInput): ExerciseValidationResult {
  const { config, executionResult } = input;

  if (executionResult.status !== 'success') {
    return {
      passed: false,
      message: 'SQL execution failed. Please fix errors and try again.',
      details: { actual: executionResult.stderr },
    };
  }

  if (config.validation.type === 'sql_result' && config.validation.expectedRows) {
    const expectedRows = config.validation.expectedRows;
    const expectedFields = config.validation.expectedFields || [];
    const actualRows = executionResult.result || [];
    const actualFields = executionResult.fields || [];

    // Convert expected rows (arrays) to objects using expectedFields
    const expectedObjects = expectedRows.map((row: any[]) => {
      const obj: Record<string, any> = {};
      expectedFields.forEach((field: string, i) => {
        obj[field] = row[i];
      });
      return obj;
    });

    // Convert actual rows to objects using actualFields
    const actualObjects = actualRows.map((row: any) => {
      const obj: Record<string, any> = {};
      actualFields.forEach((field: string) => {
        obj[field] = row[field];
      });
      return obj;
    });

    // Sort both by id for consistent comparison
    const sortById = (a: any, b: any) => (a.id || 0) - (b.id || 0);
    const sortedExpected = [...expectedObjects].sort(sortById);
    const sortedActual = [...actualObjects].sort(sortById);

    // Compare each row
    let passed = sortedExpected.length === sortedActual.length;
    if (passed) {
      for (let i = 0; i < sortedExpected.length; i++) {
        const exp = sortedExpected[i];
        const act = sortedActual[i];
        // Compare all keys in expected
        for (const key of Object.keys(exp)) {
          if (exp[key] !== act[key]) {
            passed = false;
            break;
          }
        }
        if (!passed) break;
      }
    }

    return {
      passed,
      message: passed
        ? 'Query result matches expected output!'
        : 'Query result does not match expected output',
      details: { expected: JSON.stringify(sortedExpected), actual: JSON.stringify(sortedActual) },
    };
  }

  // Default: successful execution passes
  return {
    passed: true,
    message: 'SQL executed successfully.',
    details: { actual: JSON.stringify(executionResult.result || []) },
  };
}