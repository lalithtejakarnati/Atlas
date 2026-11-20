/**
 * Phase 7: Assessment & Competency Tracking
 * Server-side code execution for auto-grading
 * Uses Pyodide (Python) and PGlite (SQL) in Node.js
 */

import { loadPyodide } from 'pyodide';
import { PGlite } from '@electric-sql/pglite';

let pyodideInstance: any = null;
let pgliteInstance: any = null;

/**
 * Get or initialize Pyodide instance
 */
async function getPyodide() {
  if (!pyodideInstance) {
    pyodideInstance = await loadPyodide({
      // Use the stdlib from node_modules
      indexURL: require.resolve('pyodide/pyodide-lock.json').replace('pyodide-lock.json', ''),
    });
  }
  return pyodideInstance;
}

/**
 * Get or initialize PGlite instance
 */
function getPGlite() {
  if (!pgliteInstance) {
    pgliteInstance = new PGlite();
  }
  return pgliteInstance;
}

/**
 * Execute Python code and run test cases
 */
export async function executePythonCode(
  userCode: string,
  testCases: Array<{ input: string; expected_output: string; hidden?: boolean }>,
  starterCode?: string
): Promise<{
  success: boolean;
  results: Array<{
    input: string;
    expected: string;
    actual: string;
    passed: boolean;
    hidden: boolean;
  }>;
  output: string;
  error?: string;
}> {
  try {
    const pyodide = await getPyodide();

    // Prepare the full code with starter code
    const fullCode = starterCode ? `${starterCode}\n\n${userCode}` : userCode;

    // Run the user code to define functions/classes
    await pyodide.runPythonAsync(fullCode);

    const results = [];
    let allPassed = true;
    let combinedOutput = '';

    for (const testCase of testCases) {
      try {
        // Execute the test case input
        const actualOutput = await pyodide.runPythonAsync(testCase.input);
        const actualStr = String(actualOutput ?? '').trim();
        const expectedStr = String(testCase.expected_output ?? '').trim();
        const passed = actualStr === expectedStr;

        if (!passed) allPassed = false;

        results.push({
          input: testCase.input,
          expected: testCase.expected_output,
          actual: actualStr,
          passed,
          hidden: testCase.hidden ?? false,
        });

        combinedOutput += `Input: ${testCase.input}\nExpected: ${testCase.expected_output}\nActual: ${actualStr}\nPassed: ${passed}\n\n`;
      } catch (testError) {
        allPassed = false;
        const errorMsg = testError instanceof Error ? testError.message : String(testError);
        results.push({
          input: testCase.input,
          expected: testCase.expected_output,
          actual: `Error: ${errorMsg}`,
          passed: false,
          hidden: testCase.hidden ?? false,
        });
        combinedOutput += `Input: ${testCase.input}\nError: ${errorMsg}\n\n`;
      }
    }

    return {
      success: allPassed,
      results,
      output: combinedOutput,
    };
  } catch (error) {
    return {
      success: false,
      results: [],
      output: '',
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Execute SQL code and run test cases
 */
export async function executeSQLCode(
  userCode: string,
  testCases: Array<{ input: string; expected_output: string; hidden?: boolean }>,
  starterCode?: string
): Promise<{
  success: boolean;
  results: Array<{
    input: string;
    expected: string;
    actual: string;
    passed: boolean;
    hidden: boolean;
  }>;
  output: string;
  error?: string;
}> {
  try {
    const pg = getPGlite();

    // Run starter code first (schema setup)
    if (starterCode) {
      await pg.query(starterCode);
    }

    // Run user code
    await pg.query(userCode);

    const results = [];
    let allPassed = true;
    let combinedOutput = '';

    for (const testCase of testCases) {
      try {
        // Execute the test case query
        const result = await pg.query(testCase.input);
        const actualRows = result.rows;
        const actualStr = JSON.stringify(actualRows, null, 2);
        const expectedStr = testCase.expected_output.trim();
        const passed = actualStr === expectedStr;

        if (!passed) allPassed = false;

        results.push({
          input: testCase.input,
          expected: testCase.expected_output,
          actual: actualStr,
          passed,
          hidden: testCase.hidden ?? false,
        });

        combinedOutput += `Query: ${testCase.input}\nExpected: ${expectedStr}\nActual: ${actualStr}\nPassed: ${passed}\n\n`;
      } catch (testError) {
        allPassed = false;
        const errorMsg = testError instanceof Error ? testError.message : String(testError);
        results.push({
          input: testCase.input,
          expected: testCase.expected_output,
          actual: `Error: ${errorMsg}`,
          passed: false,
          hidden: testCase.hidden ?? false,
        });
        combinedOutput += `Query: ${testCase.input}\nError: ${errorMsg}\n\n`;
      }
    }

    return {
      success: allPassed,
      results,
      output: combinedOutput,
    };
  } catch (error) {
    return {
      success: false,
      results: [],
      output: '',
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Execute JavaScript/TypeScript code (Node.js vm)
 * Note: This is a basic implementation - for production, use a proper sandbox
 */
export async function executeJSCode(
  userCode: string,
  testCases: Array<{ input: string; expected_output: string; hidden?: boolean }>,
  starterCode?: string
): Promise<{
  success: boolean;
  results: Array<{
    input: string;
    expected: string;
    actual: string;
    passed: boolean;
    hidden: boolean;
  }>;
  output: string;
  error?: string;
}> {
  // For JS/TS, we'll use a simple approach - this is a placeholder
  // In production, use a proper sandbox like isolated-vm or a separate service
  return {
    success: false,
    results: [],
    output: '',
    error: 'JavaScript/TypeScript auto-grading not yet implemented. Requires manual review.',
  };
}

/**
 * Main execution function that routes to the appropriate engine
 */
export async function executeCode(
  language: string,
  userCode: string,
  testCases: Array<{ input: string; expected_output: string; hidden?: boolean }>,
  starterCode?: string
): Promise<{
  success: boolean;
  results: Array<{
    input: string;
    expected: string;
    actual: string;
    passed: boolean;
    hidden: boolean;
  }>;
  output: string;
  error?: string;
}> {
  switch (language) {
    case 'python':
      return executePythonCode(userCode, testCases, starterCode);
    case 'sql':
      return executeSQLCode(userCode, testCases, starterCode);
    case 'javascript':
    case 'typescript':
      return executeJSCode(userCode, testCases, starterCode);
    default:
      return {
        success: false,
        results: [],
        output: '',
        error: `Unsupported language: ${language}`,
      };
  }
}