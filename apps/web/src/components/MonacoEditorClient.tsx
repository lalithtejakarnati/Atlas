'use client';

import { Button } from '@atlas/ui';
import { Select } from '@atlas/ui';
import { Play, Save, ChevronDown, Terminal, Minimize2, Maximize2, Copy, Download } from 'lucide-react';
import * as monaco from 'monaco-editor';
import { useEffect, useRef, useState, useCallback } from 'react';

import { useToast } from '@/hooks/use-toast';

interface MonacoEditorClientProps {
  path: string;
  language: string;
  value: string;
  onChange: (value: string) => void;
  theme?: string;
  height?: string;
  readOnly?: boolean;
  minimap?: boolean;
  lineNumbers?: boolean;
  wordWrap?: 'on' | 'off' | 'wordWrapColumn' | 'bounded';
  onExecute?: (code: string, language: string) => Promise<string>;
}

const languageMap: Record<string, string> = {
  javascript: 'javascript',
  typescript: 'typescript',
  python: 'python',
  sql: 'sql',
  html: 'html',
  css: 'css',
  json: 'json',
  markdown: 'markdown',
  text: 'plaintext',
  yaml: 'yaml',
  bash: 'shell',
  dockerfile: 'dockerfile',
};

const languageOptions = [
  { value: 'javascript', label: 'JavaScript' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'python', label: 'Python' },
  { value: 'sql', label: 'SQL' },
  { value: 'html', label: 'HTML' },
  { value: 'css', label: 'CSS' },
  { value: 'json', label: 'JSON' },
  { value: 'markdown', label: 'Markdown' },
  { value: 'yaml', label: 'YAML' },
  { value: 'bash', label: 'Bash' },
  { value: 'dockerfile', label: 'Dockerfile' },
  { value: 'plaintext', label: 'Plain Text' },
];

export function MonacoEditorClient({
  path,
  language,
  value,
  onChange,
  theme = 'vs-dark',
  height = '400px',
  readOnly = false,
  minimap = false,
  lineNumbers = true,
  wordWrap = 'on',
  onExecute,
}: MonacoEditorClientProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const editorInstanceRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const [mounted, setMounted] = useState(false);
  const [currentLanguage, setCurrentLanguage] = useState(language);
  const [isExecuting, setIsExecuting] = useState(false);
  const [executionOutput, setExecutionOutput] = useState<string>('');
  const [showOutput, setShowOutput] = useState(false);
  const ignoreChangeRef = useRef(false);

  // Toast notifications
  const { toast } = useToast();

  // Initialize Monaco Editor
  useEffect(() => {
    if (!editorRef.current || editorInstanceRef.current) return;

    // Configure Monaco
    monaco.editor.defineTheme('atlas-dark', {
      base: 'vs-dark',
      inherit: true,
      rules: [],
      colors: {
        'editor.background': '#1e1e1e',
        'editor.foreground': '#d4d4d4',
        'editor.lineHighlightBackground': '#2d2d2d',
        'editor.selectionBackground': '#264f78',
        'editor.inactiveSelectionBackground': '#3a3d41',
        'editorCursor.foreground': '#aeafad',
        'editorWhitespace.foreground': '#3a3d41',
      },
    });

    const editor = monaco.editor.create(editorRef.current, {
      value,
      language: languageMap[language] || 'plaintext',
      theme: 'atlas-dark',
      automaticLayout: true,
      minimap: { enabled: minimap },
      lineNumbers: lineNumbers ? 'on' : 'off',
      wordWrap,
      readOnly,
      scrollBeyondLastLine: false,
      fontSize: 14,
      tabSize: 2,
    });

    editorInstanceRef.current = editor;
    setMounted(true);

    // Handle content changes
    editor.onDidChangeModelContent(() => {
      if (ignoreChangeRef.current) return;
      const newValue = editor.getValue();
      onChange(newValue);
    });

    return () => {
      editor.dispose();
      editorInstanceRef.current = null;
    };
  }, []);

  // Update editor value when props change
  useEffect(() => {
    if (editorInstanceRef.current && !ignoreChangeRef.current) {
      const currentValue = editorInstanceRef.current.getValue();
      if (currentValue !== value) {
        ignoreChangeRef.current = true;
        editorInstanceRef.current.setValue(value);
        ignoreChangeRef.current = false;
      }
    }
  }, [value]);

  // Update language when it changes
  useEffect(() => {
    if (editorInstanceRef.current && currentLanguage !== language) {
      setCurrentLanguage(language);
      monaco.editor.setModelLanguage(editorInstanceRef.current.getModel()!, languageMap[language] || 'plaintext');
    }
  }, [language]);

  // Handle language change
  const handleLanguageChange = (newLanguage: string) => {
    setCurrentLanguage(newLanguage);
    if (editorInstanceRef.current) {
      monaco.editor.setModelLanguage(editorInstanceRef.current.getModel()!, languageMap[newLanguage] || 'plaintext');
    }
  };

  // Execute code based on language
  const handleExecute = async () => {
    if (!editorInstanceRef.current) return;
    setIsExecuting(true);
    setExecutionOutput('');
    setShowOutput(true);

    const code = editorInstanceRef.current.getValue();
    const lang = currentLanguage;

    try {
      let output = '';
      if (onExecute) {
        // Use provided execute function (e.g., Pyodide client-side execution)
        output = await onExecute(code, lang);
      } else if (lang === 'python') {
        // Python execution via Pyodide (server fallback)
        const response = await fetch('/api/execute/python', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code }),
        });
        const data = await response.json();
        output = data.output || data.error || 'Execution completed';
      } else if (lang === 'sql') {
        // SQL execution via PGlite
        const response = await fetch('/api/execute/sql', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: code }),
        });
        const data = await response.json();
        output = data.output || data.error || 'Execution completed';
      } else if (lang === 'javascript' || lang === 'typescript') {
        // JavaScript/TypeScript execution
        const response = await fetch('/api/execute/javascript', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code }),
        });
        const data = await response.json();
        output = data.output || data.error || 'Execution completed';
      } else {
        output = `Execution not supported for ${lang}`;
      }
      setExecutionOutput(output);
    } catch (error) {
      setExecutionOutput(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsExecuting(false);
    }
  };

  // Save file
  const handleSave = () => {
    // The onChange handler already saves via auto-save
    // This could trigger an explicit save to the server
    toast({ title: 'File saved', description: 'Auto-save is enabled', variant: 'success' });
  };

  // Copy content
  const handleCopy = () => {
    if (editorInstanceRef.current) {
      navigator.clipboard.writeText(editorInstanceRef.current.getValue());
    }
  };

  // Download file
  const handleDownload = () => {
    if (editorInstanceRef.current) {
      const content = editorInstanceRef.current.getValue();
      const blob = new Blob([content], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = path.split('/').pop() || 'file.txt';
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  return (
    <div className="flex flex-col h-full bg-gray-900 rounded-lg border border-gray-700 overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center justify-between p-2 bg-gray-800 border-b border-gray-700">
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-400 truncate max-w-[200px]">{path}</span>
          <Select
            value={currentLanguage}
            onChange={handleLanguageChange}
            options={languageOptions}
            className="w-36"
          />
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" onClick={handleExecute} disabled={isExecuting || readOnly}>
            <Play className="w-4 h-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={handleSave} disabled={readOnly}>
            <Save className="w-4 h-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={handleCopy}>
            <Copy className="w-4 h-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={handleDownload}>
            <Download className="w-4 h-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setShowOutput(!showOutput)}>
            {showOutput ? <Minimize2 className="w-4 h-4" /> : <Terminal className="w-4 h-4" />}
          </Button>
        </div>
      </div>

      {/* Editor */}
      <div ref={editorRef} className="flex-1" style={{ height: 'calc(100% - 150px)' }} />

      {/* Output Panel */}
      {showOutput && (
        <div className="bg-gray-950 border-t border-gray-700 p-3 max-h-64 overflow-auto">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-gray-400">Output</span>
            {isExecuting && <span className="text-xs text-blue-400 animate-pulse">Running...</span>}
          </div>
          <pre className="text-xs text-gray-300 font-mono whitespace-pre-wrap">{executionOutput || 'No output'}</pre>
        </div>
      )}
    </div>
  );
}