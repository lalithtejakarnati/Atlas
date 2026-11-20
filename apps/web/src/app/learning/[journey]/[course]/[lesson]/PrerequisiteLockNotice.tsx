"use client";

import { Lock, Unlock, CheckCircle, BookOpen, AlertCircle } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/card';

interface PrerequisiteLockNoticeProps {
  prerequisites: Array<{
    id: string;
    slug: string;
    title: string;
    position: number;
  }>;
  completed: Array<{
    id: string;
    slug: string;
    title: string;
    position: number;
  }>;
  incomplete: Array<{
    id: string;
    slug: string;
    title: string;
    position: number;
  }>;
  journey: string;
  courseSlug: string;
  currentLessonSlug: string;
}

export function PrerequisiteLockNotice({
  prerequisites,
  completed,
  incomplete,
  journey,
  courseSlug,
  currentLessonSlug,
}: PrerequisiteLockNoticeProps) {
  if (incomplete.length === 0) return null;

  return (
    <>
    <div className="mb-6 animate-fade-in">
      <Card className="border-orange-500/30 bg-orange-500/5">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-orange-500/10 rounded-full">
              <Lock className="h-5 w-5 text-orange-600" />
            </div>
            <div>
              <CardTitle className="text-orange-700 dark:text-orange-300">
                Lesson Locked
              </CardTitle>
              <p className="text-sm text-orange-600 dark:text-orange-400 mt-1">
                Complete prerequisite lessons first
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              This lesson has {prerequisites.length} prerequisite{prerequisites.length > 1 ? 's' : ''}.
              You have completed {completed.length} of {prerequisites.length}.
            </p>
            <ul className="space-y-2">
              {prerequisites.map((p, index) => {
                const isComplete = completed.some(c => c.id === p.id);
                const isIncomplete = incomplete.some(i => i.id === p.id);
                return (
                  <li
                    key={p.id}
                    className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 transition-colors"
                  >
                    <div className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium">
                      {isComplete ? (
                        <CheckCircle className="h-5 w-5 text-green-600" />
                      ) : (
                        <Lock className="h-5 w-5 text-orange-600" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{p.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {isComplete ? 'Completed' : 'Incomplete - must complete first'}
                      </p>
                    </div>
                    {!isComplete && (
                      <a
                        href={`/learning/${journey}/${courseSlug}/${p.slug}`}
                        className="text-sm text-primary hover:underline font-medium flex-shrink-0"
                      >
                        Go to lesson
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
            <div className="mt-4 p-3 bg-muted/50 rounded-lg">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <AlertCircle className="h-4 w-4" />
                <span>
                  Complete all prerequisite lessons above to unlock this lesson. Your progress is
                  tracked per user and enforced both in the UI and server-side.
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
    </>
  );
}