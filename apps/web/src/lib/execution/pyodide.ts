// Pyodide Python execution engine for browser
// This file will be called by:
// - apps/web/src/components/coding-exercise/CodingExercise.tsx (runPython)
// No existing file serves this purpose - new Phase 4 Python execution
// Data schemas: reads ExerciseConfig, writes ExecutionResult
// User instruction: "Use Pyodide for Python execution. Execute Python in browser, capture stdout/stderr/exceptions"

// Load Pyodide from CDN at runtime to avoid bundling issues
// See: https://pyodide.org/en/stable/usage/loading-pyodide.html

"use client";

import type { ExecutionResult, PyodideRuntime } from './types';

// Global Pyodide instance cache
let pyodideInstance: any = null;
let pyodideReady = false;
let pyodideInitPromise: Promise<void> | null = null;

/**
 * Load Pyodide script from CDN
 */
function loadPyodideScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    // Check if already loaded
    if ((window as any).loadPyodide) {
      resolve();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/pyodide/v0.26.2/full/pyodide.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Pyodide script'));
    document.head.appendChild(script);
  });
}

/**
 * Initialize Pyodide runtime (internal)
 * Loads Pyodide from CDN and caches the instance
 */
async function initPyodideInternal(): Promise<void> {
  if (pyodideReady && pyodideInstance) return;
  if (pyodideInitPromise) return pyodideInitPromise;

  pyodideInitPromise = (async () => {
    try {
      // Load Pyodide script from CDN
      await loadPyodideScript();

      // loadPyodide is now available globally
      const { loadPyodide } = (window as any);

      // Load Pyodide with core packages
      pyodideInstance = await loadPyodide({
        indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.26.2/full/',
      });

      // Pre-load common packages
      await pyodideInstance.loadPackage(['micropip']);

      pyodideReady = true;
    } catch (error) {
      pyodideInitPromise = null;
      throw new Error(`Failed to initialize Pyodide: ${error}`, { cause: error });
    }
  })();

  return pyodideInitPromise;
}

/**
 * Run Python code in Pyodide
 * Captures stdout, stderr using Pyodide's setStdout/setStderr (compatible with Pyodide 0.26+)
 */
export async function runPython(code: string): Promise<ExecutionResult> {
  const startTime = performance.now();

  try {
    await initPyodideInternal();

    if (!pyodideInstance) {
      throw new Error('Pyodide not initialized');
    }

    // Use Pyodide's setStdout/setStderr for reliable output capture
    // Pyodide 0.26+ accepts exactly ONE of: raw, batched, or write
    // Use 'batched' for text output (recommended for capturing print output)
    let capturedStdout = '';
    let capturedStderr = '';

    // Create stdout/stderr handlers - use only 'batched' as required by Pyodide 0.26+
    const stdoutHandler = {
      batched: (text: string) => { capturedStdout += text; },
    };

    const stderrHandler = {
      batched: (text: string) => { capturedStderr += text; },
    };

    // Set handlers BEFORE running code
    pyodideInstance.setStdout(stdoutHandler);
    pyodideInstance.setStderr(stderrHandler);

    // Run the code
    console.log('[Pyodide] Running code:', code.substring(0, 100));
    await pyodideInstance.runPythonAsync(code);

    const executionTimeMs = performance.now() - startTime;

    // Log for debugging
    console.log('[Pyodide] stdout:', capturedStdout);
    console.log('[Pyodide] stderr:', capturedStderr);

    return {
      status: 'success',
      stdout: capturedStdout,
      stderr: capturedStderr,
      executionTimeMs,
    };
  } catch (error) {
    const executionTimeMs = performance.now() - startTime;
    const errorMessage = error instanceof Error ? error.message : String(error);

    console.error('[Pyodide] error:', errorMessage);

    return {
      status: 'error',
      stdout: '',
      stderr: errorMessage,
      error: errorMessage,
      executionTimeMs,
    };
  }
}

/**
 * Load additional Pyodide packages
 */
export async function loadPyodidePackages(packages: string[]): Promise<void> {
  await initPyodideInternal();
  if (pyodideInstance) {
    await pyodideInstance.loadPackage(packages);
  }
}

/**
 * Check if Pyodide is ready
 */
export function isPyodideReady(): boolean {
  return pyodideReady && pyodideInstance !== null;
}

/**
 * Initialize Pyodide (can be called early to start loading)
 */
export async function initPyodide(): Promise<void> {
  await initPyodideInternal();
}

/**
 * Get Pyodide runtime interface
 */
export function getPyodideRuntime(): PyodideRuntime {
  return {
    runPython,
    loadPyodidePackages,
    isPyodideReady,
  };
}