"use client";

import { FilePlus, FolderOpen, RotateCw, Save, Terminal } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/card';
import { Navigation } from '@/components/navigation';

const languages = [
  { id: 'javascript', name: 'JavaScript', icon: 'js', color: 'text-yellow-500' },
  { id: 'typescript', name: 'TypeScript', icon: 'ts', color: 'text-blue-500' },
  { id: 'python', name: 'Python', icon: 'py', color: 'text-green-500' },
  { id: 'html', name: 'HTML', icon: 'html', color: 'text-orange-500' },
  { id: 'css', name: 'CSS', icon: 'css', color: 'text-purple-500' },
  { id: 'sql', name: 'SQL', icon: 'sql', color: 'text-indigo-500' },
];

const templates = {
  javascript: 'console.log("Hello, World!");\n\n// Try some JavaScript\nconst numbers = [1, 2, 3, 4, 5];\nconst doubled = numbers.map(n => n * 2);\nconsole.log(doubled);',
  typescript: 'console.log("Hello, TypeScript!");\n\ninterface User {\n  name: string;\n  age: number;\n}\n\nconst user: User = { name: "Alice", age: 30 };\nconsole.log(user);',
  python: 'print("Hello, Python!")\n\n# Try some Python\nnumbers = [1, 2, 3, 4, 5]\ndoubled = [n * 2 for n in numbers]\nprint(doubled)',
  html: '<!DOCTYPE html>\n<html lang="en">\n<head>\n    <meta charset="UTF-8">\n    <meta name="viewport" content="width=device-width, initial-scale=1.0">\n    <title>My Page</title>\n    <style>\n        body { font-family: system-ui; padding: 20px; }\n        h1 { color: #14b8a6; }\n    </style>\n</head>\n<body>\n    <h1>Hello, HTML!</h1>\n    <p>Welcome to the playground.</p>\n</body>\n</html>',
  css: '/* CSS Experiment */\n\n.container {\n  display: flex;\n  justify-content: center;\n  align-items: center;\n  height: 100vh;\n  background: linear-gradient(135deg, #14b8a6, #0d9488);\n}\n\n.card {\n  background: white;\n  padding: 2rem;\n  border-radius: 1rem;\n  box-shadow: 0 10px 25px rgba(0,0,0,0.1);\n}',
  sql: '-- SQL Experiment\n\nCREATE TABLE users (\n    id SERIAL PRIMARY KEY,\n    name VARCHAR(100),\n    email VARCHAR(100) UNIQUE\n);\n\nINSERT INTO users (name, email) VALUES \n    (\'Alice\', \'alice@example.com\'),\n    (\'Bob\', \'bob@example.com\');\n\nSELECT * FROM users;',
};

export default function PlaygroundPage() {
  const [language, setLanguage] = useState('javascript');
  const [code, setCode] = useState(templates.javascript);
  const [output, setOutput] = useState('');
  const [isRunning, setIsRunning] = useState(false);

  const runCode = async () => {
    setIsRunning(true);
    setOutput('Running...');

    // Simulate execution delay
    await new Promise(resolve => setTimeout(resolve, 500));

    // In a real implementation, this would call the execution workers
    // For now, we'll show a placeholder
    setOutput(`[${language.toUpperCase()}] Code execution would run here.\n\nIn the full implementation:\n- JavaScript/TypeScript runs in Web Worker\n- Python runs via Pyodide\n- SQL runs via PGlite\n- HTML/CSS shows live preview\n\nThis is a placeholder for the execution engine.`);
    setIsRunning(false);
  };

  const handleLanguageChange = (lang: string) => {
    setLanguage(lang);
    setCode(templates[lang as keyof typeof templates]);
    setOutput('');
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main id="main-content" className="container mx-auto px-4 py-8">
        <div className="mb-6">
          <h1 className="text-3xl font-bold mb-2">Interactive Lab</h1>
          <p className="text-muted-foreground">Experiment with code in your browser</p>
        </div>

        {/* Toolbar */}
        <Card className="mb-4">
          <CardContent className="pt-4">
            <div className="flex flex-wrap items-center gap-4">
              {/* Language Selector */}
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Language:</span>
                <div className="flex gap-1 bg-muted rounded-lg p-1">
                  {languages.map((lang) => (
                    <button
                      key={lang.id}
                      onClick={() => handleLanguageChange(lang.id)}
                      className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                        language === lang.id
                          ? 'bg-background shadow-sm'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <span className={lang.color} aria-hidden="true">{lang.icon}</span>
                      <span className="ml-1">{lang.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1"></div>

              {/* Actions */}
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm">
                  <FilePlus className="h-4 w-4 mr-2" />
                  New File
                </Button>
                <Button variant="outline" size="sm">
                  <FolderOpen className="h-4 w-4 mr-2" />
                  Open
                </Button>
                <Button variant="outline" size="sm">
                  <Save className="h-4 w-4 mr-2" />
                  Save
                </Button>
                <Button variant="secondary" size="sm" onClick={runCode} disabled={isRunning}>
                  <RotateCw className={`h-4 w-4 mr-2 ${isRunning ? 'animate-spin' : ''}`} />
                  {isRunning ? 'Running...' : 'Run'}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Editor and Output */}
        <div className="grid lg:grid-cols-2 gap-4">
          {/* Editor */}
          <Card className="h-[600px] flex flex-col">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle>Editor</CardTitle>
                <span className="text-xs text-muted-foreground capitalize">{language}</span>
              </div>
            </CardHeader>
            <CardContent className="flex-1 p-0 relative">
              <div className="absolute inset-0 bg-muted rounded-lg p-4 font-mono text-sm whitespace-pre-wrap overflow-auto">
                {code.split('\n').map((line, i) => (
                  <div key={i} className="flex">
                    <span className="text-muted-foreground w-8 text-right mr-4 select-none">{i + 1}</span>
                    <span>{line || '&nbsp;'}</span>
                  </div>
                ))}
              </div>
              {/* In real implementation, this would be Monaco Editor */}
              <textarea
                className="absolute inset-0 bg-transparent w-full h-full p-4 font-mono text-sm resize-none focus:outline-none"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                spellCheck={false}
                placeholder="Write your code here..."
              />
            </CardContent>
          </Card>

          {/* Output */}
          <Card className="h-[600px] flex flex-col">
            <CardHeader className="pb-2">
              <CardTitle>Output</CardTitle>
            </CardHeader>
            <CardContent className="flex-1 p-0 relative">
              <div className="absolute inset-0 bg-black/95 rounded-lg p-4 font-mono text-sm whitespace-pre-wrap overflow-auto text-green-300">
                {output || '<No output yet. Click "Run" to execute your code.'}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Feature info */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader>
              <Terminal className="h-8 w-8 text-primary mb-2" />
              <CardTitle>JavaScript & TypeScript</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription>Execute JS/TS directly in the browser using Web Workers with isolated execution context.</CardDescription>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <Terminal className="h-8 w-8 text-primary mb-2" />
              <CardTitle>Python (Pyodide)</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription>Run Python code with access to scientific libraries like NumPy, Pandas, and Matplotlib.</CardDescription>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <Terminal className="h-8 w-8 text-primary mb-2" />
              <CardTitle>SQL (PGlite)</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription>Query and manipulate data with a full PostgreSQL-compatible database in the browser.</CardDescription>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}