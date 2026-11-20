// Execution engine exports
// This file will be called by:
// - apps/web/src/components/coding-exercise/CodingExercise.tsx (client-side only)
// No existing file serves this purpose - new Phase 4 execution index
// User instruction: "Work through the entire Phase 4 scope autonomously."

// Only export types for shared use
export * from './types';

// Client-side only exports (marked with "use client")
export { runPython, loadPyodidePackages, isPyodideReady, getPyodideRuntime, initPyodide } from './pyodide';
export { query, exec, isPGliteReady, isPGliteLoading, getPGliteRuntime, resetPGlite } from './pglite';