// Client component wrapper for interactive exercises
// This file will be called by:
// - apps/web/src/app/learning/[journey]/[course]/[lesson]/page.tsx (renderContentBlock function, line ~98-115, for interactive-exercise type)
// No existing file serves this purpose - new Phase 4 wrapper component
// Data schemas: reads challenge_id from block.metadata, user from parent component
// User instruction: "Integrate exercises naturally into the existing lesson experience."

"use client";

import { Lock } from 'lucide-react';
import { useEffect, useState } from 'react';

import { CodingExercise } from '@/components/coding-exercise';

interface InteractiveExerciseWrapperProps {
  block: {
    id: string;
    metadata?: {
      challenge_id?: string;
    };
  };
  lessonId: string;
  userId?: string;
  isLocked?: boolean;
}

export function InteractiveExerciseWrapper({ block, lessonId, userId, isLocked = false }: InteractiveExerciseWrapperProps) {
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [isClient, setIsClient] = useState(false);

  console.log('[InteractiveExerciseWrapper] RENDER - block:', block);
  console.log('[InteractiveExerciseWrapper] RENDER - block.metadata:', block.metadata);
  console.log('[InteractiveExerciseWrapper] RENDER - lessonId:', lessonId, 'userId:', userId, 'isLocked:', isLocked);

  useEffect(() => {
    setIsClient(true);
    // Extract challenge_id from block metadata
    console.log('[InteractiveExerciseWrapper] useEffect - block:', block);
    console.log('[InteractiveExerciseWrapper] useEffect - block.metadata:', block.metadata);
    if (block.metadata?.challenge_id) {
      console.log('[InteractiveExerciseWrapper] useEffect - Setting challengeId:', block.metadata.challenge_id);
      setChallengeId(block.metadata.challenge_id);
    }
  }, [block]);

  if (isLocked) {
    return (
      <div className="space-y-3 border border-orange-500/20 rounded-lg p-4 bg-orange-500/5">
        <div className="flex items-center gap-2 text-sm text-orange-600 dark:text-orange-400">
          <Lock className="h-4 w-4" />
          <span className="font-medium">Interactive Exercise Locked</span>
        </div>
        <div className="text-sm text-muted-foreground">
          Complete this lesson&apos;s prerequisites to unlock and attempt this exercise.
        </div>
      </div>
    );
  }

  if (!isClient || !challengeId || !userId) {
    console.log('[InteractiveExerciseWrapper] Rendering fallback - isClient:', isClient, 'challengeId:', challengeId, 'userId:', userId);
    return (
      <div className="space-y-3 border border-primary/20 rounded-lg p-4 bg-primary/5">
        <div className="flex items-center gap-2 text-sm">
          <span className="font-medium text-primary">Interactive Exercise</span>
        </div>
        <div className="text-sm text-muted-foreground">
          {challengeId ? 'Loading exercise...' : 'Exercise not configured'}
        </div>
      </div>
    );
  }

  console.log('[InteractiveExerciseWrapper] Rendering CodingExercise with challengeId:', challengeId);
  return (
    <CodingExercise
      challengeId={challengeId}
      lessonId={lessonId}
      userId={userId}
    />
  );
}