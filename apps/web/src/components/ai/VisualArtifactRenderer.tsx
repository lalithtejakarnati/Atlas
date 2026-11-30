/**
 * Phase 13: Visual Learning Artifacts Renderer
 * Renders multiple visual formats: Mermaid, React Flow, SVG, KaTeX, Pyodide, PGlite
 * SECURITY: All renderers sanitize untrusted input to prevent XSS/injection
 */

'use client';

import DOMPurify from 'isomorphic-dompurify';
import React, { useEffect, useRef, useState } from 'react';

import { VisualArtifactType, VisualLearningArtifact, VisualRenderFormat } from '@/lib/ai/types';

// ============================================================================
// MERMAID RENDERER
// ============================================================================

interface MermaidRendererProps {
  sourceCode: string;
  config?: Record<string, unknown>;
  onLoad?: () => void;
  onError?: (error: Error) => void;
}

/**
 * SECURITY: Mermaid is configured with strict security level and htmlLabels disabled
 * to prevent XSS via HTML in diagram labels. Source code is validated before rendering.
 */
export function MermaidRenderer({ sourceCode, config, onLoad, onError }: MermaidRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [rendered, setRendered] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!containerRef.current || rendered) return;

    // SECURITY: Validate source code - reject if it contains potentially dangerous patterns
    const dangerousPatterns = [
      /<script/i,
      /javascript:/i,
      /on\w+\s*=/i,
      /data:text\/html/i,
    ];
    if (dangerousPatterns.some(pattern => pattern.test(sourceCode))) {
      const err = new Error('Mermaid source code contains potentially dangerous content');
      setError(err);
      onError?.(err);
      return;
    }

    const renderMermaid = async () => {
      try {
        // Dynamic import of mermaid
        const mermaid = await import('mermaid');

        mermaid.default.initialize({
          startOnLoad: false,
          theme: 'default',
          // SECURITY: strict mode prevents HTML in labels, htmlLabels: false prevents XSS
          securityLevel: 'strict',
          flowchart: {
            useMaxWidth: true,
            htmlLabels: false,
            curve: 'basis',
          },
          ...config,
        });

        const { svg } = await mermaid.default.render('mermaid-' + Date.now(), sourceCode);
        if (containerRef.current) {
          // SECURITY: Sanitize SVG output before rendering
          const sanitizedSvg = DOMPurify.sanitize(svg, {
            USE_PROFILES: { svg: true },
            FORBID_TAGS: ['script', 'foreignObject', 'iframe'],
            FORBID_ATTR: ['onload', 'onerror', 'onclick', 'onmouseover', 'onfocus', 'onblur'],
          });
          containerRef.current.innerHTML = sanitizedSvg;
          setRendered(true);
          onLoad?.();
        }
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Mermaid render failed');
        setError(error);
        onError?.(error);
      }
    };

    renderMermaid();
  }, [sourceCode, config, onLoad, onError, rendered]);

  if (error) {
    return (
      <div className="visual-artifact-error" role="alert">
        <p>Failed to render diagram:</p>
        <pre>{error.message}</pre>
        <details>
          <summary>Source code</summary>
          <pre>{sourceCode}</pre>
        </details>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="mermaid-diagram"
      role="img"
      aria-label="Mermaid diagram"
    >
      {!rendered && <div className="mermaid-loading">Rendering diagram...</div>}
    </div>
  );
}

// ============================================================================
// KATEX RENDERER
// ============================================================================

interface KaTeXRendererProps {
  sourceCode: string;
  config?: Record<string, unknown>;
  onLoad?: () => void;
  onError?: (error: Error) => void;
}

/**
 * SECURITY: KaTeX renderer validates input length and blocks dangerous LaTeX commands
 * that could lead to resource exhaustion or information disclosure.
 */
export function KaTeXRenderer({ sourceCode, config, onLoad, onError }: KaTeXRendererProps) {
  const containerRef = useRef<HTMLSpanElement>(null);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    // SECURITY: Validate input length to prevent DoS
    const MAX_SOURCE_LENGTH = 10000;
    if (sourceCode.length > MAX_SOURCE_LENGTH) {
      const err = new Error(`KaTeX source exceeds maximum length of ${MAX_SOURCE_LENGTH} characters`);
      setError(err);
      onError?.(err);
      return;
    }

    // SECURITY: Block dangerous LaTeX commands
    const dangerousCommands = [
      /\\input/i,
      /\\include/i,
      /\\includegraphics/i,
      /\\href\s*{/i,
      /\\url\s*{/i,
      /\\write18/i,
      /\\openin/i,
      /\\openout/i,
      /\\newread/i,
      /\\newwrite/i,
      /\\catcode/i,
    ];

    if (dangerousCommands.some(cmd => cmd.test(sourceCode))) {
      const err = new Error('KaTeX source contains potentially dangerous LaTeX commands');
      setError(err);
      onError?.(err);
      return;
    }

    const renderKaTeX = async () => {
      try {
        const katex = await import('katex');

        katex.default.render(sourceCode, containerRef.current!, {
          throwOnError: false,
          displayMode: (config?.displayMode as boolean) ?? true,
          // SECURITY: Disable macros and other potentially dangerous features
          macros: {},
          ...config,
        });

        onLoad?.();
      } catch (err) {
        const error = err instanceof Error ? err : new Error('KaTeX render failed');
        setError(error);
        onError?.(error);
      }
    };

    renderKaTeX();
  }, [sourceCode, config, onLoad, onError]);

  if (error) {
    return (
      <div className="visual-artifact-error" role="alert">
        <p>Failed to render formula:</p>
        <pre>{error.message}</pre>
        <details>
          <summary>Formula source</summary>
          <pre>{sourceCode}</pre>
        </details>
      </div>
    );
  }

  return (
    <span
      ref={containerRef}
      className="katex-formula"
      role="math"
      aria-label={`Mathematical formula: ${sourceCode}`}
    />
  );
}

// ============================================================================
// REACT FLOW RENDERER
// ============================================================================

interface ReactFlowRendererProps {
  sourceCode: string; // JSON string with nodes and edges
  config?: Record<string, unknown>;
  onLoad?: () => void;
  onError?: (error: Error) => void;
}

/**
 * SECURITY: React Flow renderer sanitizes JSON input to prevent prototype pollution
 * and validates structure before rendering.
 */
export function ReactFlowRenderer({ sourceCode, config, onLoad, onError }: ReactFlowRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [elements, setElements] = useState<{ nodes: unknown[]; edges: unknown[] } | null>(null);
  const [error, setError] = useState<Error | null>(null);

  // SECURITY: Sanitize parsed object to prevent prototype pollution
  function sanitizeObject(obj: unknown, depth = 0): unknown {
    if (depth > 50) return null; // Prevent deep recursion
    if (obj === null || typeof obj !== 'object') return obj;

    if (Array.isArray(obj)) {
      return obj.map(item => sanitizeObject(item, depth + 1));
    }

    const sanitized: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      // SECURITY: Skip dangerous keys that could lead to prototype pollution
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
        continue;
      }
      sanitized[key] = sanitizeObject(value, depth + 1);
    }
    return sanitized;
  }

  useEffect(() => {
    try {
      const parsed = JSON.parse(sourceCode);

      // SECURITY: Sanitize to prevent prototype pollution
      const sanitized = sanitizeObject(parsed);

      if (sanitized && typeof sanitized === 'object' && sanitized !== null) {
        const { nodes, edges } = sanitized as { nodes: unknown[]; edges: unknown[] };
        if (Array.isArray(nodes) && Array.isArray(edges)) {
          setElements({ nodes, edges });
        } else {
          throw new Error('Invalid React Flow format: nodes and edges must be arrays');
        }
      } else {
        throw new Error('Invalid React Flow format: expected object with nodes and edges');
      }
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Invalid JSON for React Flow');
      setError(error);
      onError?.(error);
      return;
    }
  }, [sourceCode, onError]);

  // Dynamic import for React Flow (heavy)
  const [ReactFlowComponent, setReactFlowComponent] = useState<React.ComponentType<any> | null>(null);

  useEffect(() => {
    if (elements) {
      import('@xyflow/react').then(({ ReactFlow }) => {
        setReactFlowComponent(() => ReactFlow as React.ComponentType<any>);
      }).catch(err => {
        setError(err instanceof Error ? err : new Error('Failed to load React Flow'));
      });
    }
  }, [elements]);

  if (error) {
    return (
      <div className="visual-artifact-error" role="alert">
        <p>Failed to load interactive diagram:</p>
        <pre>{error.message}</pre>
      </div>
    );
  }

  if (!ReactFlowComponent || !elements) {
    return <div className="react-flow-loading">Loading interactive diagram...</div>;
  }

  return (
    <div ref={containerRef} className="react-flow-container" style={{ width: '100%', height: '400px' }}>
      <ReactFlowComponent
        nodes={elements.nodes}
        edges={elements.edges}
        fitView
        {...config}
      />
    </div>
  );
}

// ============================================================================
// PYODIDE RUNNER (Interactive Python) - Web Worker Isolation
// ============================================================================

interface PyodideRunnerProps {
  sourceCode: string;
  config?: Record<string, unknown>;
  onOutput?: (output: string) => void;
  onError?: (error: Error) => void;
}

/**
 * SECURE: Pyodide runs in a dedicated Web Worker with restricted globals.
 * Communication via postMessage with request/response pattern.
 * Worker file: /pyodide-worker.js (served from public/)
 */
export function PyodideRunner({ sourceCode, config, onOutput, onError }: PyodideRunnerProps) {
  const [output, setOutput] = useState<string>('');
  const [running, setRunning] = useState(false);
  const [workerReady, setWorkerReady] = useState(false);
  const [workerError, setWorkerError] = useState<string | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef(0);
  const pendingRequestsRef = useRef<Map<string, { resolve: (value: string) => void; reject: (error: Error) => void }>>(new Map());

  useEffect(() => {
    // Create Web Worker
    const worker = new Worker('/pyodide-worker.js', { type: 'module' });
    workerRef.current = worker;

    const handleMessage = (event: MessageEvent) => {
      const { type, requestId, output: workerOutput, error } = event.data;

      switch (type) {
        case 'loaded':
          // Worker script loaded, now initialize Pyodide
          worker.postMessage({ type: 'init', requestId: 'init' });
          break;

        case 'ready':
          if (requestId === 'init') {
            setWorkerReady(true);
            setWorkerError(null);
          }
          break;

        case 'result': {
          // Execution completed successfully
          const pending = pendingRequestsRef.current.get(requestId);
          if (pending) {
            pending.resolve(workerOutput);
            pendingRequestsRef.current.delete(requestId);
          }
          break;
        }

        case 'error':
        case 'security':
        case 'timeout': {
          // Execution failed
          const pendingError = pendingRequestsRef.current.get(requestId);
          if (pendingError) {
            pendingError.reject(new Error(error || 'Unknown error'));
            pendingRequestsRef.current.delete(requestId);
          }
          break;
        }

        default:
          console.warn('[PyodideRunner] Unknown message type:', type);
      }
    };

    const handleError = (event: ErrorEvent) => {
      setWorkerError(`Worker error: ${event.message}`);
      // Reject all pending requests
      pendingRequestsRef.current.forEach(({ reject }) => {
        reject(new Error(`Worker error: ${event.message}`));
      });
      pendingRequestsRef.current.clear();
      setRunning(false);
    };

    worker.addEventListener('message', handleMessage);
    worker.addEventListener('error', handleError);

    return () => {
      worker.removeEventListener('message', handleMessage);
      worker.removeEventListener('error', handleError);
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  // SECURITY: Validate source code for dangerous patterns before execution (defense in depth)
  function validatePythonSource(code: string): { valid: boolean; error?: string } {
    const dangerousPatterns = [
      { pattern: /import\s+os\b/, desc: 'os module (filesystem access)' },
      { pattern: /import\s+sys\b/, desc: 'sys module (system access)' },
      { pattern: /import\s+subprocess\b/, desc: 'subprocess module (command execution)' },
      { pattern: /import\s+urllib/, desc: 'urllib (network access)' },
      { pattern: /import\s+requests/, desc: 'requests (network access)' },
      { pattern: /import\s+socket/, desc: 'socket (network access)' },
      { pattern: /import\s+js\b/, desc: 'js module (browser API access)' },
      { pattern: /from\s+js\s+import/, desc: 'js module (browser API access)' },
      { pattern: /eval\s*\(/, desc: 'eval() (dynamic code execution)' },
      { pattern: /exec\s*\(/, desc: 'exec() (dynamic code execution)' },
      { pattern: /__import__\s*\(/, desc: '__import__ (dynamic imports)' },
      { pattern: /open\s*\(/, desc: 'open() (file access)' },
      { pattern: /\.read\s*\(/, desc: 'file read' },
      { pattern: /\.write\s*\(/, desc: 'file write' },
      { pattern: /getattr\s*\(/, desc: 'getattr (reflection)' },
      { pattern: /setattr\s*\(/, desc: 'setattr (reflection)' },
      { pattern: /delattr\s*\(/, desc: 'delattr (reflection)' },
    ];

    for (const { pattern, desc } of dangerousPatterns) {
      if (pattern.test(code)) {
        return { valid: false, error: `Potentially dangerous Python code detected: ${desc}` };
      }
    }

    // SECURITY: Limit code length to prevent resource exhaustion
    const MAX_CODE_LENGTH = 50000;
    if (code.length > MAX_CODE_LENGTH) {
      return { valid: false, error: `Python code exceeds maximum length of ${MAX_CODE_LENGTH} characters` };
    }

    return { valid: true };
  }

  const runCode = async () => {
    const worker = workerRef.current;
    if (!worker || !workerReady) {
      const error = new Error('Python worker not ready');
      setOutput(`Error: ${error.message}`);
      onError?.(error);
      return;
    }

    // SECURITY: Validate source before execution (main thread validation)
    const validation = validatePythonSource(sourceCode);
    if (!validation.valid) {
      const error = new Error(validation.error || 'Python code validation failed');
      setOutput(`Security Error: ${error.message}`);
      onError?.(error);
      return;
    }

    setRunning(true);
    setOutput('');
    setWorkerError(null);

    const requestId = `req_${++requestIdRef.current}`;

    try {
      const outputStr = await new Promise<string>((resolve, reject) => {
        pendingRequestsRef.current.set(requestId, { resolve, reject });
        worker.postMessage({ type: 'execute', code: sourceCode, requestId });
      });

      setOutput(outputStr);
      onOutput?.(outputStr);
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Python execution failed');
      setOutput(`Error: ${error.message}`);
      onError?.(error);
    } finally {
      setRunning(false);
    }
  };

  const terminateExecution = () => {
    const worker = workerRef.current;
    if (worker && running) {
      const requestId = `term_${++requestIdRef.current}`;
      worker.postMessage({ type: 'terminate', requestId });
      setRunning(false);
    }
  };

  return (
    <div className="pyodide-runner">
      <div className="pyodide-toolbar">
        <button
          onClick={runCode}
          disabled={!workerReady || running}
          className="btn btn-primary"
        >
          {running ? 'Running...' : workerReady ? 'Run Python' : 'Loading Python runtime...'}
        </button>
        {running && (
          <button
            onClick={terminateExecution}
            className="btn btn-secondary"
            aria-label="Terminate execution"
          >
            Stop
          </button>
        )}
        {typeof config?.showCode === 'boolean' && config.showCode && (
          <details>
            <summary>Show code</summary>
            <pre>{sourceCode}</pre>
          </details>
        )}
      </div>
      <div className="pyodide-output" role="log" aria-live="polite">
        <pre>{output || (workerReady ? 'Click Run to execute' : 'Initializing Python runtime in secure worker...')}</pre>
      </div>
      {workerError && (
        <div className="pyodide-error" style={{ color: 'red', marginTop: '8px', fontSize: '12px' }}>
          Worker Error: {workerError}
        </div>
      )}
      {/* SECURITY NOTICE for developers */}
      <details className="security-notice" style={{ marginTop: '8px', fontSize: '12px', color: '#666' }}>
        <summary>🔒 Security Information</summary>
        <p>This Python runner executes code in a dedicated Web Worker with restricted globals.</p>
        <p>No access to: DOM, fetch, WebSocket, localStorage, eval, Function, js module.</p>
        <p>Execution timeout: 30 seconds. Output limit: 100KB. Code limit: 50KB.</p>
      </details>
    </div>
  );
}

// ============================================================================
// PGLITE RENDERER (Interactive SQL)
// ============================================================================

interface PGliteRunnerProps {
  sourceCode: string;
  config?: Record<string, unknown>;
  onOutput?: (output: unknown[]) => void;
  onError?: (error: Error) => void;
}

/**
 * SECURITY: PGlite runner validates SQL to prevent destructive operations
 * and information disclosure. Only SELECT queries are allowed.
 */
export function PGliteRunner({ sourceCode, config, onOutput, onError }: PGliteRunnerProps) {
  const [output, setOutput] = useState<unknown[]>([]);
  const [running, setRunning] = useState(false);
  const [pgReady, setPgReady] = useState(false);
  const pgRef = useRef<unknown>(null);

  useEffect(() => {
    const initPGlite = async () => {
      try {
        // Dynamic import of PGlite
        const { PGlite } = await import('@electric-sql/pglite');
        const instance = new PGlite();
        pgRef.current = instance;
        setPgReady(true);
      } catch (err) {
        onError?.(err instanceof Error ? err : new Error('Failed to load PGlite'));
      }
    };
    initPGlite();
  }, [onError]);

  // SECURITY: Validate SQL to allow only safe read-only queries
  function validateSQL(sql: string): { valid: boolean; error?: string } {
    // Remove comments and normalize whitespace
    const normalized = sql
      .replace(/--.*$/gm, '')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .trim()
      .toUpperCase();

    // SECURITY: Block multiple statements (prevent injection via ;)
    if (normalized.split(';').filter(s => s.trim()).length > 1) {
      return { valid: false, error: 'Multiple SQL statements are not allowed' };
    }

    // SECURITY: Only allow SELECT, EXPLAIN, WITH (CTE) statements
    const allowedStarts = ['SELECT', 'WITH', 'EXPLAIN'];
    const startsWithAllowed = allowedStarts.some(cmd => normalized.startsWith(cmd));
    if (!startsWithAllowed) {
      return { valid: false, error: 'Only SELECT, WITH, and EXPLAIN queries are allowed' };
    }

    // SECURITY: Block dangerous commands even in comments/strings
    const dangerousCommands = [
      'INSERT', 'UPDATE', 'DELETE', 'DROP', 'TRUNCATE', 'ALTER',
      'CREATE', 'GRANT', 'REVOKE', 'COMMIT', 'ROLLBACK',
      'COPY', 'VACUUM', 'ANALYZE', 'REINDEX', 'CLUSTER',
      'PREPARE', 'EXECUTE', 'DEALLOCATE', 'DO', 'NOTIFY', 'LISTEN',
    ];

    for (const cmd of dangerousCommands) {
      // Check for word boundaries to avoid false positives
      const regex = new RegExp(`\\b${cmd}\\b`);
      if (regex.test(normalized)) {
        return { valid: false, error: `Dangerous SQL command blocked: ${cmd}` };
      }
    }

    // SECURITY: Block system catalog access
    const systemCatalogs = ['PG_CATALOG', 'INFORMATION_SCHEMA', 'PG_STAT', 'PG_TOAST'];
    for (const catalog of systemCatalogs) {
      if (normalized.includes(catalog)) {
        return { valid: false, error: `System catalog access blocked: ${catalog}` };
      }
    }

    // SECURITY: Limit query length
    const MAX_SQL_LENGTH = 10000;
    if (sql.length > MAX_SQL_LENGTH) {
      return { valid: false, error: `SQL query exceeds maximum length of ${MAX_SQL_LENGTH} characters` };
    }

    return { valid: true };
  }

  const runQuery = async () => {
    if (!pgReady || !pgRef.current) return;

    // SECURITY: Validate SQL before execution
    const validation = validateSQL(sourceCode);
    if (!validation.valid) {
      const error = new Error(validation.error || 'SQL validation failed');
      setOutput([{ error: `Security Error: ${error.message}` }]);
      onError?.(error);
      return;
    }

    setRunning(true);

    try {
      const pg = pgRef.current as { query: (sql: string) => Promise<unknown[]> };
      const results = await pg.query(sourceCode);
      setOutput(results);
      onOutput?.(results);
    } catch (err) {
      const error = err instanceof Error ? err : new Error('SQL execution failed');
      setOutput([{ error: error.message }]);
      onError?.(error);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="pglite-runner">
      <div className="pglite-toolbar">
        <button
          onClick={runQuery}
          disabled={!pgReady || running}
          className="btn btn-primary"
        >
          {running ? 'Executing...' : pgReady ? 'Run SQL' : 'Loading database...'}
        </button>
      </div>
      <div className="pglite-output" role="log" aria-live="polite">
        {output.length > 0 ? (
          <table>
            <thead>
              <tr>
                {output[0] && typeof output[0] === 'object' && !('error' in output[0]) ? (
                  Object.keys(output[0] as object).map(key => (
                    <th key={key}>{key}</th>
                  )) as React.ReactNode
                ) : (
                  <th>Result</th>
                )}
              </tr>
            </thead>
            <tbody>
              {output.map((row: unknown, i) => (
                <tr key={i}>
                  {typeof row === 'object' && row !== null && !('error' in (row as Record<string, unknown>)) ? (
                    Object.values(row as Record<string, unknown>).map((val, j) => (
                      <td key={j}>{String(val)}</td>
                    )) as React.ReactNode
                  ) : (
                    <td>{'error' in (row as Record<string, unknown>) ? String((row as Record<string, unknown>).error) : String(row)}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <pre>{pgReady ? 'Enter SQL and click Run' : 'Initializing database...'}</pre>
        )}
      </div>
      {typeof config?.showCode === 'boolean' && config.showCode && (
        <details>
          <summary>Show SQL</summary>
          <pre>{sourceCode}</pre>
        </details>
      )}
      {/* SECURITY INFO */}
      <details className="security-info" style={{ marginTop: '8px', fontSize: '12px', color: '#666' }}>
        <summary>ℹ️ SQL Security</summary>
        <p>Only SELECT, WITH (CTE), and EXPLAIN queries are permitted.</p>
        <p>Destructive operations (INSERT, UPDATE, DELETE, DROP, etc.) are blocked.</p>
        <p>System catalog access (pg_catalog, information_schema) is blocked.</p>
      </details>
    </div>
  );
}

// ============================================================================
// SVG RENDERER (Static SVG)
// ============================================================================

interface SVGRendererProps {
  sourceCode: string; // Raw SVG
  config?: Record<string, unknown>;
}

/**
 * SECURITY: SVG renderer uses DOMPurify to sanitize all SVG input before rendering
 * to prevent XSS via script tags, event handlers, foreignObject, and javascript: URLs.
 */
export function SVGRenderer({ sourceCode, config }: SVGRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (containerRef.current) {
      // SECURITY: Sanitize SVG with strict configuration
      const sanitizedSvg = DOMPurify.sanitize(sourceCode, {
        USE_PROFILES: { svg: true },
        FORBID_TAGS: ['script', 'foreignObject', 'iframe', 'style'],
        FORBID_ATTR: [
          'onload', 'onerror', 'onclick', 'onmouseover', 'onfocus', 'onblur',
          'onmouseout', 'onmousedown', 'onmouseup', 'onkeydown', 'onkeyup',
          'onchange', 'onsubmit', 'onreset', 'onselect', 'onabort', 'oncanplay',
          'oncanplaythrough', 'ondurationchange', 'onemptied', 'onended',
          'onloadeddata', 'onloadedmetadata', 'onloadstart', 'onpause', 'onplay',
          'onplaying', 'onprogress', 'onratechange', 'onseeked', 'onseeking',
          'onstalled', 'onsuspend', 'ontimeupdate', 'onvolumechange', 'onwaiting',
          'href', 'xlink:href',
        ],
        ADD_ATTR: ['xmlns'],
      });

      containerRef.current.innerHTML = sanitizedSvg;

      // Make SVG responsive
      const svg = containerRef.current.querySelector('svg');
      if (svg) {
        svg.setAttribute('width', '100%');
        svg.setAttribute('height', 'auto');
        svg.removeAttribute('width');
        svg.removeAttribute('height');
      }
    }
  }, [sourceCode]);

  return (
    <div
      ref={containerRef}
      className="svg-diagram"
      role="img"
      aria-label="SVG diagram"
    />
  );
}

// ============================================================================
// MONACO RENDERER (Code Display)
// ============================================================================

interface MonacoRendererProps {
  sourceCode: string;
  language?: string;
  config?: Record<string, unknown>;
  readOnly?: boolean;
}

export function MonacoRenderer({ sourceCode, language = 'python', config, readOnly = true }: MonacoRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [editor, setEditor] = useState<unknown>(null);

  useEffect(() => {
    if (!containerRef.current || editor) return;

    const initMonaco = async () => {
      try {
        // Use dynamic import for Monaco
        const monaco = await import('@monaco-editor/react');
        // Monaco editor setup would go here
        // For now, fallback to simple pre/code
      } catch {
        // Fallback handled in render
      }
    };
    initMonaco();
  }, [editor]);

  return (
    <div ref={containerRef} className="monaco-code-display">
      <pre><code className={`language-${language}`}>{sourceCode}</code></pre>
    </div>
  );
}

// ============================================================================
// MAIN VISUAL ARTIFACT RENDERER
// ============================================================================

interface VisualArtifactRendererProps {
  artifact: VisualLearningArtifact;
  onValidate?: (artifactId: string) => Promise<{ valid: boolean; errors?: Record<string, unknown> }>;
  onView?: (artifactId: string) => void;
  interactive?: boolean;
}

export function VisualArtifactRenderer({
  artifact,
  onValidate,
  onView,
  interactive = true
}: VisualArtifactRendererProps) {
  const [validationResult, setValidationResult] = useState<{ valid: boolean; errors?: Record<string, unknown> } | null>(null);
  const [expanded, setExpanded] = useState(false);

  const handleValidate = async () => {
    if (onValidate) {
      const result = await onValidate(artifact.id);
      setValidationResult(result);
    }
  };

  const handleView = () => {
    onView?.(artifact.id);
    setExpanded(true);
  };

  const renderContent = () => {
    switch (artifact.renderFormat) {
      case 'mermaid':
        return <MermaidRenderer sourceCode={artifact.sourceCode} config={artifact.config} />;
      case 'katex':
        return <KaTeXRenderer sourceCode={artifact.sourceCode} config={artifact.config} />;
      case 'react_flow':
        return <ReactFlowRenderer sourceCode={artifact.sourceCode} config={artifact.config} />;
      case 'pyodide':
        return <PyodideRunner sourceCode={artifact.sourceCode} config={artifact.config} />;
      case 'pglite':
        return <PGliteRunner sourceCode={artifact.sourceCode} config={artifact.config} />;
      case 'svg':
        return <SVGRenderer sourceCode={artifact.sourceCode} config={artifact.config} />;
      case 'monaco':
        return <MonacoRenderer sourceCode={artifact.sourceCode} language={artifact.config.language as string} config={artifact.config} />;
      case 'custom_js':
        return (
          <div className="custom-js-artifact">
            <p>Custom JavaScript artifact - implement custom renderer</p>
            <pre>{artifact.sourceCode}</pre>
          </div>
        );
      default:
        return <pre>{artifact.sourceCode}</pre>;
    }
  };

  return (
    <div className={`visual-artifact ${expanded ? 'expanded' : ''}`} data-artifact-id={artifact.id}>
      <div className="visual-artifact-header">
        <h4 className="visual-artifact-title">{artifact.title}</h4>
        <div className="visual-artifact-meta">
          <span className="artifact-type">{artifact.artifactType}</span>
          <span className="artifact-format">{artifact.renderFormat}</span>
          {artifact.validated !== undefined && (
            <span className={`validation-badge ${artifact.validated ? 'valid' : 'invalid'}`}>
              {artifact.validated ? '✓ Validated' : '✗ Invalid'}
            </span>
          )}
        </div>
      </div>

      {artifact.description && (
        <p className="visual-artifact-description">{artifact.description}</p>
      )}

      <div className="visual-artifact-content" onClick={handleView}>
        {renderContent()}
      </div>

      {interactive && (
        <div className="visual-artifact-actions">
          <button
            onClick={handleValidate}
            className="btn btn-secondary btn-sm"
            disabled={validationResult?.valid}
          >
            {validationResult?.valid ? '✓ Validated' : 'Validate'}
          </button>
          <button
            onClick={handleView}
            className="btn btn-secondary btn-sm"
          >
            Expand
          </button>
          <details className="artifact-source-toggle">
            <summary>Show source</summary>
            <pre className="artifact-source">{artifact.sourceCode}</pre>
          </details>
        </div>
      )}

      {validationResult && (
        <div className={`validation-result ${validationResult.valid ? 'success' : 'error'}`} role="alert">
          {validationResult.valid ? '✓ Artifact is valid' : (
            <>
              <p>Validation errors:</p>
              <pre>{JSON.stringify(validationResult.errors, null, 2)}</pre>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// VISUAL ARTIFACT GALLERY
// ============================================================================

interface VisualArtifactGalleryProps {
  artifacts: VisualLearningArtifact[];
  onValidate?: (artifactId: string) => Promise<{ valid: boolean; errors?: Record<string, unknown> }>;
  onView?: (artifactId: string) => void;
}

export function VisualArtifactGallery({ artifacts, onValidate, onView }: VisualArtifactGalleryProps) {
  if (artifacts.length === 0) {
    return <div className="artifact-gallery-empty">No visual artifacts for this session</div>;
  }

  return (
    <div className="visual-artifact-gallery" role="list" aria-label="Visual learning artifacts">
      {artifacts.map(artifact => (
        <div key={artifact.id} className="artifact-gallery-item" role="listitem">
          <VisualArtifactRenderer
            artifact={artifact}
            onValidate={onValidate}
            onView={onView}
            interactive={true}
          />
        </div>
      ))}
    </div>
  );
}

// Export all renderers
export const VisualRenderers = {
  mermaid: MermaidRenderer,
  katex: KaTeXRenderer,
  react_flow: ReactFlowRenderer,
  pyodide: PyodideRunner,
  pglite: PGliteRunner,
  svg: SVGRenderer,
  monaco: MonacoRenderer,
};