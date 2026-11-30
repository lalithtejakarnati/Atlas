/**
 * Phase 7: Assessment & Competency Tracking
 * Competency Detail Page
 */

'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';

import { UserCompetency, Competency, UserCompetencyEvidence } from '@/lib/assessment/types';

interface CompetencyDetailPageProps {
  params: Promise<{ id: string }>;
}

interface CompetencyDetailData {
  competency: Competency;
  user_competency: {
    status: string;
    score: number;
    evidence_count: number;
    last_assessed_at: string | null;
  };
  evidence: (UserCompetencyEvidence & {
    assessment_attempts: any;
  })[];
  mappings: any[];
}

export default function CompetencyDetailPage({ params }: CompetencyDetailPageProps) {
  const router = useRouter();
  const [data, setData] = useState<CompetencyDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadCompetency();
  }, [params]);

  async function loadCompetency() {
    setLoading(true);
    setError(null);

    try {
      const { id } = await params;
      const response = await fetch(`/api/users/me/competencies/${id}/evidence`);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to load competency');
      }

      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load competency');
    } finally {
      setLoading(false);
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'demonstrated': return 'bg-green-100 text-green-800';
      case 'developing': return 'bg-blue-100 text-blue-800';
      case 'needs-practice': return 'bg-yellow-100 text-yellow-800';
      case 'not-assessed': return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'demonstrated': return 'Demonstrated';
      case 'developing': return 'Developing';
      case 'needs-practice': return 'Needs Practice';
      case 'not-assessed': return 'Not Assessed';
    }
  };

  const getLevelColor = (level: string) => {
    switch (level) {
      case 'beginner': return 'bg-green-100 text-green-800';
      case 'intermediate': return 'bg-blue-100 text-blue-800';
      case 'advanced': return 'bg-purple-100 text-purple-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'Never';
    return new Date(dateString).toLocaleDateString();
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
          <Link href="/competencies" className="mt-4 inline-block text-blue-600 hover:text-blue-800">
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { competency, user_competency, evidence, mappings } = data;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <Link
            href="/competencies"
            className="inline-flex items-center text-gray-500 hover:text-gray-700 mb-4"
          >
            <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to Dashboard
          </Link>

          <div className="flex items-center gap-3 mb-4">
            <span className={`px-3 py-1 text-sm font-medium rounded-full ${getLevelColor(competency.level)}`}>
              {competency.level.charAt(0).toUpperCase() + competency.level.slice(1)}
            </span>
            <span className={`px-3 py-1 text-sm font-medium rounded-full ${getStatusColor(user_competency.status)}`}>
              {getStatusLabel(user_competency.status)}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">{competency.name}</h1>
              <p className="mt-1 text-gray-600 font-mono">{competency.code}</p>
            </div>
            <div className="text-right">
              <div className="text-4xl font-bold text-blue-600">{user_competency.score}%</div>
              <div className="text-sm text-gray-500">Current Score</div>
            </div>
          </div>
        </div>

        {/* Description */}
        {competency.description && (
          <div className="bg-white rounded-lg border border-gray-200 p-6 mb-8">
            <h2 className="text-lg font-semibold text-gray-900 mb-2">Description</h2>
            <p className="text-gray-600">{competency.description}</p>
          </div>
        )}

        {/* Stats */}
        <div className="grid gap-4 sm:grid-cols-4 mb-8">
          <div className="bg-white rounded-lg border border-gray-200 p-4 text-center">
            <div className="text-3xl font-bold text-gray-900">{user_competency.evidence_count}</div>
            <div className="text-sm text-gray-500">Evidence Items</div>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-4 text-center">
            <div className="text-3xl font-bold text-gray-900">{mappings.length}</div>
            <div className="text-sm text-gray-500">Linked Assessments</div>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-4 text-center">
            <div className="text-3xl font-bold text-gray-900">{formatDate(user_competency.last_assessed_at)}</div>
            <div className="text-sm text-gray-500">Last Assessed</div>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-4 text-center">
            <div className="text-3xl font-bold text-gray-900">{data.mappings.filter((m: any) => m.min_score_threshold <= user_competency.score).length}</div>
            <div className="text-sm text-gray-500">Thresholds Met</div>
          </div>
        </div>

        {/* Evidence Timeline */}
        <div className="bg-white rounded-lg border border-gray-200 p-6 mb-8">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Evidence Timeline</h2>

          {evidence.length === 0 ? (
            <div className="text-center py-8">
              <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <h3 className="mt-2 text-lg font-medium text-gray-900">No evidence yet</h3>
              <p className="mt-1 text-gray-500">Complete linked assessments to earn evidence for this competency.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {evidence.map((item, index) => (
                <div
                  key={item.id}
                  className="flex items-start gap-4 p-4 border border-gray-200 rounded-lg"
                >
                  <div className="flex-shrink-0">
                    <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold">
                      {index + 1}
                    </div>
                    {index < evidence.length - 1 && (
                      <div className="absolute ml-4 mt-10 h-full w-0.5 bg-gray-200" />
                    )}
                  </div>
                  <div className="flex-1 pt-1">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-medium text-gray-900">
                          {item.assessment_attempts?.assessments?.title || 'Assessment'}
                        </h3>
                        <p className="text-sm text-gray-500">
                          {item.assessment_attempts?.assessments?.assessment_type || 'assessment'} •
                          {formatDate(item.awarded_at)}
                        </p>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-blue-600">{item.score_achieved}%</div>
                        <div className="text-xs text-gray-500">Score</div>
                      </div>
                    </div>
                    {item.notes && (
                      <p className="mt-1 text-sm text-gray-600">{item.notes}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Linked Assessments */}
        {mappings.length > 0 && (
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Linked Assessments</h2>
            <div className="space-y-3">
              {mappings.map((mapping) => (
                <div key={mapping.id} className="p-4 border border-gray-200 rounded-lg">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-medium text-gray-900">{mapping.assessments?.title}</h3>
                      <p className="text-sm text-gray-500">
                        {mapping.assessments?.assessment_type} • Threshold: {mapping.min_score_threshold}% • Weight: {mapping.weight}%
                      </p>
                    </div>
                    <div className={`px-3 py-1 text-sm font-medium rounded-full ${
                      user_competency.score >= mapping.min_score_threshold
                        ? 'bg-green-100 text-green-800'
                        : 'bg-gray-100 text-gray-800'
                    }`}>
                      {user_competency.score >= mapping.min_score_threshold ? 'Threshold Met' : 'Threshold Not Met'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}