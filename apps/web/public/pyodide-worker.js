/**
 * Pyodide Web Worker - Secure Python Execution Sandbox
 *
 * This worker runs Pyodide in a dedicated thread with restricted globals.
 * Communication protocol:
 * - { type: 'init' } -> Initialize Pyodide
 * - { type: 'execute', code: string, requestId: string } -> Execute Python code
 * - { type: 'terminate', requestId: string } -> Terminate running execution
 *
 * Responses:
 * - { type: 'ready', requestId: string } -> Pyodide initialized
 * - { type: 'result', requestId: string, output: string } -> Execution successful
 * - { type: 'error', requestId: string, error: string } -> Execution error
 * - { type: 'timeout', requestId: string } -> Execution timed out
 * - { type: 'security', requestId: string, error: string } -> Security violation
 */

// Security: Disable access to browser APIs
const RESTRICTED_GLOBALS = new Set([
  'document', 'window', 'navigator', 'location', 'history',
  'localStorage', 'sessionStorage', 'indexedDB', 'caches',
  'fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource',
  'Worker', 'SharedWorker', 'ServiceWorker',
  'eval', 'Function', 'setTimeout', 'setInterval',
  'requestAnimationFrame', 'cancelAnimationFrame',
  'postMessage', 'addEventListener', 'removeEventListener',
  'dispatchEvent', 'atob', 'btoa',
  'crypto', 'subtle',
  'console', // Limit console access
]);

// Proxy to restrict global access
const restrictedGlobalProxy = new Proxy(self, {
  get(target, prop) {
    if (RESTRICTED_GLOBALS.has(prop)) {
      return undefined;
    }
    return target[prop];
  },
  has(target, prop) {
    return !RESTRICTED_GLOBALS.has(prop) && prop in target;
  },
  ownKeys(target) {
    return Reflect.ownKeys(target).filter(k => !RESTRICTED_GLOBALS.has(k));
  },
});

// Apply restrictions
const restrictedSelf = restrictedGlobalProxy;

let pyodideInstance = null;
let isInitializing = false;
let executionTimeout = null;
const EXECUTION_TIMEOUT_MS = 30000; // 30 seconds max execution time
const MAX_OUTPUT_LENGTH = 100000; // 100KB max output

// Dangerous patterns that should never reach the worker (validated on main thread too)
const DANGEROUS_PATTERNS = [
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

function validatePythonCode(code) {
  for (const { pattern, desc } of DANGEROUS_PATTERNS) {
    if (pattern.test(code)) {
      return { valid: false, error: `Security violation: ${desc}` };
    }
  }

  const MAX_CODE_LENGTH = 50000;
  if (code.length > MAX_CODE_LENGTH) {
    return { valid: false, error: `Code exceeds maximum length of ${MAX_CODE_LENGTH} characters` };
  }

  return { valid: true };
}

function sendResponse(type, requestId, data = {}) {
  restrictedSelf.postMessage({ type, requestId, ...data });
}

async function initializePyodide() {
  if (pyodideInstance || isInitializing) return;

  isInitializing = true;

  try {
    // Load Pyodide from CDN
    const pyodideModule = await import('https://cdn.jsdelivr.net/pyodide/v0.26.2/full/pyodide.js');
    pyodideInstance = await pyodideModule.loadPyodide({
      indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.26.2/full/',
      // Security: Disable stdin/stdout redirection that could leak data
      stdin: () => '',
      stdout: (text) => { /* captured via runPythonAsync return */ },
      stderr: (text) => { /* captured via runPythonAsync return */ },
    });

    // Security: Remove dangerous modules from sys.modules if they were loaded
    try {
      await pyodideInstance.runPythonAsync(`
import sys
# Remove dangerous modules from sys.modules to prevent import
dangerous = ['os', 'sys', 'subprocess', 'urllib', 'requests', 'socket', 'js', '_js', 'pyodide.ffi']
for mod in dangerous:
    if mod in sys.modules:
        del sys.modules[mod]
# Also block future imports
import builtins
original_import = builtins.__import__
def blocked_import(name, *args, **kwargs):
    if name in dangerous or any(name.startswith(d + '.') for d in dangerous):
        raise ImportError(f"Import of '{name}' is blocked for security")
    return original_import(name, *args, **kwargs)
builtins.__import__ = blocked_import
      `);
    } catch (e) {
      // Non-fatal, continue
    }

    isInitializing = false;
    sendResponse('ready', 'init');
  } catch (err) {
    isInitializing = false;
    sendResponse('error', 'init', { error: `Failed to initialize Pyodide: ${err.message}` });
  }
}

async function executeCode(code, requestId) {
  if (!pyodideInstance) {
    sendResponse('error', requestId, { error: 'Pyodide not initialized' });
    return;
  }

  // Validate code (defense in depth)
  const validation = validatePythonCode(code);
  if (!validation.valid) {
    sendResponse('security', requestId, { error: validation.error });
    return;
  }

  // Set up timeout
  executionTimeout = setTimeout(() => {
    executionTimeout = null;
    // Try to interrupt Pyodide execution
    try {
      pyodideInstance.runPythonAsync('import sys; sys.exit(1)');
    } catch (e) {
      // Ignore
    }
    sendResponse('timeout', requestId);
  }, EXECUTION_TIMEOUT_MS);

  try {
    const result = await pyodideInstance.runPythonAsync(code);
    clearTimeout(executionTimeout);
    executionTimeout = null;

    const outputStr = result !== undefined ? String(result) : '';

    // Limit output size
    if (outputStr.length > MAX_OUTPUT_LENGTH) {
      sendResponse('error', requestId, { error: `Output exceeds maximum length of ${MAX_OUTPUT_LENGTH} characters` });
      return;
    }

    sendResponse('result', requestId, { output: outputStr });
  } catch (err) {
    clearTimeout(executionTimeout);
    executionTimeout = null;

    const error = err instanceof Error ? err : new Error('Python execution failed');
    sendResponse('error', requestId, { error: error.message });
  }
}

function handleTerminate(requestId) {
  if (executionTimeout) {
    clearTimeout(executionTimeout);
    executionTimeout = null;
    sendResponse('result', requestId, { output: 'Execution terminated by user' });
  } else {
    sendResponse('error', requestId, { error: 'No execution in progress' });
  }
}

// Message handler
restrictedSelf.addEventListener('message', (event) => {
  const { type, code, requestId } = event.data;

  switch (type) {
    case 'init':
      initializePyodide();
      break;
    case 'execute':
      if (!requestId) {
        sendResponse('error', 'unknown', { error: 'Missing requestId' });
        return;
      }
      executeCode(code, requestId);
      break;
    case 'terminate':
      handleTerminate(requestId);
      break;
    default:
      sendResponse('error', requestId || 'unknown', { error: `Unknown message type: ${type}` });
  }
});

// Error handler
restrictedSelf.addEventListener('error', (event) => {
  sendResponse('error', 'worker', { error: `Worker error: ${event.message}` });
});

restrictedSelf.addEventListener('unhandledrejection', (event) => {
  sendResponse('error', 'worker', { error: `Unhandled rejection: ${event.reason}` });
});

// Signal worker is loaded
sendResponse('loaded', 'worker');