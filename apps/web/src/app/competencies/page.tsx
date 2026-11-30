/**
 * Phase 7: Assessment & Competency Tracking
 * Competency Dashboard Page
 */

'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';

import { UserCompetency, Competency, UserCompetencyStatus } from '@/lib/assessment/types';

interface CompetencyDashboardData {
  user_id: string;
  competencies: Array<UserCompetency & {
    competency: Competency;
    domain_name: string;
    evidence: any[];
  }>;
  summary: {
    total: number;
    demonstrated: number;
    developing: number;
    needs_practice: number;
    not_assessed: number;
    overall_progress: number;
  };
}

export default function CompetenciesPage() {
  const [data, setData] = useState<CompetencyDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'all' | 'demonstrated' | 'developing' | 'needs-practice' | 'not-assessed'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    loadCompetencies();
  }, []);

  async function loadCompetencies() {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/users/me/competencies');
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to load competencies');
      }

      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load competencies');
    } finally {
      setLoading(false);
    }
  }

  const getStatusColor = (status: UserCompetencyStatus) => {
    switch (status) {
      case 'demonstrated': return 'bg-green-100 text-green-800';
      case 'developing': return 'bg-blue-100 text-blue-800';
      case 'needs-practice': return 'bg-yellow-100 text-yellow-800';
      case 'not-assessed': return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusLabel = (status: UserCompetencyStatus) => {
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

  const filteredCompetencies = data?.competencies.filter((uc) => {
    if (activeTab !== 'all' && uc.status !== activeTab) return false;
    if (searchQuery && !uc.competency.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !uc.competency.code.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  }) || [];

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
        </div>
      </div>
    );
  }

  const summary = data?.summary || {
    total: 0,
    demonstrated: 0,
    developing: 0,
    needs_practice: 0,
    not_assessed: 0,
    overall_progress: 0,
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div id="main-content" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Competency Dashboard</h1>
          <p className="mt-2 text-gray-600">
            Track your skill development across all domains
          </p>
        </div>

        {/* Summary Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6 mb-8">
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="text-sm text-gray-500">Total Competencies</div>
            <div className="text-3xl font-bold text-gray-900">{summary.total}</div>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="text-sm text-gray-500">Overall Progress</div>
            <div className="text-3xl font-bold text-blue-600">{summary.overall_progress}%</div>
            <div className="mt-2 h-2 bg-gray-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-all duration-300"
                style={{ width: `${summary.overall_progress}%` }}
              />
            </div>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="text-sm text-gray-500">Demonstrated</div>
            <div className="text-3xl font-bold text-green-600">{summary.demonstrated}</div>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="text-sm text-gray-500">Developing</div>
            <div className="text-3xl font-bold text-blue-600">{summary.developing}</div>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="text-sm text-gray-500">Needs Practice</div>
            <div className="text-3xl font-bold text-yellow-600">{summary.needs_practice}</div>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="text-sm text-gray-500">Not Assessed</div>
            <div className="text-3xl font-bold text-gray-600">{summary.not_assessed}</div>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-lg border border-gray-200 p-4 mb-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <label htmlFor="search" className="sr-only">Search competencies</label>
              <input
                type="text"
                id="search"
                placeholder="Search competencies..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div className="flex gap-2 overflow-x-auto">
              {[
                { value: 'all', label: 'All', count: summary.total },
                { value: 'demonstrated', label: 'Demonstrated', count: summary.demonstrated },
                { value: 'developing', label: 'Developing', count: summary.developing },
                { value: 'needs-practice', label: 'Needs Practice', count: summary.needs_practice },
                { value: 'not-assessed', label: 'Not Assessed', count: summary.not_assessed },
              ].map((tab) => (
                <button
                  key={tab.value}
                  onClick={() => setActiveTab(tab.value as any)}
                  className={`px-4 py-2 text-sm font-medium rounded-lg whitespace-nowrap transition-colors ${
                    activeTab === tab.value
                      ? 'bg-blue-100 text-blue-700'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {tab.label} <span className="ml-1 text-gray-400">({tab.count})</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Competencies Grid */}
        {filteredCompetencies.length === 0 ? (
          <div className="text-center py-12">
            <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <h3 className="mt-2 text-sm font-medium text-gray-900">No competencies found</h3>
            <p className="mt-1 text-sm text-gray-500">Try adjusting your filters or search terms.</p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredCompetencies.map((uc) => (
              <Link
                key={uc.id}
                href={`/competencies/${uc.competency_id}`}
                className="block bg-white rounded-lg border border-gray-200 hover:border-blue-300 hover:shadow-md transition-all duration-200 p-6"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(uc.status)}`}>
                        {getStatusLabel(uc.status)}
                      </span>
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${getLevelColor(uc.competency.level)}`}>
                        {uc.competency.level.charAt(0).toUpperCase() + uc.competency.level.slice(1)}
                      </span>
                    </div>

                    <h3 className="text-lg font-semibold text-gray-900 mb-1 truncate">{uc.competency.name}</h3>
                    <p className="text-sm text-gray-500 font-mono mb-2">{uc.competency.code}</p>

                    {uc.competency.description && (
                      <p className="text-sm text-gray-600 mb-3 line-clamp-2">{uc.competency.description}</p>
                    )}

                    <div className="flex items-center gap-4 text-sm text-gray-500">
                      <span>Score: <span className="font-medium text-gray-900">{uc.score}%</span></span>
                      <span>Evidence: <span className="font-medium text-gray-900">{uc.evidence_count}</span></span>
                    </div>

                    {uc.last_assessed_at && (
                      <div className="mt-2 text-xs text-gray-400">
                        Last assessed: {new Date(uc.last_assessed_at).toLocaleDateString()}
                      </div>
                    )}
                  </div>

                  <div className="flex-shrink-0">
                    <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}