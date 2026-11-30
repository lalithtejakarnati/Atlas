/**
 * Phase 7: Assessment & Competency Tracking
 * Assessment Detail Page - Instructions and Start
 */

'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';

import { Assessment, AssessmentSection, AssessmentQuestion } from '@/lib/assessment/types';

interface AssessmentDetailPageProps {
  params: Promise<{ id: string }>;
}

interface AssessmentDetailData {
  assessment: Assessment & {
    sections: (AssessmentSection & {
      questions: AssessmentQuestion[];
    })[];
    rubric?: any;
    competency_evidence?: any[];
    user_attempts: any[];
    attempts_used: number;
    can_attempt: boolean;
  };
  user_attempts: any[];
  attempts_used: number;
  can_attempt: boolean;
}

export default function AssessmentDetailPage({ params }: AssessmentDetailPageProps) {
  const router = useRouter();
  const [data, setData] = useState<AssessmentDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    loadAssessment();
  }, [params]);

  async function loadAssessment() {
    setLoading(true);
    setError(null);

    try {
      const { id } = await params;
      const response = await fetch(`/api/assessments/${id}`);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to load assessment');
      }

      // API returns { assessment: { ... } }, we need to flatten user_attempts, attempts_used, can_attempt
      setData({
        assessment: result.assessment,
        user_attempts: result.assessment.user_attempts || [],
        attempts_used: result.assessment.attempts_used || 0,
        can_attempt: result.assessment.can_attempt !== undefined ? result.assessment.can_attempt : true,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load assessment');
    } finally {
      setLoading(false);
    }
  }

  async function handleStartAttempt() {
    if (!data || starting) return;
    setStarting(true);

    try {
      const { id } = await params;
      const response = await fetch(`/api/assessments/${id}/attempts`, {
        method: 'POST',
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to start attempt');
      }

      router.push(`/assessments/${id}/attempt/${result.attempt.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start attempt');
    } finally {
      setStarting(false);
    }
  }

  const formatTime = (minutes: number | null) => {
    if (!minutes) return 'No time limit';
    if (minutes < 60) return `${minutes} minute${minutes !== 1 ? 's' : ''}`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours} hour${hours !== 1 ? 's' : ''}${mins > 0 ? ` ${mins} minute${mins !== 1 ? 's' : ''}` : ''}`;
  };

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
        <div className="text-center">
          <svg className="mx-auto h-12 w-12 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <h3 className="mt-2 text-lg font-medium text-gray-900">Error</h3>
          <p className="mt-1 text-gray-500">{error}</p>
          <Link
            href="/assessments"
            className="mt-4 inline-block text-blue-600 hover:text-blue-800"
          >
            Back to Assessments
          </Link>
        </div>
      </div>
    );
  }

  if (!data) {
    return null;
  }

  const { assessment } = data;
  const totalQuestions = assessment.sections.reduce((sum, s) => sum + s.questions.length, 0);
  const totalPoints = assessment.sections.reduce(
    (sum, s) => sum + s.questions.reduce((qs, q) => qs + q.points, 0),
    0
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <Link
            href="/assessments"
            className="inline-flex items-center text-gray-500 hover:text-gray-700 mb-4"
          >
            <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to Assessments
          </Link>

          <div className="flex items-center gap-3 mb-4">
            <span className="px-3 py-1 text-sm font-medium bg-blue-100 text-blue-800 rounded-full">
              {assessment.assessment_type.charAt(0).toUpperCase() + assessment.assessment_type.slice(1)}
            </span>
            <span className="px-3 py-1 text-sm font-medium bg-green-100 text-green-800 rounded-full">
              {assessment.status.charAt(0).toUpperCase() + assessment.status.slice(1)}
            </span>
          </div>

          <h1 className="text-3xl font-bold text-gray-900">{assessment.title}</h1>
          {assessment.description && (
            <p className="mt-2 text-gray-600">{assessment.description}</p>
          )}
        </div>

        {/* Info Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-8">
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="text-sm text-gray-500">Questions</div>
            <div className="text-2xl font-bold text-gray-900">{totalQuestions}</div>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="text-sm text-gray-500">Total Points</div>
            <div className="text-2xl font-bold text-gray-900">{totalPoints}</div>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="text-sm text-gray-500">Time Limit</div>
            <div className="text-2xl font-bold text-gray-900">{formatTime(assessment.time_limit_minutes)}</div>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="text-sm text-gray-500">Passing Score</div>
            <div className="text-2xl font-bold text-gray-900">{assessment.passing_score}%</div>
          </div>
        </div>

        {/* Rules */}
        <div className="bg-white rounded-lg border border-gray-200 p-6 mb-8">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Assessment Rules</h2>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-sm font-medium text-gray-500">Max Attempts</dt>
              <dd className="text-gray-900">{assessment.max_attempts}</dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Questions Shuffled</dt>
              <dd className="text-gray-900">{assessment.shuffle_questions ? 'Yes' : 'No'}</dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Options Shuffled</dt>
              <dd className="text-gray-900">{assessment.shuffle_options ? 'Yes' : 'No'}</dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Show Results Immediately</dt>
              <dd className="text-gray-900">{assessment.show_results_immediately ? 'Yes' : 'No'}</dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Allow Review After Submit</dt>
              <dd className="text-gray-900">{assessment.allow_review ? 'Yes' : 'No'}</dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Attempts Used</dt>
              <dd className="text-gray-900">{data.attempts_used} / {assessment.max_attempts}</dd>
            </div>
          </dl>
        </div>

        {/* Competency Evidence */}
        {assessment.competency_evidence && assessment.competency_evidence.length > 0 && (
          <div className="bg-white rounded-lg border border-gray-200 p-6 mb-8">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Competencies Assessed</h2>
            <div className="space-y-2">
              {assessment.competency_evidence.map((ce: any) => (
                <div key={ce.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div>
                    <div className="font-medium text-gray-900">{ce.competencies?.name}</div>
                    <div className="text-sm text-gray-500">
                      {ce.competencies?.code} • {ce.competencies?.level}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-medium text-gray-900">
                      Threshold: {ce.min_score_threshold}%
                    </div>
                    <div className="text-xs text-gray-500">Weight: {ce.weight}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Previous Attempts */}
        {data.user_attempts && data.user_attempts.length > 0 && (
          <div className="bg-white rounded-lg border border-gray-200 p-6 mb-8">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Your Previous Attempts</h2>
            <div className="space-y-3">
              {data.user_attempts.map((attempt: any) => (
                <Link
                  key={attempt.id}
                  href={`/assessments/${assessment.id}/attempt/${attempt.id}/results`}
                  className="block p-4 border border-gray-200 rounded-lg hover:bg-gray-50"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                        attempt.status === 'submitted' ? 'bg-green-100 text-green-800' :
                        attempt.status === 'timed_out' ? 'bg-red-100 text-red-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {attempt.status.charAt(0).toUpperCase() + attempt.status.slice(1)}
                      </span>
                      <span className="text-sm text-gray-500">
                        {new Date(attempt.started_at).toLocaleString()}
                      </span>
                    </div>
                    {attempt.score !== null && (
                      <span className="text-lg font-bold text-blue-600">
                        {attempt.score}%
                      </span>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Start Button */}
        {data.can_attempt && (
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <button
              onClick={handleStartAttempt}
              disabled={starting}
              className="w-full py-4 px-6 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {starting ? (
                <>
                  <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  Starting...
                </>
              ) : (
                'Start Assessment'
              )}
            </button>
            <p className="mt-3 text-center text-sm text-gray-500">
              Once started, the timer cannot be paused. Make sure you have {formatTime(assessment.time_limit_minutes)} available.
            </p>
          </div>
        )}

        {!data.can_attempt && data.attempts_used > 0 && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6">
            <div className="flex items-center gap-3">
              <svg className="w-6 h-6 text-yellow-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <div>
                <h3 className="text-lg font-medium text-yellow-800">Maximum attempts reached</h3>
                <p className="text-yellow-700">You have used all {assessment.max_attempts} attempts for this assessment.</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}