"use client";

import { Award, Bug, Clock, Code, Database, Play, Star } from 'lucide-react';
import Link from 'next/link';
import { useState, useEffect } from 'react';

import { Button } from '@/components/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/card';
import { Navigation } from '@/components/navigation';
import { useAuth } from '@/contexts/auth-context';

const challenges = [
  { id: '1', title: 'Create Your First HTML Page', type: 'coding', difficulty: 'beginner', domain: 'frontend', points: 50, time: '10 min' },
  { id: '2', title: 'Fix the CSS Layout Bug', type: 'debugging', difficulty: 'beginner', domain: 'frontend', points: 40, time: '15 min' },
  { id: '3', title: 'Write a SELECT Query', type: 'sql', difficulty: 'beginner', domain: 'database', points: 30, time: '5 min' },
  { id: '4', title: 'Build a REST API', type: 'coding', difficulty: 'intermediate', domain: 'backend', points: 100, time: '30 min' },
  { id: '5', title: 'Optimize the Slow Function', type: 'debugging', difficulty: 'advanced', domain: 'frontend', points: 150, time: '20 min' },
  { id: '6', title: 'Design a Database Schema', type: 'coding', difficulty: 'intermediate', domain: 'database', points: 80, time: '25 min' },
];

const typeIcons = {
  coding: Code,
  debugging: Bug,
  sql: Database,
  quiz: Award,
};

export default function ChallengesPage() {
  const { user } = useAuth();
  const [completedCount, setCompletedCount] = useState(0);

  useEffect(() => {
    // In a real implementation, this would fetch from the database
    // For demo purposes, we'll count local storage completions
    const count = Object.keys(localStorage).filter(
      key => key.startsWith('challenge-completed-')
    ).length;
    setCompletedCount(count);
  }, []);

  if (!user) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <main className="container mx-auto px-4 py-8">
          <Card className="max-w-2xl mx-auto">
            <CardHeader className="text-center">
              <CardTitle>Sign In Required</CardTitle>
              <CardDescription>
                You need to sign in to access challenges and track your progress.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex justify-center gap-4">
              <Link href="/auth/signin">
                <Button>Sign In</Button>
              </Link>
              <Link href="/auth/signup">
                <Button variant="outline">Sign Up</Button>
              </Link>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main id="main-content" className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Practice Arena</h1>
          <p className="text-muted-foreground">
            Complete challenges to build your skills. {completedCount} completed.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {challenges.map((challenge) => {
            const Icon = typeIcons[challenge.type as keyof typeof typeIcons];
            return (
              <Card key={challenge.id} className="hover:shadow-lg transition-shadow cursor-pointer">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <Icon className="h-8 w-8 text-primary" />
                    <span className={`text-xs px-2 py-1 rounded-full ${
                      challenge.difficulty === 'beginner' ? 'bg-green-500/10 text-green-500' :
                      challenge.difficulty === 'intermediate' ? 'bg-yellow-500/10 text-yellow-500' :
                      'bg-red-500/10 text-red-500'
                    }`}>
                      {challenge.difficulty}
                    </span>
                  </div>
                  <CardTitle className="mt-2">{challenge.title}</CardTitle>
                  <CardDescription>Domain: {challenge.domain}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between text-sm text-muted-foreground mb-4">
                    <span className="flex items-center gap-1">
                      <Clock className="h-4 w-4" />
                      {challenge.time}
                    </span>
                    <span className="flex items-center gap-1">
                      <Star className="h-4 w-4" />
                      {challenge.points} pts
                    </span>
                  </div>
                  <Link href={`/challenges/${challenge.id}`}>
                    <Button variant="outline" size="sm" className="w-full">
                      <Play className="h-4 w-4 mr-2" />
                      Start Challenge
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </main>
    </div>
  );
}
