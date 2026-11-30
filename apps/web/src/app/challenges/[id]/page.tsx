"use client";

import { Check, X, Play, RefreshCw, Code, AlertCircle, CheckCircle } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/components/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/card';
import { Navigation } from '@/components/navigation';
import { useAuth } from '@/contexts/auth-context';

const challenges: Record<string, any> = {
  '1': {
    id: '1',
    title: 'Create Your First HTML Page',
    type: 'coding',
    difficulty: 'beginner',
    domain: 'frontend',
    points: 50,
    time: '10 min',
    description: 'Create a valid HTML5 page with a title, heading, and paragraph. This challenge teaches the basic structure of an HTML document.',
    starterCode: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>My First Page</title>
</head>
<body>

</body>
</html>`,
    solution: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>My First Page</title>
</head>
<body>
  <h1>Welcome to My Page</h1>
  <p>This is my first HTML page!</p>
</body>
</html>`,
    tests: [
      { name: 'Has doctype declaration', check: (code: string) => code.includes('<!DOCTYPE html>') },
      { name: 'Has html root element', check: (code: string) => code.includes('<html') && code.includes('</html>') },
      { name: 'Has head section', check: (code: string) => code.includes('<head>') && code.includes('</head>') },
      { name: 'Has title element', check: (code: string) => code.includes('<title>') && code.includes('</title>') },
      { name: 'Has body section', check: (code: string) => code.includes('<body>') && code.includes('</body>') },
      { name: 'Has h1 heading', check: (code: string) => code.includes('<h1>') && code.includes('</h1>') },
      { name: 'Has p paragraph', check: (code: string) => code.includes('<p>') && code.includes('</p>') },
    ],
  },
  '2': {
    id: '2',
    title: 'Fix the CSS Layout Bug',
    type: 'debugging',
    difficulty: 'beginner',
    domain: 'frontend',
    points: 40,
    time: '15 min',
    description: 'Fix the CSS so the card centers properly using Flexbox. The card should be horizontally and vertically centered.',
    starterCode: `.container {
  display: flex;
  height: 100vh;
}

.card {
  width: 300px;
  padding: 2rem;
  background: white;
  border-radius: 8px;
  box-shadow: 0 4px 6px rgba(0,0,0,0.1);
}`,
    solution: `.container {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100vh;
}

.card {
  width: 300px;
  padding: 2rem;
  background: white;
  border-radius: 8px;
  box-shadow: 0 4px 6px rgba(0,0,0,0.1);
}`,
    tests: [
      { name: 'Container uses flex display', check: (code: string) => code.includes('display: flex') },
      { name: 'Container has justify-content: center', check: (code: string) => code.includes('justify-content: center') },
      { name: 'Container has align-items: center', check: (code: string) => code.includes('align-items: center') },
    ],
  },
  '3': {
    id: '3',
    title: 'Write a SELECT Query',
    type: 'sql',
    difficulty: 'beginner',
    domain: 'database',
    points: 30,
    time: '5 min',
    description: 'Write a SQL query to select all users from the users table who are older than 18 years.',
    starterCode: `SELECT * FROM users
WHERE age > 18;`,
    solution: `SELECT * FROM users
WHERE age > 18;`,
    tests: [
      { name: 'Uses SELECT', check: (code: string) => /SELECT\s+/i.test(code) },
      { name: 'Selects from users table', check: (code: string) => /FROM\s+users/i.test(code) },
      { name: 'Has WHERE clause with age > 18', check: (code: string) => /WHERE\s+age\s*>\s*18/i.test(code) },
    ],
  },
};

export default function ChallengeDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const challengeId = params.id as string;
  const challenge = challenges[challengeId];

  const [code, setCode] = useState(challenge?.starterCode || '');
  const [output, setOutput] = useState<string[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [testResults, setTestResults] = useState<Record<string, boolean>>({});
  const [completed, setCompleted] = useState(false);

  const runTests = async () => {
    if (!challenge) return;

    setIsRunning(true);
    setOutput([]);

    const results: Record<string, boolean> = {};
    const outputLines: string[] = [];

    for (const test of challenge.tests) {
      const passed = test.check(code);
      results[test.name] = passed;
      outputLines.push(`${passed ? '✓' : '✗'} ${test.name}`);
    }

    setTestResults(results);
    setOutput(outputLines);

    const allPassed = Object.values(results).every(v => v);
    if (allPassed) {
      setCompleted(true);
      outputLines.push('\n🎉 All tests passed! Challenge completed!');
    }

    setIsRunning(false);
  };

  const resetCode = () => {
    setCode(challenge?.starterCode || '');
    setTestResults({});
    setOutput([]);
    setCompleted(false);
  };

  if (!challenge) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <main className="container mx-auto px-4 py-8">
          <Card>
            <CardContent className="py-12 text-center">
              <h2 className="text-xl font-bold mb-2">Challenge Not Found</h2>
              <p className="text-muted-foreground">The challenge you&apos;re looking for doesn&apos;t exist.</p>
              <Button onClick={() => router.push('/challenges')} className="mt-4">
                Back to Challenges
              </Button>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  const allPassed = Object.keys(testResults).length > 0 && Object.values(testResults).every(v => v);

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-4">
            <Code className="h-6 w-6 text-primary" />
            <h1 className="text-3xl font-bold">{challenge.title}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
            <span className={`px-2 py-1 rounded-full ${
              challenge.difficulty === 'beginner' ? 'bg-green-500/10 text-green-500' :
              challenge.difficulty === 'intermediate' ? 'bg-yellow-500/10 text-yellow-500' :
              'bg-red-500/10 text-red-500'
            }`}>
              {challenge.difficulty}
            </span>
            <span className="flex items-center gap-1">
              <Play className="h-4 w-4" />
              {challenge.time}
            </span>
            <span className="flex items-center gap-1">
              <Code className="h-4 w-4" />
              {challenge.points} pts
            </span>
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Description</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground mb-4">{challenge.description}</p>
              <div className="bg-muted p-4 rounded-lg font-mono text-sm">
                <h4 className="font-medium mb-2">Starter Code:</h4>
                <pre className="whitespace-pre-wrap">{challenge.starterCode}</pre>
              </div>
            </CardContent>
          </Card>

          <Card className="h-[600px] flex flex-col">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Code Editor</CardTitle>
                <div className="flex items-center gap-2">
                  {completed && (
                    <div className="flex items-center gap-1 text-green-500 text-sm">
                      <CheckCircle className="h-4 w-4" />
                      Completed
                    </div>
                  )}
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={runTests}
                    disabled={isRunning}
                  >
                    <Play className={`h-4 w-4 mr-2 ${isRunning ? 'animate-spin' : ''}`} />
                    {isRunning ? 'Running...' : 'Run Tests'}
                  </Button>
                  <Button variant="outline" size="sm" onClick={resetCode} disabled={isRunning}>
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Reset
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="flex-1 p-0 relative">
              <textarea
                className="absolute inset-0 bg-transparent w-full h-full p-4 font-mono text-sm resize-none focus:outline-none"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                spellCheck={false}
                placeholder="Write your code here..."
                disabled={completed}
              />
            </CardContent>
          </Card>

          <Card className="h-[600px] flex flex-col">
            <CardHeader>
              <CardTitle>Test Results</CardTitle>
            </CardHeader>
            <CardContent className="flex-1 p-0">
              {Object.keys(testResults).length === 0 ? (
                <div className="h-full flex items-center justify-center text-muted-foreground">
                  <p>Click &#34;Run Tests&#34; to validate your solution</p>
                </div>
              ) : (
                <div className="h-full overflow-auto p-4 font-mono text-sm">
                  <div className="space-y-2">
                    {challenge.tests.map((test: any) => (
                      <div key={test.name} className="flex items-center justify-between p-3 border rounded-lg">
                        <span>{test.name}</span>
                        <span className={testResults[test.name] ? 'text-green-500' : 'text-red-500'}>
                          {testResults[test.name] ? (
                            <Check className="h-5 w-5" />
                          ) : (
                            <X className="h-5 w-5" />
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                  {allPassed && (
                    <div className="mt-4 p-3 bg-green-500/10 border border-green-500/20 rounded-lg text-green-500">
                      <div className="flex items-center gap-2">
                        <CheckCircle className="h-5 w-5" />
                        <span className="font-medium">All tests passed! Challenge completed!</span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {completed && (
          <Card className="mt-6 border-primary/20 bg-primary/5">
            <CardHeader>
              <CardTitle className="text-primary">Reference Solution</CardTitle>
            </CardHeader>
            <CardContent>
              <pre className="bg-muted p-4 rounded-lg font-mono text-sm overflow-auto whitespace-pre-wrap">
                {challenge.solution}
              </pre>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
