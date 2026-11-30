'use client';

import { useFeedbackTriggers } from '@/components/feedback/FeedbackWidget';
import { FeedbackWidget } from '@/components/feedback/FeedbackWidget';

interface FeedbackWidgetWrapperProps {
  contextType: 'lesson' | 'exercise' | 'general' | 'onboarding' | 'week1' | 'final';
  contextId: string;
}

export function FeedbackWidgetWrapper({ contextType, contextId }: FeedbackWidgetWrapperProps) {
  const { markLessonComplete } = useFeedbackTriggers();

  return (
    <FeedbackWidget
      contextType={contextType}
      contextId={contextId}
      trigger="manual"
      onSubmit={() => {
        markLessonComplete(contextId);
      }}
    />
  );
}