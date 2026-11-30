/**
 * Phase 8: Projects & Portfolio
 * Admin Project Submissions Page - Review and evaluate project submissions
 */

'use client';

import { ArrowLeft, CheckCircle, Clock, Eye, FileText, Filter, RefreshCw, Search, Users } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState, useEffect, useCallback } from 'react';

import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/card';
import { Input } from '@/components/input';
import { Navigation } from '@/components/navigation';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/select';
import { toast } from '@/hooks/use-toast';

interface Submission {
  id: string;
  learnerProjectId: string;
  userId: string;
  projectId: string;
  status: string;
  submissionData: {
    files: Array<{ path: string; language: string; sizeBytes: number }>;
    totalSizeBytes: number;
    fileCount: number;
    languages: string[];
  };
  githubUrl: string | null;
  liveUrl: string | null;
  notes: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  reviewerId: string | null;
  reviewNotes: string | null;
  score: number | null;
  rubricScores: Array<{ criterionId: string; levelAchieved: string; score: number; evidence: string }>;
  createdAt: string;
  updatedAt: string;
  projectTitle: string;
  projectSlug: string;
  reviewerName: string | null;
  reviewerAvatar: string | null;
  learnerEmail: string;
  learnerName: string | null;
}

export default function AdminProjectSubmissionsPage() {
  const params = useParams();
  const projectId = params.id as string;
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [project, setProject] = useState<{ id: string; title: string; slug: string } | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');

  const fetchProject = useCallback(async () => {
    try {
      const response = await fetch(`/api/projects/${projectId}`);
      const data = await response.json();
      if (response.ok) {
        setProject(data.project);
      }
    } catch (err) {
      console.error('Failed to fetch project:', err);
    }
  }, [projectId]);

  const fetchSubmissions = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      params.set('projectId', projectId);
      params.set('forReview', 'true');
      params.set('page', page.toString());
      params.set('pageSize', pageSize.toString());
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (search) params.set('search', search);

      const response = await fetch(`/api/project-submissions?${params.toString()}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to load submissions');
      }

      setSubmissions(data.submissions || []);
      setTotal(data.total || 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load submissions');
      toast({ title: 'Error', description: err instanceof Error ? err.message : 'Failed to load submissions', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [projectId, page, statusFilter, search, pageSize]);

  useEffect(() => {
    fetchProject();
    fetchSubmissions();
  }, [fetchProject, fetchSubmissions]);

  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      draft: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200',
      submitted: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
      under_review: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
      changes_requested: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200',
      approved: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
      completed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200',
    };
    return styles[status] || 'bg-gray-100 text-gray-800';
  };

  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      draft: 'Draft',
      submitted: 'Submitted',
      under_review: 'Under Review',
      changes_requested: 'Changes Requested',
      approved: 'Approved',
      completed: 'Completed',
    };
    return labels[status] || status;
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleString();
  };

  if (loading && submissions.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <Navigation />
      <main id="main-content" className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-4">
            <Link href="/admin/projects" className="text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <Link href={`/admin/projects/${projectId}`} className="text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200">
              <ArrowLeft className="w-5 h-5" />
            </Link>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Submissions</h1>
              <p className="mt-2 text-gray-600 dark:text-gray-400">
                {project?.title || 'Project'} - Review student submissions
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={fetchSubmissions}>
                <RefreshCw className="w-4 h-4 mr-2" />
                Refresh
              </Button>
            </div>
          </div>
        </div>

        {/* Filters */}
        <Card className="mb-6">
          <CardContent className="p-4">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  placeholder="Search by learner..."
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1); fetchSubmissions(); }}
                  onKeyDown={(e) => e.key === 'Enter' && (setPage(1), fetchSubmissions())}
                  className="pl-10"
                />
              </div>
              <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); fetchSubmissions(); }}>
                <SelectTrigger className="w-full sm:w-48">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="submitted">Submitted</SelectItem>
                  <SelectItem value="under_review">Under Review</SelectItem>
                  <SelectItem value="changes_requested">Changes Requested</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Submissions Table */}
        <Card>
          <CardContent className="p-0">
            {loading && submissions.length === 0 ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
              </div>
            ) : error ? (
              <div className="text-center py-12 text-red-600">
                Error: {error}
              </div>
            ) : submissions.length === 0 ? (
              <div className="text-center py-12">
                <FileText className="mx-auto h-12 w-12 text-gray-400" />
                <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-white">No submissions found</h3>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  Student submissions will appear here when they submit their projects
                </p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800">
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-700 dark:text-gray-300">Learner</th>
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-700 dark:text-gray-300 hidden md:table-cell">Score</th>
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-700 dark:text-gray-300">Status</th>
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-700 dark:text-gray-300">Submitted</th>
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-700 dark:text-gray-300 hidden lg:table-cell">Files</th>
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-700 dark:text-gray-300">Rubric</th>
                        <th className="text-right py-3 px-4 text-sm font-medium text-gray-700 dark:text-gray-300">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {submissions.map((submission) => (
                        <tr key={submission.id} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50">
                          <td className="py-4 px-4">
                            <div className="font-medium text-gray-900 dark:text-white">
                              {submission.learnerName || submission.learnerEmail}
                            </div>
                            <div className="text-sm text-gray-500 dark:text-gray-400">
                              {submission.userId.slice(0, 8)}...
                            </div>
                          </td>
                          <td className="py-4 px-4 hidden md:table-cell">
                            {submission.score !== null ? (
                              <span className="font-medium text-gray-900 dark:text-white">
                                {submission.score}%
                              </span>
                            ) : (
                              <span className="text-gray-500 dark:text-gray-400">-</span>
                            )}
                          </td>
                          <td className="py-4 px-4">
                            <Badge variant="secondary" className={getStatusBadge(submission.status)}>
                              {getStatusLabel(submission.status)}
                            </Badge>
                          </td>
                          <td className="py-4 px-4 text-sm text-gray-600 dark:text-gray-400">
                            {formatDate(submission.submittedAt)}
                          </td>
                          <td className="py-4 px-4 hidden lg:table-cell text-sm text-gray-500 dark:text-gray-400">
                            {submission.submissionData?.fileCount || 0} files
                            {submission.submissionData?.languages && submission.submissionData.languages.length > 0 && (
                              <span className="ml-2 text-xs text-gray-400">
                                ({submission.submissionData.languages.join(', ')})
                              </span>
                            )}
                          </td>
                          <td className="py-4 px-4">
                            {submission.rubricScores && submission.rubricScores.length > 0 ? (
                              <span className="flex items-center text-green-600 dark:text-green-400">
                                <CheckCircle className="h-4 w-4 mr-1" />
                                Evaluated
                              </span>
                            ) : (
                              <span className="flex items-center text-yellow-600 dark:text-yellow-400">
                                <Clock className="h-4 w-4 mr-1" />
                                Pending
                              </span>
                            )}
                          </td>
                          <td className="py-4 px-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Link
                                href={`/admin/projects/${projectId}/submissions/${submission.id}/evaluate`}
                                className="text-sm text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 font-medium"
                              >
                                {submission.rubricScores && submission.rubricScores.length > 0 ? 'View/Edit' : 'Evaluate'}
                              </Link>
                              <Link
                                href={`/projects/${projectId}/submissions/${submission.id}`}
                                className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                                title="View Submission"
                              >
                                <Eye className="w-4 h-4" />
                              </Link>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {total > pageSize && (
                  <div className="flex items-center justify-between p-4 border-t border-gray-200 dark:border-gray-700">
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      Showing {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, total)} of {total} submissions
                    </p>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPage(p => Math.max(1, p - 1))}
                        disabled={page === 1}
                      >
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPage(p => p + 1)}
                        disabled={page * pageSize >= total}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}