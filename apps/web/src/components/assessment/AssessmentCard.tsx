/**
 * Phase 7: Assessment & Competency Tracking
 * Assessment Card Component
 */

'use client';

import Link from 'next/link';

import { AssessmentCatalogItem } from '@/lib/assessment/types';

interface AssessmentCardProps {
  assessment: AssessmentCatalogItem;
}

export function AssessmentCard({ assessment }: AssessmentCardProps) {
  const getTypeColor = (type: string) => {
    switch (type) {
      case 'summative': return 'bg-red-100 text-red-800';
      case 'formative': return 'bg-blue-100 text-blue-800';
      case 'practice': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'published': return 'bg-green-100 text-green-800';
      case 'draft': return 'bg-yellow-100 text-yellow-800';
      case 'archived': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <Link
      href={`/assessments/${assessment.id}`}
      className="block bg-white rounded-lg border border-gray-200 hover:border-blue-300 hover:shadow-md transition-all duration-200 p-6"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-2">
            <span className={`px-2 py-1 text-xs font-medium rounded-full ${getTypeColor(assessment.assessment_type)}`}>
              {assessment.assessment_type.charAt(0).toUpperCase() + assessment.assessment_type.slice(1)}
            </span>
            <span className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(assessment.status)}`}>
              {assessment.status.charAt(0).toUpperCase() + assessment.status.slice(1)}
            </span>
          </div>

          <h3 className="text-lg font-semibold text-gray-900 mb-2 truncate">{assessment.title}</h3>

          {assessment.description && (
            <p className="text-gray-600 text-sm mb-3 line-clamp-2">{assessment.description}</p>
          )}

          <div className="flex items-center gap-4 text-sm text-gray-500 mb-3">
            {assessment.course_title && (
              <span className="flex items-center gap-1">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
                {assessment.course_title}
              </span>
            )}
            {assessment.module_title && (
              <span className="flex items-center gap-1">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h7" />
                </svg>
                {assessment.module_title}
              </span>
            )}
            {assessment.lesson_title && (
              <span className="flex items-center gap-1">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                </svg>
                {assessment.lesson_title}
              </span>
            )}
          </div>

          <div className="flex items-center gap-6 text-sm text-gray-500 border-t pt-3">
            {assessment.time_limit_minutes && (
              <span className="flex items-center gap-1">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {assessment.time_limit_minutes} min
              </span>
            )}
            <span className="flex items-center gap-1">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
              {assessment.passing_score}% to pass
            </span>
            <span className="flex items-center gap-1">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              {assessment.max_attempts} attempts
            </span>
          </div>

          {(assessment.attempt_count > 0 || assessment.best_score !== null) && (
            <div className="mt-3 pt-3 border-t flex items-center gap-4 text-sm">
              {assessment.attempt_count > 0 && (
                <span className="text-gray-500">
                  Attempts: <span className="font-medium text-gray-900">{assessment.attempt_count}/{assessment.max_attempts}</span>
                </span>
              )}
              {assessment.best_score !== null && (
                <span className="text-gray-500">
                  Best: <span className="font-medium text-blue-600">{assessment.best_score}%</span>
                </span>
              )}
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
  );
}