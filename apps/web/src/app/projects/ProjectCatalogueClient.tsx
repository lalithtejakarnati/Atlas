/**
 * Phase 8: Projects & Portfolio
 * Project Catalogue Client Component
 * Handles filtering, search, and interactive UI
 */

'use client';

import { Badge } from '@atlas/ui';
import { Button } from '@atlas/ui';
import { Card } from '@atlas/ui';
import { Input } from '@atlas/ui';
import { Progress } from '@atlas/ui';
import { Select } from '@atlas/ui';
import Link from 'next/link';
import { useMemo, useState } from 'react';

import { Domains } from '@/lib/domains';

interface ProjectCatalogueItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  domain: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  estimatedHours: number;
  technologies: string[];
  prerequisites: string[];
  published: boolean;
  status: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  milestones: { id: string; title: string; required: boolean; position: number }[];
  learnerProgress?: {
    learnerProjectId: string;
    status: string;
    milestonesCompleted: number;
    milestonesTotal: number;
    milestoneProgress: number;
    lastActivityAt: string;
    submissionCount: number;
  };
}

interface ProjectCatalogueClientProps {
  initialProjects: ProjectCatalogueItem[];
}

function getDifficultyColor(difficulty: string) {
  switch (difficulty) {
    case 'beginner': return 'green';
    case 'intermediate': return 'yellow';
    case 'advanced': return 'red';
    default: return 'gray';
  }
}

function getStatusLabel(status?: string) {
  switch (status) {
    case 'not_started': return 'Not Started';
    case 'in_progress': return 'In Progress';
    case 'submitted': return 'Submitted';
    case 'under_review': return 'Under Review';
    case 'changes_requested': return 'Changes Requested';
    case 'approved': return 'Approved';
    case 'completed': return 'Completed';
    case 'abandoned': return 'Abandoned';
    default: return 'Not Started';
  }
}

function getStatusColor(status?: string) {
  switch (status) {
    case 'not_started': return 'gray';
    case 'in_progress': return 'blue';
    case 'submitted':
    case 'under_review': return 'yellow';
    case 'changes_requested': return 'orange';
    case 'approved':
    case 'completed': return 'green';
    case 'abandoned': return 'red';
    default: return 'gray';
  }
}

export default function ProjectCatalogueClient({ initialProjects }: ProjectCatalogueClientProps) {
  const [search, setSearch] = useState('');
  const [domainFilter, setDomainFilter] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('');
  const [statusFilter, setStatusFilterState] = useState<'all' | 'not_started' | 'in_progress' | 'completed'>('all');

  const setStatusFilter = (value: string) => {
    setStatusFilterState(value as 'all' | 'not_started' | 'in_progress' | 'completed');
  };

  const domains = Object.entries(Domains).map(([key, value]) => ({
    value: key,
    label: value.name,
  }));

  const filteredProjects = useMemo(() => {
    return initialProjects.filter(project => {
      // Search filter
      if (search) {
        const searchLower = search.toLowerCase();
        const matchesTitle = project.title.toLowerCase().includes(searchLower);
        const matchesDescription = project.description.toLowerCase().includes(searchLower);
        const matchesTech = project.technologies.some(t => t.toLowerCase().includes(searchLower));
        if (!matchesTitle && !matchesDescription && !matchesTech) return false;
      }

      // Domain filter
      if (domainFilter && project.domain !== domainFilter) return false;

      // Difficulty filter
      if (difficultyFilter && project.difficulty !== difficultyFilter) return false;

      // Status filter (learner progress)
      if (statusFilter !== 'all') {
        if (!project.learnerProgress) {
          if (statusFilter !== 'not_started') return false;
        } else if (project.learnerProgress.status !== statusFilter) {
          return false;
        }
      }

      return true;
    });
  }, [initialProjects, search, domainFilter, difficultyFilter, statusFilter]);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Projects</h1>
              <p className="mt-1 text-gray-600 dark:text-gray-400">
                Browse hands-on engineering projects to build real-world skills
              </p>
            </div>
            <Link href="/workspace/new" className="self-start">
              <Button>Start New Project</Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Filters */}
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1 max-w-md">
              <Input
                placeholder="Search projects..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full"
                iconLeft={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>}
              />
            </div>
            <div className="flex flex-wrap gap-3">
              <Select
                value={domainFilter}
                onChange={setDomainFilter}
                options={[{ value: '', label: 'All Domains' }, ...domains]}
                className="w-48"
              />
              <Select
                value={difficultyFilter}
                onChange={setDifficultyFilter}
                options={[
                  { value: '', label: 'All Difficulties' },
                  { value: 'beginner', label: 'Beginner' },
                  { value: 'intermediate', label: 'Intermediate' },
                  { value: 'advanced', label: 'Advanced' },
                ]}
                className="w-48"
              />
              <Select
                value={statusFilter}
                onChange={setStatusFilter}
                options={[
                  { value: 'all', label: 'All Status' },
                  { value: 'not_started', label: 'Not Started' },
                  { value: 'in_progress', label: 'In Progress' },
                  { value: 'completed', label: 'Completed' },
                ]}
                className="w-48"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Projects Grid */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {filteredProjects.length === 0 ? (
          <div className="text-center py-12">
            <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <h3 className="mt-2 text-lg font-medium text-gray-900 dark:text-white">No projects found</h3>
            <p className="mt-1 text-gray-500 dark:text-gray-400">Try adjusting your filters or search terms.</p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredProjects.map(project => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

function ProjectCard({ project }: { project: ProjectCatalogueItem }) {
  const domainInfo = Domains[project.domain as keyof typeof Domains];
  const hasProgress = !!project.learnerProgress;
  const progress = project.learnerProgress?.milestoneProgress || 0;
  const status = project.learnerProgress?.status || 'not_started';

  return (
    <Card className="h-full flex flex-col hover:shadow-lg transition-shadow">
      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              {domainInfo && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                  style={{ backgroundColor: `${domainInfo.color}15`, color: domainInfo.color }}>
                  {domainInfo.icon} {domainInfo.name}
                </span>
              )}
              <Badge variant={getDifficultyColor(project.difficulty)} className="text-xs">
                {project.difficulty.charAt(0).toUpperCase() + project.difficulty.slice(1)}
              </Badge>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-1 line-clamp-2">
              {project.title}
            </h3>
            <p className="text-gray-600 dark:text-gray-400 text-sm line-clamp-2 flex-1">
              {project.description}
            </p>
          </div>
        </div>

        {/* Technologies */}
        {project.technologies.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-3">
            {project.technologies.slice(0, 4).map(tech => (
              <span key={tech} className="px-2 py-0.5 text-xs bg-gray-100 dark:bg-gray-700 rounded text-gray-700 dark:text-gray-300">
                {tech}
              </span>
            ))}
            {project.technologies.length > 4 && (
              <span className="px-2 py-0.5 text-xs bg-gray-100 dark:bg-gray-700 rounded text-gray-500 dark:text-gray-400">
                +{project.technologies.length - 4} more
              </span>
            )}
          </div>
        )}

        {/* Progress or Meta */}
        <div className="flex items-center justify-between pt-3 border-t border-gray-100 dark:border-gray-700 mt-auto">
          <div className="flex items-center gap-3 text-sm text-gray-500 dark:text-gray-400">
            <span className="flex items-center gap-1">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              {project.estimatedHours}h
            </span>
            <span className="flex items-center gap-1">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              {project.milestones.length} milestones
            </span>
          </div>

          {hasProgress ? (
            <div className="flex items-center gap-2">
              <Badge variant={getStatusColor(status)} className="text-xs">
                {getStatusLabel(status)}
              </Badge>
              {project.learnerProgress && (
                <div className="w-24">
                  <Progress value={progress} className="h-1.5" showLabel={false} />
                </div>
              )}
            </div>
          ) : (
            <Link href={`/projects/${project.id}`} className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline">
              View Details
            </Link>
          )}
        </div>
      </div>

      {/* Action Button */}
      <div className="p-4 border-t border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
        {hasProgress ? (
          <Link href={`/workspace/${project.id}`} className="w-full">
            <Button className="w-full" variant={status === 'completed' || status === 'approved' ? 'secondary' : 'default'}>
              {status === 'completed' || status === 'approved' ? 'View Project' : 'Continue Project'}
            </Button>
          </Link>
        ) : (
          <Link href={`/projects/${project.id}`} className="w-full">
            <Button className="w-full" variant="outline">
              Start Project
            </Button>
          </Link>
        )}
      </div>
    </Card>
  );
}