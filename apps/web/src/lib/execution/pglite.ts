// PGlite SQL execution engine for browser
// This file will be called by:
// - apps/web/src/components/coding-exercise/CodingExercise.tsx (query, exec)
// No existing file serves this purpose - new Phase 4 SQL execution
// Data schemas: reads ExerciseConfig, writes ExecutionResult
// User instruction: "Use PGlite or the existing browser SQL engine where appropriate. Execute SQL in browser, display query results, display SQL errors"

// Load PGlite from local files to avoid CDN issues with ESM
// See: https://github.com/electric-sql/pglite

"use client";

import type { ExecutionResult, PGliteRuntime } from './types';

// Global PGlite instance cache
let pgliteInstance: any = null;
let pgliteReady = false;
let pgliteInitPromise: Promise<void> | null = null;
let pgliteLoading = false;

/**
 * Load PGlite module via script tag loading the wrapper
 * The wrapper loads the local ESM build and sets PGlite on window
 */
async function loadPGliteModule(): Promise<any> {
  // Check if already loaded
  if ((window as any).PGlite) {
    return (window as any).PGlite;
  }

  console.log('[PGlite] Starting module load via wrapper script...');

  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.type = 'module';
    script.src = '/pglite/pglite-wrapper.js';
    script.onload = () => {
      // Poll for window.PGlite to be set (wrapper uses dynamic import)
      const checkPGlite = () => {
        if ((window as any).PGlite) {
          console.log('[PGlite] PGlite found on window after script load');
          resolve((window as any).PGlite);
        } else {
          setTimeout(checkPGlite, 50);
        }
      };
      setTimeout(checkPGlite, 50);
    };
    script.onerror = (err) => {
      console.error('[PGlite] Script load failed:', err);
      reject(new Error('Failed to load PGlite wrapper script'));
    };
    document.head.appendChild(script);

    // Timeout after 60 seconds
    setTimeout(() => {
      if (!(window as any).PGlite) {
        console.error('[PGlite] Load timeout');
        reject(new Error('PGlite load timeout'));
      }
    }, 60000);
  });
}

/**
 * Initialize PGlite runtime
 * Creates an in-memory PostgreSQL database in the browser
 */
async function initPGlite(): Promise<void> {
  if (pgliteReady && pgliteInstance) return;
  if (pgliteInitPromise) return pgliteInitPromise;

  pgliteInitPromise = (async () => {
    try {
      console.log('[PGlite] Starting initialization...');
      // Load PGlite module dynamically
      console.log('[PGlite] About to call loadPGliteModule...');
      const PGlite = await loadPGliteModule();
      console.log('[PGlite] Module loaded, creating instance...');

      // Create PGlite instance with in-memory database
      pgliteInstance = new PGlite('idb://atlas-coding-exercises', {
        // Enable extensions if needed
        extensions: {
          // No extensions needed for basic SQL exercises
        },
      });

      // Wait for database to be ready
      console.log('[PGlite] Waiting for ready...');
      await pgliteInstance.ready;
      console.log('[PGlite] Database ready');

      // Initialize schema for common exercises
      console.log('[PGlite] Initializing schema...');
      await pgliteInstance.exec(`
        CREATE TABLE IF NOT EXISTS users (
          id SERIAL PRIMARY KEY,
          first_name TEXT,
          last_name TEXT,
          email TEXT,
          age INTEGER
        );
        INSERT INTO users (first_name, last_name, email, age) VALUES
          ('Alice', 'Smith', 'alice@example.com', 25),
          ('Bob', 'Johnson', 'bob@example.com', 30),
          ('Charlie', 'Williams', 'charlie@example.com', 35)
        ON CONFLICT DO NOTHING;
      `);
      console.log('[PGlite] Schema initialized');

      pgliteReady = true;
      pgliteLoading = false;
      console.log('[PGlite] Initialization complete');
    } catch (error) {
      pgliteInitPromise = null;
      pgliteLoading = false;
      console.error('[PGlite] Initialization failed:', error);
      throw new Error(`Failed to initialize PGlite: ${error}`, { cause: error });
    }
  })();

  pgliteLoading = true;
  return pgliteInitPromise;
}

/**
 * Execute a SQL query and return results
 */
export async function query(sql: string): Promise<ExecutionResult> {
  const startTime = performance.now();

  try {
    await initPGlite();

    if (!pgliteInstance) {
      throw new Error('PGlite not initialized');
    }

    // Execute query
    console.log('[PGlite] Running query:', sql);
    console.log('[PGlite] pgliteInstance:', !!pgliteInstance);
    const result = await pgliteInstance.query(sql);
    console.log('[PGlite] Query result rows:', result.rows);
    console.log('[PGlite] Query result fields:', result.fields);
    console.log('[PGlite] Query result fields names:', result.fields?.map((f: any) => f.name));

    const executionTimeMs = performance.now() - startTime;

    return {
      status: 'success',
      stdout: '',
      stderr: '',
      executionTimeMs,
      result: result.rows,
      fields: result.fields?.map((f: any) => f.name) || [],
    };
  } catch (error) {
    const executionTimeMs = performance.now() - startTime;
    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorStack = error instanceof Error ? error.stack : undefined;

    console.error('[PGlite] Query error:', errorMessage);
    console.error('[PGlite] Query error stack:', errorStack);

    return {
      status: 'error',
      stdout: '',
      stderr: errorMessage + (errorStack ? '\n' + errorStack : ''),
      error: errorMessage,
      executionTimeMs,
    };
  }
}

/**
 * Execute a SQL statement (non-query, e.g., CREATE TABLE, INSERT)
 */
export async function exec(sql: string): Promise<ExecutionResult> {
  const startTime = performance.now();

  try {
    await initPGlite();

    if (!pgliteInstance) {
      throw new Error('PGlite not initialized');
    }

    // Execute statement
    await pgliteInstance.exec(sql);

    const executionTimeMs = performance.now() - startTime;

    return {
      status: 'success',
      stdout: 'Statement executed successfully',
      stderr: '',
      executionTimeMs,
    };
  } catch (error) {
    const executionTimeMs = performance.now() - startTime;
    const errorMessage = error instanceof Error ? error.message : String(error);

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
 * Check if PGlite is ready
 */
export function isPGliteReady(): boolean {
  return pgliteReady && pgliteInstance !== null;
}

/**
 * Check if PGlite is currently loading, and start initialization if not already
 */
export function isPGliteLoading(): boolean {
  // Start initialization if not already started
  if (!pgliteLoading && !pgliteReady && !pgliteInitPromise) {
    console.log('[PGlite] isPGliteLoading called, triggering initialization');
    initPGlite().catch(err => {
      console.error('[PGlite] Initialization triggered by isPGliteLoading failed:', err);
    });
  }
  return pgliteLoading;
}

/**
 * Get PGlite runtime interface
 */
export function getPGliteRuntime(): PGliteRuntime {
  return {
    query,
    exec,
    isPGliteReady,
    isPGliteLoading,
  };
}

/**
 * Reset PGlite state (for testing) - also deletes IndexedDB database
 */
export async function resetPGlite(): Promise<void> {
  pgliteInstance = null;
  pgliteReady = false;
  pgliteInitPromise = null;
  pgliteLoading = false;

  // Delete IndexedDB database
  try {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase('atlas-coding-exercises');
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
      request.onblocked = () => resolve(); // Resolve anyway if blocked
      // Timeout after 5 seconds
      setTimeout(() => resolve(), 5000);
    });
  } catch (error) {
    console.warn('[PGlite] Failed to delete IndexedDB:', error);
  }
}

// Expose on window for E2E testing
if (typeof window !== 'undefined') {
  (window as any).__resetPGlite = resetPGlite;
}