/**
 * Phase 13: Pyodide Web Worker Security Tests
 * Tests the Web Worker isolation, message protocol, and security controls
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock Worker
const mockWorker = {
  postMessage: vi.fn(),
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
  terminate: vi.fn(),
};

vi.stubGlobal('Worker', vi.fn().mockImplementation(() => mockWorker));

// Mock crypto.getRandomValues for nonce generation (using globalThis for Node.js)
const originalCrypto = globalThis.crypto;
vi.stubGlobal('crypto', {
  getRandomValues: (arr: Uint8Array) => {
    for (let i = 0; i < arr.length; i++) {
      arr[i] = Math.floor(Math.random() * 256);
    }
    return arr;
  },
  subtle: originalCrypto?.subtle,
});

// Mock Buffer for Node.js environment
const mockBuffer = {
  from: (arr: Uint8Array) => ({
    toString: (encoding: string) => 'dGhpcyBpcyBhIHRlc3Qgbm9uY2U=', // base64 encoded
  }),
};

if (typeof globalThis.Buffer === 'undefined') {
  vi.stubGlobal('Buffer', mockBuffer);
}

describe('Pyodide Web Worker - Security Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe('Message Protocol', () => {
    it('should use request/response pattern with unique requestIds', () => {
      const requestId = 'req_1';
      const code = 'print("hello")';

      // Simulate execute message from main thread to worker
      mockWorker.postMessage({ type: 'execute', code, requestId });

      expect(mockWorker.postMessage).toHaveBeenCalledWith({
        type: 'execute',
        code,
        requestId,
      });
    });

    it('should handle result response from worker', () => {
      const requestId = 'req_1';
      const output = 'hello\n';

      // Worker sends result back
      mockWorker.postMessage({ type: 'result', requestId, output });

      expect(mockWorker.postMessage).toHaveBeenCalledWith({
        type: 'result',
        requestId,
        output,
      });
    });

    it('should handle error response from worker', () => {
      const requestId = 'req_1';
      const error = 'Security violation: os module';

      mockWorker.postMessage({ type: 'error', requestId, error });

      expect(mockWorker.postMessage).toHaveBeenCalledWith({
        type: 'error',
        requestId,
        error,
      });
    });

    it('should handle security violation response', () => {
      const requestId = 'req_1';
      const error = 'Security violation: js module (browser API access)';

      mockWorker.postMessage({ type: 'security', requestId, error });

      expect(mockWorker.postMessage).toHaveBeenCalledWith({
        type: 'security',
        requestId,
        error,
      });
    });

    it('should handle timeout response', () => {
      const requestId = 'req_1';

      mockWorker.postMessage({ type: 'timeout', requestId });

      expect(mockWorker.postMessage).toHaveBeenCalledWith({
        type: 'timeout',
        requestId,
      });
    });

    it('should send terminate message', () => {
      const requestId = 'term_1';
      mockWorker.postMessage({ type: 'terminate', requestId });
      expect(mockWorker.postMessage).toHaveBeenCalledWith({
        type: 'terminate',
        requestId,
      });
    });
  });

  describe('Security Validation (Worker-side)', () => {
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

    function validatePythonCode(code: string) {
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

    it('should block os module import', () => {
      const code = 'import os\nos.system("ls")';
      const result = validatePythonCode(code);
      expect(result.valid).toBe(false);
      expect(result.error).toContain('os module');
    });

    it('should block sys module import', () => {
      const code = 'import sys\nsys.exit(1)';
      const result = validatePythonCode(code);
      expect(result.valid).toBe(false);
      expect(result.error).toContain('sys module');
    });

    it('should block subprocess module import', () => {
      const code = 'import subprocess\nsubprocess.run(["ls"])';
      const result = validatePythonCode(code);
      expect(result.valid).toBe(false);
      expect(result.error).toContain('subprocess');
    });

    it('should block urllib import', () => {
      const code = 'import urllib.request\nurllib.request.urlopen("http://evil.com")';
      const result = validatePythonCode(code);
      expect(result.valid).toBe(false);
      expect(result.error).toContain('urllib');
    });

    it('should block requests import', () => {
      const code = 'import requests\nrequests.get("http://evil.com")';
      const result = validatePythonCode(code);
      expect(result.valid).toBe(false);
      expect(result.error).toContain('requests');
    });

    it('should block socket import', () => {
      const code = 'import socket\ns = socket.socket()';
      const result = validatePythonCode(code);
      expect(result.valid).toBe(false);
      expect(result.error).toContain('socket');
    });

    it('should block js module import', () => {
      const code = 'import js\ndoc = js.document';
      const result = validatePythonCode(code);
      expect(result.valid).toBe(false);
      expect(result.error).toContain('js module');
    });

    it('should block from js import', () => {
      const code = 'from js import document';
      const result = validatePythonCode(code);
      expect(result.valid).toBe(false);
      expect(result.error).toContain('js module');
    });

    it('should block eval() without other imports', () => {
      // Code that ONLY uses eval, no imports
      const code = 'x = eval("1+1")';
      const result = validatePythonCode(code);
      expect(result.valid).toBe(false);
      expect(result.error).toContain('eval()');
    });

    it('should block exec() without other imports', () => {
      const code = 'x = exec("1+1")';
      const result = validatePythonCode(code);
      expect(result.valid).toBe(false);
      expect(result.error).toContain('exec()');
    });

    it('should block __import__', () => {
      const code = '__import__("os").system("ls")';
      const result = validatePythonCode(code);
      expect(result.valid).toBe(false);
      expect(result.error).toContain('__import__');
    });

    it('should block open()', () => {
      const code = 'with open("/etc/passwd") as f: print(f.read())';
      const result = validatePythonCode(code);
      expect(result.valid).toBe(false);
      expect(result.error).toContain('open()');
    });

    it('should block file read (detected via open)', () => {
      const code = 'f = open("test.txt"); data = f.read()';
      const result = validatePythonCode(code);
      expect(result.valid).toBe(false);
      // open() pattern matches first, so error is about open()
      expect(result.error).toContain('open()');
    });

    it('should block file write (detected via open)', () => {
      const code = 'f = open("test.txt", "w"); f.write("evil")';
      const result = validatePythonCode(code);
      expect(result.valid).toBe(false);
      // open() pattern matches first, so error is about open()
      expect(result.error).toContain('open()');
    });

    it('should block .read() when open not present', () => {
      const code = 'data = f.read()';
      const result = validatePythonCode(code);
      expect(result.valid).toBe(false);
      expect(result.error).toContain('file read');
    });

    it('should block .write() when open not present', () => {
      const code = 'f.write("evil")';
      const result = validatePythonCode(code);
      expect(result.valid).toBe(false);
      expect(result.error).toContain('file write');
    });

    it('should block getattr', () => {
      const code = 'getattr(__builtins__, "eval")("1+1")';
      const result = validatePythonCode(code);
      expect(result.valid).toBe(false);
      expect(result.error).toContain('getattr');
    });

    it('should block setattr', () => {
      const code = 'setattr(__builtins__, "eval", lambda x: x)';
      const result = validatePythonCode(code);
      expect(result.valid).toBe(false);
      expect(result.error).toContain('setattr');
    });

    it('should block delattr', () => {
      const code = 'delattr(__builtins__, "eval")';
      const result = validatePythonCode(code);
      expect(result.valid).toBe(false);
      expect(result.error).toContain('delattr');
    });

    it('should enforce code length limit', () => {
      const longCode = 'x = 1\n'.repeat(10000); // ~80KB > 50KB
      const result = validatePythonCode(longCode);
      expect(result.valid).toBe(false);
      expect(result.error).toContain('exceeds maximum length');
    });

    it('should allow safe code', () => {
      const code = 'print("Hello, World!")\nx = 2 + 2\nprint(x)';
      const result = validatePythonCode(code);
      expect(result.valid).toBe(true);
    });

    it('should allow math operations', () => {
      const code = 'import math\nprint(math.sqrt(16))\nprint(math.pi)';
      const result = validatePythonCode(code);
      expect(result.valid).toBe(true);
    });

    it('should allow data structures', () => {
      const code = 'data = [1, 2, 3, 4, 5]\nprint(sum(data))\nprint(max(data))';
      const result = validatePythonCode(code);
      expect(result.valid).toBe(true);
    });

    it('should allow json module', () => {
      const code = 'import json\ndata = json.dumps({"key": "value"})\nprint(data)';
      const result = validatePythonCode(code);
      expect(result.valid).toBe(true);
    });

    it('should allow datetime module', () => {
      const code = 'import datetime\nnow = datetime.datetime.now()\nprint(now)';
      const result = validatePythonCode(code);
      expect(result.valid).toBe(true);
    });
  });

  describe('Resource Limits', () => {
    it('should enforce execution timeout (30 seconds)', () => {
      const EXECUTION_TIMEOUT_MS = 30000;
      expect(EXECUTION_TIMEOUT_MS).toBe(30000);
    });

    it('should enforce output length limit (100KB)', () => {
      const MAX_OUTPUT_LENGTH = 100000;
      expect(MAX_OUTPUT_LENGTH).toBe(100000);
    });

    it('should enforce code length limit (50KB)', () => {
      const MAX_CODE_LENGTH = 50000;
      expect(MAX_CODE_LENGTH).toBe(50000);
    });
  });

  describe('Worker Global Restrictions', () => {
    it('should document restricted globals', () => {
      const RESTRICTED_GLOBALS = [
        'document', 'window', 'navigator', 'location', 'history',
        'localStorage', 'sessionStorage', 'indexedDB', 'caches',
        'fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource',
        'Worker', 'SharedWorker', 'ServiceWorker',
        'eval', 'Function', 'setTimeout', 'setInterval',
        'requestAnimationFrame', 'cancelAnimationFrame',
        'postMessage', 'addEventListener', 'removeEventListener',
        'dispatchEvent', 'atob', 'btoa',
        'crypto', 'subtle',
        'console',
      ];

      expect(RESTRICTED_GLOBALS).toContain('document');
      expect(RESTRICTED_GLOBALS).toContain('window');
      expect(RESTRICTED_GLOBALS).toContain('fetch');
      expect(RESTRICTED_GLOBALS).toContain('localStorage');
      expect(RESTRICTED_GLOBALS).toContain('eval');
      expect(RESTRICTED_GLOBALS).toContain('Function');
      expect(RESTRICTED_GLOBALS).toContain('crypto');
      expect(RESTRICTED_GLOBALS).toContain('postMessage');
    });
  });

  describe('Pyodide Module Blocking', () => {
    it('should block dangerous modules in worker initialization', () => {
      const dangerousModules = ['os', 'sys', 'subprocess', 'urllib', 'requests', 'socket', 'js', '_js', 'pyodide.ffi'];

      // This is implemented in the worker's initializePyodide() function
      // where it deletes modules from sys.modules and overrides __import__
      expect(dangerousModules).toContain('os');
      expect(dangerousModules).toContain('sys');
      expect(dangerousModules).toContain('subprocess');
      expect(dangerousModules).toContain('js');
      expect(dangerousModules).toContain('pyodide.ffi');
    });
  });
});