/**
 * Phase 7: Assessment & Competency Tracking
 * Admin Assessments Page - Review and evaluate submissions
 */

'use client';

import { FileText, Users, BarChart3, Clock, CheckCircle, AlertCircle, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useState, useEffect } from 'react';

interface Assessment {
  id: string;
  title: string;
  description: string | null;
  assessment_type: string;
  status: string;
  max_attempts: number;
  passing_score: number;
  attempt_count: number;
  rubric_count: number;
}

interface Submission {
  id: string;
  user_id: string;
  user_email: string;
  score: number | null;
  status: string;
  submitted_at: string;
  rubric_evaluated: boolean;
}

export default function AdminAssessmentsPage() {
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedAssessment, setSelectedAssessment] = useState<Assessment | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [submissionsLoading, setSubmissionsLoading] = useState(false);

  useEffect(() => {
    loadAssessments();
  }, []);

  async function loadAssessments() {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/assessments?status=all');
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to load assessments');
      }

      setAssessments(data.assessments || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load assessments');
    } finally {
      setLoading(false);
    }
  }

  async function loadSubmissions(assessmentId: string) {
    setSubmissionsLoading(true);

    try {
      const response = await fetch(`/api/assessments/${assessmentId}/submissions`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to load submissions');
      }

      setSubmissions(data.submissions || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load submissions');
    } finally {
      setSubmissionsLoading(false);
    }
  }

  function handleAssessmentClick(assessment: Assessment) {
    setSelectedAssessment(assessment);
    loadSubmissions(assessment.id);
  }

  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      published: 'bg-green-100 text-green-800',
      draft: 'bg-yellow-100 text-yellow-800',
      archived: 'bg-gray-100 text-gray-800',
    };
    return styles[status] || 'bg-gray-100 text-gray-800';
  };

  const getSubmissionStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      submitted: 'bg-blue-100 text-blue-800',
      timed_out: 'bg-yellow-100 text-yellow-800',
      in_progress: 'bg-gray-100 text-gray-800',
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
            href="/admin"
            className="mt-4 inline-block text-blue-600 hover:text-blue-800"
          >
            Back to Admin
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <Link
            href="/admin"
            className="inline-flex items-center text-gray-500 hover:text-gray-700 mb-4"
          >
            <ArrowLeft className="w-5 h-5 mr-1" />
            Back to Admin
          </Link>
          <h1 className="text-3xl font-bold text-gray-900">Assessments</h1>
          <p className="mt-2 text-gray-600">
            Manage assessments, review submissions, and evaluate rubrics
          </p>
        </div>

        {/* Assessments Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          {assessments.map((assessment) => (
            <div
              key={assessment.id}
              className={`bg-white rounded-lg border-2 p-6 cursor-pointer transition-all ${
                selectedAssessment?.id === assessment.id
                  ? 'border-blue-500 shadow-lg'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
              onClick={() => handleAssessmentClick(assessment)}
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-gray-900 mb-1">
                    {assessment.title}
                  </h3>
                  {assessment.description && (
                    <p className="text-sm text-gray-600 line-clamp-2">
                      {assessment.description}
                    </p>
                  )}
                </div>
                <span className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusBadge(assessment.status)}`}>
                  {assessment.status}
                </span>
              </div>

              <div className="flex items-center gap-4 text-sm text-gray-500">
                <div className="flex items-center gap-1">
                  <BarChart3 className="h-4 w-4" />
                  <span>{assessment.attempt_count || 0} attempts</span>
                </div>
                <div className="flex items-center gap-1">
                  <FileText className="h-4 w-4" />
                  <span>{assessment.rubric_count || 0} rubrics</span>
                </div>
                <div className="flex items-center gap-1">
                  <CheckCircle className="h-4 w-4" />
                  <span>{assessment.passing_score}% pass</span>
                </div>
              </div>

              {selectedAssessment?.id === assessment.id && (
                <div className="mt-4 pt-4 border-t border-gray-200">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-700">
                      View Submissions
                    </span>
                    <Link
                      href={`/admin/assessments/${assessment.id}/submissions`}
                      className="text-sm text-blue-600 hover:text-blue-800 font-medium"
                    >
                      View All →
                    </Link>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Submissions Section */}
        {selectedAssessment && (
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-semibold text-gray-900">
                  {selectedAssessment.title} - Submissions
                </h2>
                <p className="text-sm text-gray-600 mt-1">
                  Review student submissions and evaluate rubrics
                </p>
              </div>
              <Link
                href={`/assessments/${selectedAssessment.id}/attempts`}
                className="text-sm text-blue-600 hover:text-blue-800"
              >
                View All Attempts →
              </Link>
            </div>

            {submissionsLoading ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
              </div>
            ) : submissions.length === 0 ? (
              <div className="text-center py-12">
                <Users className="mx-auto h-12 w-12 text-gray-400" />
                <h3 className="mt-2 text-sm font-medium text-gray-900">No submissions yet</h3>
                <p className="mt-1 text-sm text-gray-500">
                  Student submissions will appear here
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">
                        Student
                      </th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">
                        Score
                      </th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">
                        Status
                      </th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">
                        Submitted
                      </th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">
                        Rubric
                      </th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {submissions.map((submission) => (
                      <tr
                        key={submission.id}
                        className="border-b border-gray-100 hover:bg-gray-50"
                      >
                        <td className="py-4 px-4">
                          <div className="font-medium text-gray-900">
                            {submission.user_email}
                          </div>
                          <div className="text-sm text-gray-500">
                            {submission.user_id.slice(0, 8)}...
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          {submission.score !== null ? (
                            <span className="font-medium text-gray-900">
                              {submission.score}%
                            </span>
                          ) : (
                            <span className="text-gray-500">-</span>
                          )}
                        </td>
                        <td className="py-4 px-4">
                          <span className={`px-2 py-1 text-xs font-medium rounded-full ${getSubmissionStatusBadge(submission.status)}`}>
                            {submission.status}
                          </span>
                        </td>
                        <td className="py-4 px-4 text-sm text-gray-600">
                          {new Date(submission.submitted_at).toLocaleString()}
                        </td>
                        <td className="py-4 px-4">
                          {submission.rubric_evaluated ? (
                            <span className="flex items-center text-green-600">
                              <CheckCircle className="h-4 w-4 mr-1" />
                              Evaluated
                            </span>
                          ) : (
                            <span className="flex items-center text-yellow-600">
                              <Clock className="h-4 w-4 mr-1" />
                              Pending
                            </span>
                          )}
                        </td>
                        <td className="py-4 px-4">
                          <Link
                            href={`/assessments/${selectedAssessment.id}/attempts/${submission.id}/evaluate`}
                            className="text-sm text-blue-600 hover:text-blue-800 font-medium"
                          >
                            {submission.rubric_evaluated ? 'View/Edit' : 'Evaluate'}
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}