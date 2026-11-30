'use client';

import { useEffect, useRef } from 'react';

import { analytics } from '@/lib/analytics';

interface LessonContentClientProps {
  lessonId: string;
  lessonSlug: string;
  journeySlug: string;
  courseSlug: string;
  isCompleted: boolean;
  onMarkComplete: (lessonId: string) => Promise<void>;
  children: React.ReactNode;
}

export function LessonContentClient({
  lessonId,
  lessonSlug,
  journeySlug,
  courseSlug,
  isCompleted,
  onMarkComplete,
  children
}: LessonContentClientProps) {
  const lessonStartedRef = useRef(false);
  const completionHandledRef = useRef(false);

  // Track lesson_started on mount (only once per session)
  useEffect(() => {
    if (!lessonStartedRef.current) {
      analytics.trackLessonStarted(lessonId, lessonSlug, journeySlug, courseSlug);
      lessonStartedRef.current = true;
    }
  }, [lessonId, lessonSlug, journeySlug, courseSlug]);

  // Track lesson_completed when isCompleted becomes true
  useEffect(() => {
    if (isCompleted && !completionHandledRef.current) {
      analytics.trackLessonCompleted(lessonId, 0, true); // duration not tracked server-side yet
      completionHandledRef.current = true;
    }
  }, [isCompleted, lessonId]);

  // Handle mark complete with analytics
  const handleMarkComplete = async () => {
    await onMarkComplete(lessonId);
    // The useEffect above will track the completion
  };

  return (
    <>
      {children}
      {/* We don't render anything here - the children contain the actual content */}
    </>
  );
}