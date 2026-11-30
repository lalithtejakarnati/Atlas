/**
 * Phase 7: Assessment & Competency Tracking
 * Assessment Attempt Page - Active Attempt Interface
 */

'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState, useEffect, useCallback, useRef } from 'react';

import { AttemptTimer } from '@/components/assessment/AttemptTimer';
import { QuestionRenderer } from '@/components/assessment/QuestionRenderer';
import {
  Assessment,
  AssessmentSection,
  AssessmentQuestion,
  AssessmentAttempt,
  TimingInfo,
} from '@/lib/assessment/types';

interface AttemptPageProps {
  params: Promise<{ id: string; attemptId: string }>;
}

interface AttemptData {
  attempt: AssessmentAttempt;
  assessment: Assessment;
  sections: (AssessmentSection & {
    questions: AssessmentQuestion[];
  })[];
  timing: TimingInfo;
}

export default function AttemptPage({ params }: AttemptPageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [data, setData] = useState<AttemptData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, Record<string, unknown>>>({});
  const [currentSectionIndex, setCurrentSectionIndex] = useState(0);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    loadAttempt();
  }, [params]);

  async function loadAttempt() {
    setLoading(true);
    setError(null);

    try {
      const { id, attemptId } = await params;
      const response = await fetch(`/api/assessments/${id}/attempts/${attemptId}`);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to load attempt');
      }

      setData(result);
      // Initialize answers from existing data if any
      if (result.attempt.answers) {
        const initialAnswers: Record<string, Record<string, unknown>> = {};
        result.attempt.answers.forEach((a: any) => {
          initialAnswers[a.question_id] = a.answer;
        });
        setAnswers(initialAnswers);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load attempt');
    } finally {
      setLoading(false);
    }
  }

  // Auto-save answer with debounce
  const handleAnswerChange = useCallback((questionId: string, answer: Record<string, unknown>) => {
    setAnswers((prev) => ({ ...prev, [questionId]: answer }));

    // Debounced save
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(async () => {
      await saveAnswer(questionId, answer);
    }, 1000);
  }, []);

  async function saveAnswer(questionId: string, answer: Record<string, unknown>) {
    if (!data) return;

    try {
      setSaving(true);
      const { id, attemptId } = await params;
      const response = await fetch(`/api/assessments/${id}/attempts/${attemptId}/answers`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question_id: questionId, answer }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to save answer');
      }
    } catch (err) {
      console.error('Save answer error:', err);
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit() {
    if (!data || submitting) return;
    setSubmitting(true);

    try {
      // Save current answer first
      const currentQuestion = getCurrentQuestion();
      if (currentQuestion) {
        await saveAnswer(currentQuestion.id, answers[currentQuestion.id] || {});
      }

      const { id, attemptId } = await params;
      const response = await fetch(`/api/assessments/${id}/attempts/${attemptId}/submit`, {
        method: 'POST',
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to submit attempt');
      }

      router.push(`/assessments/${id}/attempt/${attemptId}/results`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit attempt');
    } finally {
      setSubmitting(false);
    }
  }

  function getCurrentQuestion(): AssessmentQuestion | null {
    if (!data) return null;
    const section = data.sections[currentSectionIndex];
    if (!section) return null;
    return section.questions[currentQuestionIndex] || null;
  }

  function getQuestionProgress(): { answered: number; total: number } {
    if (!data) return { answered: 0, total: 0 };
    let total = 0;
    let answered = 0;
    data.sections.forEach((section) => {
      section.questions.forEach((q) => {
        total++;
        if (answers[q.id] && Object.keys(answers[q.id]).length > 0) {
          answered++;
        }
      });
    });
    return { answered, total };
  }

  function navigateToQuestion(sectionIndex: number, questionIndex: number) {
    setCurrentSectionIndex(sectionIndex);
    setCurrentQuestionIndex(questionIndex);
  }

  function handleTimerExpire() {
    // Auto-submit on timeout
    if (!submitting && !showSubmitConfirm) {
      handleSubmit();
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center p-8">
          <svg className="mx-auto h-12 w-12 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <h3 className="mt-2 text-lg font-medium text-gray-900">Error</h3>
          <p className="mt-1 text-gray-500">{error}</p>
          <button
            onClick={() => router.push(`/assessments/${data?.assessment.id}`)}
            className="mt-4 text-blue-600 hover:text-blue-800"
          >
            Back to Assessment
          </button>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { attempt, assessment, sections, timing } = data;
  const currentQuestion = getCurrentQuestion();
  const progress = getQuestionProgress();
  const isLastQuestion =
    currentSectionIndex === sections.length - 1 &&
    currentQuestionIndex === (sections[currentSectionIndex]?.questions.length || 0) - 1;

  // Get all questions flat for navigation
  const allQuestions = sections.flatMap((s) => s.questions);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header with Timer */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-gray-900">{assessment.title}</h1>
              <p className="text-sm text-gray-500">
                {progress.answered} / {progress.total} questions answered
              </p>
            </div>

            <AttemptTimer
              initialTimeRemaining={timing.time_remaining_seconds ?? 0}
              timeLimit={timing.time_limit_seconds ?? undefined}
              assessmentId={assessment.id}
              attemptId={attempt.id}
              onTimeExpire={handleTimerExpire}
            />
          </div>
        </div>

        {/* Section Navigation */}
        {sections.length > 1 && (
          <div className="border-t border-gray-200 px-4 sm:px-6 lg:px-8 py-3">
            <div className="flex items-center gap-2 overflow-x-auto">
              {sections.map((section, index) => (
                <button
                  key={section.id}
                  onClick={() => navigateToQuestion(index, 0)}
                  className={`px-4 py-2 text-sm font-medium rounded-lg whitespace-nowrap transition-colors ${
                    index === currentSectionIndex
                      ? 'bg-blue-100 text-blue-700'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {section.title}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid lg:grid-cols-12 gap-8">
          {/* Question Area */}
          <div className="lg:col-span-8">
            {currentQuestion ? (
              <div className="bg-white rounded-lg border border-gray-200 p-6">
                <div className="flex items-start justify-between mb-6">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <span className="px-2 py-1 text-xs font-medium bg-gray-100 text-gray-700 rounded">
                        {currentQuestion.type.replace('_', ' ').toUpperCase()}
                      </span>
                      <span className="text-sm text-gray-500">
                        {currentQuestion.points} point{currentQuestion.points !== 1 ? 's' : ''}
                      </span>
                      {currentQuestion.required && (
                        <span className="px-2 py-1 text-xs font-medium bg-red-100 text-red-700 rounded">Required</span>
                      )}
                    </div>
                    <h2 className="text-lg font-semibold text-gray-900">{currentQuestion.prompt}</h2>
                  </div>
                </div>

                <QuestionRenderer
                  question={currentQuestion}
                  value={answers[currentQuestion.id] || {}}
                  onChange={(answer) => handleAnswerChange(currentQuestion.id, answer)}
                  disabled={attempt.status !== 'in_progress'}
                />
              </div>
            ) : (
              <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
                <p className="text-gray-500">No questions in this section</p>
              </div>
            )}

            {/* Question Navigation */}
            <div className="mt-6 flex items-center justify-between">
              <button
                onClick={() => {
                  if (currentQuestionIndex > 0) {
                    setCurrentQuestionIndex(currentQuestionIndex - 1);
                  } else if (currentSectionIndex > 0) {
                    const prevSection = sections[currentSectionIndex - 1];
                    setCurrentSectionIndex(currentSectionIndex - 1);
                    setCurrentQuestionIndex(prevSection.questions.length - 1);
                  }
                }}
                disabled={currentSectionIndex === 0 && currentQuestionIndex === 0}
                className="px-4 py-2 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
              >
                Previous
              </button>

              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-500">
                  Question {progress.answered + 1} of {progress.total}
                </span>
              </div>

              <button
                onClick={() => {
                  if (currentQuestionIndex < (sections[currentSectionIndex]?.questions.length || 0) - 1) {
                    setCurrentQuestionIndex(currentQuestionIndex + 1);
                  } else if (currentSectionIndex < sections.length - 1) {
                    setCurrentSectionIndex(currentSectionIndex + 1);
                    setCurrentQuestionIndex(0);
                  }
                }}
                disabled={isLastQuestion}
                className="px-4 py-2 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
              >
                {isLastQuestion ? 'Review' : 'Next'}
              </button>
            </div>
          </div>

          {/* Sidebar - Question Navigator */}
          <div className="lg:col-span-4">
            <div className="bg-white rounded-lg border border-gray-200 p-4 sticky top-24">
              <h3 className="font-semibold text-gray-900 mb-4">Question Navigator</h3>

              <div className="space-y-2 mb-6">
                {sections.map((section, sectionIndex) => (
                  <div key={section.id}>
                    <h4 className="text-sm font-medium text-gray-500 mb-2">{section.title}</h4>
                    <div className="grid grid-cols-5 gap-2">
                      {section.questions.map((question, questionIndex) => {
                        const isAnswered = answers[question.id] && Object.keys(answers[question.id]).length > 0;
                        const isCurrent =
                          sectionIndex === currentSectionIndex && questionIndex === currentQuestionIndex;

                        return (
                          <button
                            key={question.id}
                            onClick={() => navigateToQuestion(sectionIndex, questionIndex)}
                            className={`w-10 h-10 rounded-lg text-sm font-medium transition-all ${
                              isCurrent
                                ? 'bg-blue-600 text-white ring-2 ring-blue-600 ring-offset-2'
                                : isAnswered
                                ? 'bg-green-100 text-green-800 hover:bg-green-200'
                                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}
                            aria-current={isCurrent ? 'true' : 'false'}
                            aria-label={isAnswered ? `Question ${questionIndex + 1} answered` : `Question ${questionIndex + 1}`}
                          >
                            {questionIndex + 1}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {/* Progress Summary */}
              <div className="border-t border-gray-200 pt-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-gray-500">Progress</span>
                  <span className="text-sm font-medium text-gray-900">
                    {progress.answered} / {progress.total}
                  </span>
                </div>
                <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 transition-all duration-300"
                    style={{ width: `${progress.total > 0 ? (progress.answered / progress.total) * 100 : 0}%` }}
                  />
                </div>
              </div>

              {/* Unanswered Required Questions Warning */}
              {currentQuestion?.required && answers[currentQuestion.id] && Object.keys(answers[currentQuestion.id]).length === 0 && (
                <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                  <p className="text-sm text-yellow-800">
                    This question is required. Please provide an answer before submitting.
                  </p>
                </div>
              )}

              {/* Submit Button */}
              <button
                onClick={() => setShowSubmitConfirm(true)}
                disabled={attempt.status !== 'in_progress' || submitting}
                className="mt-4 w-full py-3 px-4 bg-green-600 text-white font-semibold rounded-lg hover:bg-green-700 focus:ring-2 focus:ring-green-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <>
                    <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Submitting...
                  </>
                ) : (
                  'Submit Assessment'
                )}
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Submit Confirmation Modal */}
      {showSubmitConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Submit Assessment?</h3>
            <p className="text-gray-600 mb-6">
              You have answered {progress.answered} out of {progress.total} questions.
              {progress.answered < progress.total && ' Some questions are unanswered.'}
              Once submitted, you cannot change your answers.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowSubmitConfirm(false)}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Yes, Submit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}