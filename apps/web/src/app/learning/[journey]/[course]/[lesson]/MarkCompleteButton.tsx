"use client";

import { CheckCircle, Lock } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/button';

interface MarkCompleteButtonProps {
  lessonId: string;
  isCompleted: boolean;
  userId: string;
  isLocked?: boolean;
}

export function MarkCompleteButton({ lessonId, isCompleted, userId, isLocked = false }: MarkCompleteButtonProps) {
  const [isLoading, setIsLoading] = useState(false);

  const handleClick = async () => {
    if (isLocked || isLoading) return;

    setIsLoading(true);
    const targetCompleted = !isCompleted;
    try {
      const response = await fetch('/api/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lesson_id: lessonId, completed: targetCompleted }),
      });

      if (response.ok) {
        window.location.reload();
      } else {
        const errorData = await response.json().catch(() => ({}));
        console.error('Failed to update completion status:', errorData);
      }
    } catch (error) {
      console.error('Failed to update completion status:', error);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLocked) {
    return (
      <Button variant="outline" disabled title="Complete prerequisite lessons to unlock">
        <Lock className="h-4 w-4 mr-2" />
        Locked
      </Button>
    );
  }

  if (isCompleted) {
    return (
      <Button
        variant="default"
        onClick={handleClick}
        disabled={isLoading}
        title="Completed (Click to unmark)"
      >
        <CheckCircle className="h-4 w-4 mr-2" />
        {isLoading ? 'Updating...' : 'Completed'}
      </Button>
    );
  }

  return (
    <Button variant="outline" onClick={handleClick} disabled={isLoading}>
      {isLoading ? 'Marking...' : 'Mark Complete'}
    </Button>
  );
}