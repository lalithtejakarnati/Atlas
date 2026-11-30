/**
 * Phase 7: Assessment & Competency Tracking
 * Assessment Results Page
 */

'use client';

import { FileText } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';

import { AssessmentAttempt, AttemptScoreResult, RubricScoreOutput } from '@/lib/assessment/types';

interface ResultsPageProps {
  params: Promise<{ id: string; attemptId: string }>;
}

interface ResultsData {
  attempt: AssessmentAttempt & {
    assessment: any;
    answers: any[];
  };
  score_result: AttemptScoreResult;
  rubric_result?: RubricScoreOutput[];
  competency_evidence?: Array<{
    competencyId: string;
    competencyName: string;
    evidenceAwarded: boolean;
    scoreContribution: number;
  }>;
}

export default function ResultsPage({ params }: ResultsPageProps) {
  const router = useRouter();
  const [data, setData] = useState<ResultsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadResults();
  }, [params]);

  async function loadResults() {
    setLoading(true);
    setError(null);

    try {
      const { id, attemptId } = await params;
      const response = await fetch(`/api/assessments/${id}/attempts/${attemptId}`);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to load results');
      }

      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load results');
    } finally {
      setLoading(false);
    }
  }

  const getScoreColor = (score: number) => {
    if (score >= 90) return 'text-green-600 bg-green-100';
    if (score >= 70) return 'text-blue-600 bg-blue-100';
    if (score >= 50) return 'text-yellow-600 bg-yellow-100';
    return 'text-red-600 bg-red-100';
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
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
        <div className="text-center p-8">
          <svg className="mx-auto h-12 w-12 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <h3 className="mt-2 text-lg font-medium text-gray-900">Error</h3>
          <p className="mt-1 text-gray-500">{error}</p>
          <Link href="/assessments" className="mt-4 inline-block text-blue-600 hover:text-blue-800">
            Back to Assessments
          </Link>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { attempt, score_result, rubric_result, competency_evidence } = data;
  const { assessment } = attempt;
  const passed = score_result.passed;
  const scoreColor = getScoreColor(score_result.score_percentage);

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <Link
            href={`/assessments/${assessment.id}`}
            className="inline-flex items-center text-gray-500 hover:text-gray-700 mb-4"
          >
            <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to Assessment
          </Link>

          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">{assessment.title}</h1>
              <p className="mt-1 text-gray-600">Attempt completed on {formatDate(attempt.submitted_at || '')}</p>
            </div>
            <div className={`px-4 py-2 rounded-lg font-semibold ${scoreColor}`}>
              {passed ? 'PASSED' : 'NOT PASSED'}
            </div>
          </div>
        </div>

        {/* Score Summary */}
        <div className="grid gap-4 sm:grid-cols-4 mb-8">
          <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
            <div className={`text-4xl font-bold ${scoreColor.replace('bg-', 'text-')}`}>
              {score_result.score_percentage}%
            </div>
            <div className="text-sm text-gray-500 mt-1">Score</div>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
            <div className="text-4xl font-bold text-gray-900">
              {score_result.earned_points} / {score_result.total_points}
            </div>
            <div className="text-sm text-gray-500 mt-1">Points</div>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
            <div className="text-4xl font-bold text-gray-900">{assessment.passing_score}%</div>
            <div className="text-sm text-gray-500 mt-1">Passing Score</div>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
            <div className="text-4xl font-bold text-gray-900">
              {attempt.time_remaining_seconds ? Math.floor((assessment.time_limit_minutes || 0) * 60 - attempt.time_remaining_seconds) / 60 : 'N/A'} min
            </div>
            <div className="text-sm text-gray-500 mt-1">Time Used</div>
          </div>
        </div>

        {/* Score Breakdown */}
        <div className="bg-white rounded-lg border border-gray-200 p-6 mb-8">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Question Breakdown</h2>
          <div className="space-y-3">
            {score_result.question_results.map((qr) => (
              <div
                key={qr.question_id}
                className="flex items-center justify-between p-4 border border-gray-200 rounded-lg"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center ${
                      qr.result.is_correct ? 'bg-green-100' : 'bg-red-100'
                    }`}
                  >
                    {qr.result.is_correct ? (
                      <svg className="w-5 h-5 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                      </svg>
                    ) : (
                      <svg className="w-5 h-5 text-red-600" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                      </svg>
                    )}
                  </div>
                  <div>
                    <div className="font-medium text-gray-900">Question {qr.result.points_earned > 0 ? qr.question_id.slice(0, 8) : ''}</div>
                    <div className="text-sm text-gray-500">
                      {qr.result.points_earned} / {qr.result.max_points} points
                    </div>
                  </div>
                </div>
                {qr.result.feedback && (
                  <div className="text-sm text-gray-600 max-w-xs">{qr.result.feedback}</div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Rubric Results */}
        {rubric_result && rubric_result.length > 0 && (
          <div className="bg-white rounded-lg border border-gray-200 p-6 mb-8">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Rubric Evaluation</h2>
            <div className="space-y-4">
              {rubric_result.map((rr) => (
                <div key={rr.criterionId} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <div className="font-medium text-gray-900">{rr.criterionId}</div>
                      <div className="text-sm text-gray-500">Level: {rr.levelAchieved}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-gray-900">
                        {rr.weightedScore} / {rr.maxPossibleScore} pts
                      </div>
                      <div className="text-sm text-gray-500">({rr.weight}% weight)</div>
                    </div>
                  </div>
                  {rr.evidence && (
                    <div className="text-sm text-gray-600 bg-gray-50 p-3 rounded">
                      {rr.evidence}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Competency Evidence */}
        {competency_evidence && competency_evidence.length > 0 && (
          <div className="bg-white rounded-lg border border-gray-200 p-6 mb-8">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Competency Progress</h2>
            <div className="space-y-3">
              {competency_evidence.map((ce) => (
                <div
                  key={ce.competencyId}
                  className="flex items-center justify-between p-4 border border-gray-200 rounded-lg"
                >
                  <div>
                    <div className="font-medium text-gray-900">{ce.competencyName}</div>
                    <div className="text-sm text-gray-500">Contribution: {ce.scoreContribution}%</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div
                      className={`px-3 py-1 text-sm font-medium rounded-full ${
                        ce.evidenceAwarded
                          ? 'bg-green-100 text-green-800'
                          : 'bg-gray-100 text-gray-800'
                      }`}
                    >
                      {ce.evidenceAwarded ? 'Evidence Awarded' : 'Threshold Not Met'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center gap-4">
          <Link
            href={`/assessments/${assessment.id}/attempts`}
            className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            View All Attempts
          </Link>
          <Link
            href="/competencies"
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            View Competency Dashboard
          </Link>
          {rubric_result && rubric_result.length > 0 && (
            <Link
              href={`/assessments/${assessment.id}/attempts/${attempt.id}/evaluate`}
              className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 flex items-center gap-2"
            >
              <FileText className="h-4 w-4" />
              Evaluate Rubric
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}