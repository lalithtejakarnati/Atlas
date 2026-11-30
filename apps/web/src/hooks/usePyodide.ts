'use client';

import { useState, useCallback, useRef, useEffect } from 'react';

interface ConsoleOutput {
  id: string;
  type: 'stdout' | 'stderr' | 'info' | 'error';
  content: string;
  timestamp: number;
}

interface PyodideState {
  isLoading: boolean;
  isReady: boolean;
  error: string | null;
}

export function usePyodide() {
  const [state, setState] = useState<PyodideState>({
    isLoading: false,
    isReady: false,
    error: null,
  });
  const [outputs, setOutputs] = useState<ConsoleOutput[]>([]);
  const outputsRef = useRef(outputs);
  const isInitializedRef = useRef(false);

  // Keep outputsRef in sync
  useEffect(() => {
    outputsRef.current = outputs;
  }, [outputs]);

  const addOutput = useCallback((type: ConsoleOutput['type'], content: string) => {
    const newOutput: ConsoleOutput = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      type,
      content,
      timestamp: Date.now(),
    };
    setOutputs(prev => [...prev, newOutput]);
  }, []);

  const clearOutputs = useCallback(() => {
    setOutputs([]);
  }, []);

  const initialize = useCallback(async () => {
    if (isInitializedRef.current || state.isReady) return;

    setState(prev => ({ ...prev, isLoading: true, error: null }));

    try {
      // Dynamically import the pyodide runtime
      const { initPyodide } = await import('@/lib/execution/pyodide');
      await initPyodide();

      isInitializedRef.current = true;
      setState(prev => ({ ...prev, isLoading: false, isReady: true }));
      addOutput('info', 'Pyodide initialized successfully. Ready to run Python code.');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to initialize Pyodide';
      setState(prev => ({ ...prev, isLoading: false, error: errorMessage }));
      addOutput('error', `Initialization error: ${errorMessage}`);
    }
  }, [state.isReady, addOutput]);

  const runCode = useCallback(async (code: string) => {
    if (!state.isReady) {
      addOutput('error', 'Pyodide not ready. Please wait for initialization.');
      return;
    }

    if (!code.trim()) return;

    addOutput('info', `>>> ${code.split('\n')[0]}${code.includes('\n') ? ' ...' : ''}`);

    try {
      const { runPython } = await import('@/lib/execution/pyodide');
      const result = await runPython(code);

      if (result.stdout) {
        result.stdout.split('\n').forEach(line => {
          if (line.trim()) addOutput('stdout', line);
        });
      }

      if (result.stderr) {
        result.stderr.split('\n').forEach(line => {
          if (line.trim()) addOutput('stderr', line);
        });
      }

      if (result.status === 'error' && result.error) {
        addOutput('error', result.error);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Execution error';
      addOutput('error', errorMessage);
    }
  }, [state.isReady, addOutput]);

  const loadPackages = useCallback(async (packages: string[]) => {
    if (!state.isReady) return;

    addOutput('info', `Loading packages: ${packages.join(', ')}...`);

    try {
      const { loadPyodidePackages } = await import('@/lib/execution/pyodide');
      await loadPyodidePackages(packages);
      addOutput('info', 'Packages loaded successfully.');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to load packages';
      addOutput('error', errorMessage);
    }
  }, [state.isReady, addOutput]);

  return {
    ...state,
    outputs,
    initialize,
    runCode,
    loadPackages,
    clearOutputs,
    addOutput,
  };
}