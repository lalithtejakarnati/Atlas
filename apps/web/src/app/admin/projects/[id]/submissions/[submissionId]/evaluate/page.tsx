/**
 * Phase 8: Projects & Portfolio
 * Instructor Project Submission Evaluation Page
 * Rubric-based evaluation for project submissions
 */

'use client';

import { AlertCircle, ArrowLeft, CheckCircle, Code, FileText, Globe, Github, Save, XCircle } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';

import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/card';
import { Navigation } from '@/components/navigation';
import { Textarea } from '@/components/textarea';
import { toast } from '@/hooks/use-toast';

interface RubricLevel {
  level: string;
  label: string;
  min_score: number;
  max_score: number;
  description: string;
}

interface RubricCriterion {
  id: string;
  title: string;
  description: string | null;
  weight: number;
  max_score: number;
  is_required: boolean;
  position: number;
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
  max_score: number;
  passing_score: number;
  criteria: RubricCriterion[];
}

interface Submission {
  id: string;
  user_id: string;
  learner_project_id: string;
  project_id: string;
  status: string;
  submission_data: {
    files: Array<{ path: string; language: string; sizeBytes: number; hash: string }>;
    totalSizeBytes: number;
    fileCount: number;
    languages: string[];
    manifestVersion: number;
  };
  github_url: string | null;
  live_url: string | null;
  notes: string | null;
  submitted_at: string;
  reviewed_at: string | null;
  reviewer_id: string | null;
  review_notes: string | null;
  score: number | null;
  rubric_scores: Array<{
    criterion_id: string;
    level_achieved: string;
    score: number;
    evidence: string;
  }>;
  created_at: string;
  updated_at: string;
  project_title: string;
  project_slug: string;
  reviewer_name: string | null;
  learner_email: string;
  learner_name: string | null;
}

interface EvaluationData {
  submission: Submission;
  project: { id: string; title: string; slug: string };
  rubric: Rubric;
}

interface EvaluationForm {
  [criterionId: string]: {
    level_achieved: string;
    score: number;
    evidence: string;
  };
}

interface EvaluationPageProps {
  params: Promise<{ id: string; submissionId: string }>;
}

export default function InstructorEvaluateProjectPage({ params }: EvaluationPageProps) {
  const router = useRouter();
  const [data, setData] = useState<EvaluationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [formData, setFormData] = useState<EvaluationForm>({});
  const [activeTab, setActiveTab] = useState<'evaluation' | 'submission' | 'validation'>('evaluation');

  useEffect(() => {
    loadEvaluation();
  }, [params]);

  async function loadEvaluation() {
    setLoading(true);
    setError(null);

    try {
      const { id, submissionId } = await params;
      const response = await fetch(`/api/projects/${id}/submissions/${submissionId}/evaluate`);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to load evaluation data');
      }

      setData(result);

      // Initialize form data with existing scores
      const initialFormData: EvaluationForm = {};
      result.rubric.criteria.forEach((criterion: RubricCriterion) => {
        const existingScore = result.submission.rubric_scores?.find((s: any) => s.criterion_id === criterion.id);
        const level = criterion.levels.find(l => l.label === existingScore?.level_achieved);
        initialFormData[criterion.id] = {
          level_achieved: existingScore?.level_achieved || level?.label || criterion.levels[0]?.label || '',
          score: existingScore?.score ?? level?.max_score ?? 0,
          evidence: existingScore?.evidence || '',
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

    // Validate all required criteria have evidence
    const missingEvidence = data.rubric.criteria
      .filter(c => c.is_required)
      .filter(c => !formData[c.id]?.evidence?.trim());

    if (missingEvidence.length > 0) {
      setError('Please provide evidence for all required criteria');
      return;
    }

    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const { id, submissionId } = await params;
      const evaluations = data.rubric.criteria.map(criterion => ({
        criterion_id: criterion.id,
        level_achieved: formData[criterion.id]?.level_achieved || '',
        score: formData[criterion.id]?.score || 0,
        evidence: formData[criterion.id]?.evidence || '',
      }));

      const response = await fetch(`/api/projects/${id}/submissions/${submissionId}/evaluate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ evaluations }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to save evaluation');
      }

      setSuccess('Project evaluation saved successfully');
      // Reload to show updated data
      setTimeout(() => loadEvaluation(), 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save evaluation');
    } finally {
      setSaving(false);
    }
  }

  async function handleApprove() {
    if (!data) return;

    if (!confirm('Approve this submission? This will mark the project as approved.')) return;

    setSaving(true);
    setError(null);

    try {
      const { id, submissionId } = await params;
      const evaluations = data.rubric.criteria.map(criterion => ({
        criterion_id: criterion.id,
        level_achieved: formData[criterion.id]?.level_achieved || '',
        score: formData[criterion.id]?.score || 0,
        evidence: formData[criterion.id]?.evidence || '',
      }));

      const response = await fetch(`/api/project-submissions?id=${submissionId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'approve',
          score: calculateTotalScore(),
          rubricScores: evaluations,
          reviewNotes: 'Approved via rubric evaluation',
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to approve submission');
      }

      toast({ title: 'Success', description: 'Submission approved successfully' });
      router.push(`/admin/projects/${id}/submissions`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to approve submission');
    } finally {
      setSaving(false);
    }
  }

  async function handleRequestChanges() {
    if (!data) return;

    const notes = prompt('Please provide feedback for requested changes:');
    if (!notes) return;

    setSaving(true);
    setError(null);

    try {
      const { id, submissionId } = await params;
      const response = await fetch(`/api/project-submissions?id=${submissionId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'request_changes',
          reviewNotes: notes,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to request changes');
      }

      toast({ title: 'Success', description: 'Changes requested successfully' });
      router.push(`/admin/projects/${id}/submissions`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to request changes');
    } finally {
      setSaving(false);
    }
  }

  function calculateTotalScore(): number {
    if (!data) return 0;
    let totalScore = 0;
    let totalWeight = 0;

    data.rubric.criteria.forEach(criterion => {
      const form = formData[criterion.id];
      if (form) {
        totalScore += (form.score * criterion.weight);
        totalWeight += criterion.weight;
      }
    });

    return totalWeight > 0 ? Math.round(totalScore / totalWeight) : 0;
  }

  function calculateWeightedScore(criterion: RubricCriterion): number {
    const form = formData[criterion.id];
    if (!form) return 0;
    return Math.round((form.score * criterion.weight) / 100 * 100) / 100;
  }

  function getMaxWeightedScore(criterion: RubricCriterion): number {
    const maxScore = Math.max(...criterion.levels.map(l => l.max_score));
    return Math.round((maxScore * criterion.weight) / 100 * 100) / 100;
  }

  function formatDate(dateString: string | null) {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleString();
  }

  function getStatusBadge(status: string) {
    const styles: Record<string, string> = {
      draft: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200',
      submitted: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
      under_review: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
      changes_requested: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200',
      approved: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
      completed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200',
    };
    return styles[status] || 'bg-gray-100 text-gray-800';
  }

  function getFileIcon(language: string) {
    const icons: Record<string, React.ReactNode> = {
      python: <span className="text-yellow-500">🐍</span>,
      javascript: <span className="text-yellow-600">{'{}'}</span>,
      typescript: <span className="text-blue-600">{'TS'}</span>,
      sql: <span className="text-orange-500">🗄️</span>,
      html: <span className="text-orange-600">{'<>'}</span>,
      css: <span className="text-blue-500">{'{}'}</span>,
      json: <span className="text-green-500">{'{}'}</span>,
      markdown: <span className="text-gray-500">{'MD'}</span>,
    };
    return icons[language] || <FileText className="w-4 h-4 text-gray-400" />;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center p-8">
          <AlertCircle className="mx-auto h-12 w-12 text-red-400" />
          <h3 className="mt-2 text-lg font-medium text-gray-900 dark:text-white">Error</h3>
          <p className="mt-1 text-gray-500 dark:text-gray-400">{error}</p>
          <Link
            href="/admin/projects"
            className="mt-4 inline-block text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
          >
            Back to Projects
          </Link>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { submission, project, rubric } = data;
  const totalScore = calculateTotalScore();
  const maxTotalScore = rubric.max_score;
  const passingScore = rubric.passing_score;
  const passed = totalScore >= passingScore;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <Navigation />
      <main id="main-content" className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-4">
            <Link
              href={`/admin/projects/${project.id}/submissions`}
              className="inline-flex items-center text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
            >
              <ArrowLeft className="w-5 h-5 mr-1" />
              Back to Submissions
            </Link>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-3">
                <Badge variant="secondary" className={getStatusBadge(submission.status)}>
                  {submission.status.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}
                </Badge>
              </div>

              <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">{project.title}</h1>
              <p className="text-gray-600 dark:text-gray-400">Project Submission Evaluation</p>
            </div>
            <div className="text-right">
              <p className="text-sm text-gray-500 dark:text-gray-400">Submitted</p>
              <p className="font-medium">{formatDate(submission.submitted_at)}</p>
            </div>
          </div>
        </div>

        {/* Rubric Info & Score Summary */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>{rubric.title}</CardTitle>
            <CardDescription>{rubric.description || 'No description provided'}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-6 md:grid-cols-4">
              <div className="text-center p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <p className="text-sm text-gray-500 dark:text-gray-400">Current Score</p>
                <p className="text-3xl font-bold text-gray-900 dark:text-white">{totalScore}%</p>
              </div>
              <div className="text-center p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <p className="text-sm text-gray-500 dark:text-gray-400">Max Score</p>
                <p className="text-3xl font-bold text-gray-900 dark:text-white">{maxTotalScore}%</p>
              </div>
              <div className="text-center p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <p className="text-sm text-gray-500 dark:text-gray-400">Passing Score</p>
                <p className="text-3xl font-bold text-gray-900 dark:text-white">{passingScore}%</p>
              </div>
              <div className="text-center p-4 rounded-lg" style={{ backgroundColor: passed ? '#dcfce7' : '#fee2e2', color: passed ? '#166534' : '#991b1b' }}>
                <p className="text-sm opacity-80">Status</p>
                <p className="text-3xl font-bold">{passed ? 'PASSED' : 'NOT PASSED'}</p>
              </div>
            </div>

            {/* Previous evaluation if exists */}
            {submission.rubric_scores && submission.rubric_scores.length > 0 && submission.reviewed_at && (
              <div className="mt-6 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <p className="text-sm text-gray-500 dark:text-gray-400">Previously Evaluated</p>
                <p className="font-medium text-gray-900 dark:text-white">
                  Score: {submission.score}% | Evaluated by {submission.reviewer_name || 'Unknown'} on {formatDate(submission.reviewed_at)}
                </p>
                {submission.review_notes && (
                  <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">{submission.review_notes}</p>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Messages */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg text-red-800 dark:text-red-200">
            {error}
          </div>
        )}
        {success && (
          <div className="mb-6 p-4 bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800 rounded-lg text-green-800 dark:text-green-200">
            {success}
          </div>
        )}

        {/* Tabs */}
        <div className="border-b border-gray-200 dark:border-gray-700 mb-6">
          <nav className="flex gap-8" aria-label="Evaluation tabs">
            <button
              onClick={() => setActiveTab('evaluation')}
              className={`py-3 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'evaluation'
                  ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
              }`}
            >
              Rubric Evaluation
            </button>
            <button
              onClick={() => setActiveTab('submission')}
              className={`py-3 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'submission'
                  ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
              }`}
            >
              Submission Files
            </button>
            <button
              onClick={() => setActiveTab('validation')}
              className={`py-3 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'validation'
                  ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
              }`}
            >
              Validation History
            </button>
          </nav>
        </div>

        {/* Evaluation Tab */}
        {activeTab === 'evaluation' && (
          <form onSubmit={(e) => { e.preventDefault(); handleSubmit(); }}>
            <div className="space-y-6">
              {rubric.criteria.map((criterion) => {
                const currentForm = formData[criterion.id];
                const selectedLevel = criterion.levels.find(l => l.label === currentForm?.level_achieved);
                const currentScore = currentForm?.score ?? (selectedLevel?.max_score ?? 0);
                const weightedScore = calculateWeightedScore(criterion);

                return (
                  <Card key={criterion.id}>
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{criterion.title}</h3>
                            <Badge variant="secondary" className="bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300">
                              {criterion.weight}% weight
                            </Badge>
                            {criterion.is_required && (
                              <Badge variant="secondary" className="bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300">
                                Required
                              </Badge>
                            )}
                          </div>
                          {criterion.description && (
                            <p className="text-gray-600 dark:text-gray-400">{criterion.description}</p>
                          )}
                        </div>
                        <div className="text-right ml-4">
                          <p className="text-sm text-gray-500 dark:text-gray-400">Weighted Score</p>
                          <p className="text-2xl font-bold text-gray-900 dark:text-white">
                            {weightedScore} / {getMaxWeightedScore(criterion)}
                          </p>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4 pt-0">
                      {/* Level Selection */}
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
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
                                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/30'
                                    : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                                }`}
                              >
                                <div className="font-medium text-gray-900 dark:text-white">{level.label}</div>
                                <div className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                                  {level.min_score} - {level.max_score} pts
                                </div>
                                <div className="text-xs text-gray-400 dark:text-gray-500 mt-2 line-clamp-2">{level.description}</div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Evidence Input */}
                      <div>
                        <label htmlFor={`evidence-${criterion.id}`} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                          Evidence / Justification {criterion.is_required && <span className="text-red-500">*</span>}
                        </label>
                        <Textarea
                          id={`evidence-${criterion.id}`}
                          value={currentForm?.evidence || ''}
                          onChange={(e) => handleEvidenceChange(criterion.id, e.target.value)}
                          rows={3}
                          className="w-full"
                          placeholder="Provide specific evidence from the submission that supports this level..."
                        />
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                          Explain why this level was selected. Reference specific parts of the student's work.
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {/* Action Buttons */}
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-end gap-4">
              <Link
                href={`/admin/projects/${project.id}/submissions`}
                className="px-6 py-3 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 font-medium text-center"
              >
                Cancel
              </Link>
              <Button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2"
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
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleRequestChanges}
                disabled={saving}
                className="flex items-center gap-2"
              >
                <AlertCircle className="h-5 w-5" />
                Request Changes
              </Button>
              <Button
                type="button"
                onClick={handleApprove}
                disabled={saving}
                className="flex items-center gap-2 bg-green-600 hover:bg-green-700"
              >
                <CheckCircle className="h-5 w-5" />
                Approve
              </Button>
            </div>
          </form>
        )}

        {/* Submission Files Tab */}
        {activeTab === 'submission' && (
          <Card>
            <CardHeader>
              <CardTitle>Submission Files</CardTitle>
              <CardDescription>Review the files submitted by the learner</CardDescription>
            </CardHeader>
            <CardContent>
              {submission.submission_data?.files && submission.submission_data.files.length > 0 ? (
                <div className="space-y-3">
                  {submission.submission_data.files.map((file: any, index: number) => (
                    <div key={index} className="flex items-center gap-4 p-3 border border-gray-200 dark:border-gray-700 rounded-lg">
                      <div className="flex items-center gap-2">
                        {getFileIcon(file.language)}
                        <span className="font-mono text-sm text-gray-900 dark:text-white">{file.path}</span>
                      </div>
                      <Badge variant="secondary" className="bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300">
                        {file.language}
                      </Badge>
                      <span className="text-sm text-gray-500 dark:text-gray-400 ml-auto">
                        {(file.sizeBytes / 1024).toFixed(1)} KB
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500 dark:text-gray-400 text-center py-8">No files submitted</p>
              )}

              {(submission.github_url || submission.live_url) && (
                <div className="mt-6 pt-6 border-t border-gray-200 dark:border-gray-700">
                  <h4 className="font-medium text-gray-900 dark:text-white mb-3">External Links</h4>
                  <div className="flex flex-wrap gap-4">
                    {submission.github_url && (
                      <Link
                        href={submission.github_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 px-4 py-2 bg-gray-900 dark:bg-gray-800 text-white rounded-lg hover:bg-gray-700 dark:hover:bg-gray-700"
                      >
                        <Github className="w-4 h-4" />
                        GitHub Repository
                      </Link>
                    )}
                    {submission.live_url && (
                      <Link
                        href={submission.live_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                      >
                        <Globe className="w-4 h-4" />
                        Live Demo
                      </Link>
                    )}
                  </div>
                </div>
              )}

              {submission.notes && (
                <div className="mt-6 pt-6 border-t border-gray-200 dark:border-gray-700">
                  <h4 className="font-medium text-gray-900 dark:text-white mb-3">Learner Notes</h4>
                  <p className="text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">{submission.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Validation History Tab */}
        {activeTab === 'validation' && (
          <Card>
            <CardHeader>
              <CardTitle>Validation History</CardTitle>
              <CardDescription>Automated validation results for this submission</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                <Code className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>Validation history will be displayed here</p>
                <p className="text-sm mt-1">Run validation from the learner workspace to see results</p>
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}