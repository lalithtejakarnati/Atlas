/**
 * Phase 7: Assessment & Competency Tracking
 * Instructor Rubric Evaluation Page
 */

'use client';

import { Save, ArrowLeft, AlertCircle, CheckCircle, XCircle } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';

interface RubricLevel {
  level: string;
  label: string;
  min_score: number;
  max_score: number;
  description: string;
}

interface RubricCriterion {
  id: string;
  name: string;
  description: string | null;
  weight: number;
  levels: RubricLevel[];
  score?: {
    level_achieved: string | null;
    score: number | null;
    evidence: string | null;
    grader_id: string | null;
    created_at: string;
    updated_at: string;
  } | null;
}

interface Rubric {
  id: string;
  title: string;
  description: string | null;
  total_points: number;
  passing_score: number;
  criteria: RubricCriterion[];
}

interface Attempt {
  id: string;
  user_id: string;
  started_at: string;
  submitted_at: string | null;
  score: number | null;
  status: string;
  rubric_score?: number | null;
  rubric_passed?: boolean | null;
  rubric_evaluated_at?: string | null;
  rubric_evaluated_by?: string | null;
}

interface Assessment {
  id: string;
  title: string;
  passing_score: number;
}

interface EvaluationData {
  attempt: Attempt;
  assessment: Assessment;
  rubric: Rubric;
}

interface EvaluationForm {
  [criterionId: string]: {
    level_achieved: string;
    score: number;
    evidence: string;
  };
}

export default function InstructorEvaluatePage({
  params,
}: {
  params: Promise<{ id: string; attemptId: string }>;
}) {
  const router = useRouter();
  const [data, setData] = useState<EvaluationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [formData, setFormData] = useState<EvaluationForm>({});

  useEffect(() => {
    loadEvaluation();
  }, [params]);

  async function loadEvaluation() {
    setLoading(true);
    setError(null);

    try {
      const { id, attemptId } = await params;
      const response = await fetch(`/api/assessments/${id}/attempts/${attemptId}/rubric`);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to load rubric');
      }

      setData(result);

      // Initialize form data with existing scores
      const initialFormData: EvaluationForm = {};
      result.rubric.criteria.forEach((criterion: RubricCriterion) => {
        initialFormData[criterion.id] = {
          level_achieved: criterion.score?.level_achieved || criterion.levels[0]?.label || '',
          score: (criterion.score?.score ?? criterion.levels.find(l => l.label === (criterion.score?.level_achieved || criterion.levels[0]?.label))?.max_score) || 0,
          evidence: criterion.score?.evidence || '',
        };
      });
      setFormData(initialFormData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load evaluation');
    } finally {
      setLoading(false);
    }
  }

  function handleLevelChange(criterionId: string, levelLabel: string) {
    const criterion = data?.rubric.criteria.find(c => c.id === criterionId);
    const level = criterion?.levels.find(l => l.label === levelLabel);
    const maxScore = level?.max_score || 0;

    setFormData(prev => ({
      ...prev,
      [criterionId]: {
        ...prev[criterionId],
        level_achieved: levelLabel,
        score: maxScore,
      },
    }));
  }

  function handleEvidenceChange(criterionId: string, evidence: string) {
    setFormData(prev => ({
      ...prev,
      [criterionId]: {
        ...prev[criterionId],
        evidence,
      },
    }));
  }

  function getScoreForLevel(criterion: RubricCriterion, levelLabel: string): number {
    const level = criterion.levels.find(l => l.label === levelLabel);
    return level?.max_score || 0;
  }

  async function handleSubmit() {
    if (!data) return;

    // Validate all criteria have evidence
    const missingEvidence = data.rubric.criteria.filter(c => !formData[c.id]?.evidence?.trim());
    if (missingEvidence.length > 0) {
      setError('Please provide evidence for all criteria');
      return;
    }

    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const { id, attemptId } = await params;
      const evaluations = data.rubric.criteria.map(criterion => ({
        criterion_id: criterion.id,
        level_achieved: formData[criterion.id]?.level_achieved || '',
        score: formData[criterion.id]?.score || 0,
        evidence: formData[criterion.id]?.evidence || '',
      }));

      const response = await fetch(`/api/assessments/${id}/attempts/${attemptId}/rubric`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ evaluations }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to save evaluation');
      }

      setSuccess('Rubric evaluation saved successfully');
      // Reload to show updated data
      setTimeout(() => loadEvaluation(), 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save evaluation');
    } finally {
      setSaving(false);
    }
  }

  function handleCancel() {
    router.back();
  }

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleString();
  };

  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      submitted: 'bg-green-100 text-green-800',
      timed_out: 'bg-red-100 text-red-800',
      in_progress: 'bg-yellow-100 text-yellow-800',
      abandoned: 'bg-gray-100 text-gray-800',
    };
    return styles[status] || 'bg-gray-100 text-gray-800';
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
          <AlertCircle className="mx-auto h-12 w-12 text-red-400" />
          <h3 className="mt-2 text-lg font-medium text-gray-900">Error</h3>
          <p className="mt-1 text-gray-500">{error}</p>
          <Link
            href="/admin/assessments"
            className="mt-4 inline-block text-blue-600 hover:text-blue-800"
          >
            Back to Assessments
          </Link>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { attempt, assessment, rubric } = data;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <Link
              href={`/assessments/${assessment.id}/attempt/${attempt.id}/results`}
              className="inline-flex items-center text-gray-500 hover:text-gray-700"
            >
              <ArrowLeft className="w-5 h-5 mr-1" />
              Back to Results
            </Link>
            <div className="flex items-center gap-2">
              <span className={`px-3 py-1 text-sm font-medium rounded-full ${getStatusBadge(attempt.status)}`}>
                {attempt.status.charAt(0).toUpperCase() + attempt.status.slice(1)}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">{assessment.title}</h1>
              <p className="mt-1 text-gray-600">Instructor Rubric Evaluation</p>
            </div>
            <div className="text-right">
              <p className="text-sm text-gray-500">Attempt started</p>
              <p className="font-medium">{formatDate(attempt.started_at)}</p>
            </div>
          </div>
        </div>

        {/* Rubric Info */}
        <div className="bg-white rounded-lg border border-gray-200 p-6 mb-8">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h2 className="text-xl font-semibold text-gray-900">{rubric.title}</h2>
              {rubric.description && <p className="mt-1 text-gray-600">{rubric.description}</p>}
            </div>
            <div className="text-right">
              <p className="text-sm text-gray-500">Passing Score</p>
              <p className="text-2xl font-bold text-gray-900">{rubric.passing_score}%</p>
            </div>
          </div>

          {/* Current rubric score if evaluated */}
          {attempt.rubric_score !== null && attempt.rubric_score !== undefined && (
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500">Current Rubric Score</p>
                  <p className="text-3xl font-bold text-gray-900">{attempt.rubric_score}%</p>
                </div>
                <div className={`px-4 py-2 rounded-lg font-semibold ${attempt.rubric_passed ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                  {attempt.rubric_passed ? 'PASSED' : 'NOT PASSED'}
                </div>
              </div>
              {attempt.rubric_evaluated_at && (
                <p className="mt-2 text-sm text-gray-500">
                  Evaluated on {formatDate(attempt.rubric_evaluated_at)}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Messages */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-800">
            {error}
          </div>
        )}
        {success && (
          <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg text-green-800">
            {success}
          </div>
        )}

        {/* Evaluation Form */}
        <form onSubmit={(e) => { e.preventDefault(); handleSubmit(); }}>
          <div className="space-y-6">
            {rubric.criteria.map((criterion) => {
              const currentForm = formData[criterion.id];
              const selectedLevel = criterion.levels.find(l => l.label === currentForm?.level_achieved);
              const currentScore = currentForm?.score ?? (selectedLevel?.max_score ?? 0);
              const weightedScore = Math.round((currentScore * criterion.weight) / 100 * 100) / 100;

              return (
                <div key={criterion.id} className="bg-white rounded-lg border border-gray-200 p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-lg font-semibold text-gray-900">{criterion.name}</h3>
                        <span className="px-2 py-1 text-sm font-medium bg-gray-100 text-gray-700 rounded">
                          {criterion.weight}% weight
                        </span>
                      </div>
                      {criterion.description && (
                        <p className="text-gray-600">{criterion.description}</p>
                      )}
                    </div>
                    <div className="text-right ml-4">
                      <p className="text-sm text-gray-500">Weighted Score</p>
                      <p className="text-2xl font-bold text-gray-900">
                        {weightedScore} / {Math.round((Math.max(...criterion.levels.map(l => l.max_score)) * criterion.weight) / 100 * 100) / 100}
                      </p>
                    </div>
                  </div>

                  {/* Level Selection */}
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-3">
                      Select Level
                    </label>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      {criterion.levels.map((level) => {
                        const isSelected = currentForm?.level_achieved === level.label;
                        return (
                          <button
                            key={level.level}
                            type="button"
                            onClick={() => handleLevelChange(criterion.id, level.label)}
                            className={`p-4 rounded-lg border-2 transition-all text-left ${
                              isSelected
                                ? 'border-blue-500 bg-blue-50'
                                : 'border-gray-200 hover:border-gray-300'
                            }`}
                          >
                            <div className="font-medium text-gray-900">{level.label}</div>
                            <div className="text-sm text-gray-500 mt-1">
                              {level.min_score} - {level.max_score} pts
                            </div>
                            <div className="text-xs text-gray-400 mt-2 line-clamp-2">{level.description}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Evidence Input */}
                  <div>
                    <label htmlFor={`evidence-${criterion.id}`} className="block text-sm font-medium text-gray-700 mb-2">
                      Evidence / Justification <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      id={`evidence-${criterion.id}`}
                      value={currentForm?.evidence || ''}
                      onChange={(e) => handleEvidenceChange(criterion.id, e.target.value)}
                      rows={3}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                      placeholder="Provide specific evidence from the submission that supports this level..."
                      required
                    />
                    <p className="mt-1 text-xs text-gray-500">
                      Explain why this level was selected. Reference specific parts of the student&apos;s work.
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Submit Buttons */}
          <div className="mt-8 flex items-center justify-end gap-4">
            <Link
              href={`/assessments/${assessment.id}/attempt/${attempt.id}/results`}
              className="px-6 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 font-medium"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {saving ? (
                <>
                  <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-5 w-5" />
                  Save Evaluation
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}