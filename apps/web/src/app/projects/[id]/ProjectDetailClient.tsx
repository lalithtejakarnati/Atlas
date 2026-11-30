/**
 * Phase 8: Projects & Portfolio
 * Project Detail Client Component
 * Interactive project detail with milestone tracking, start/continue actions
 */

'use client';

import { Badge } from '@atlas/ui';
import { Button } from '@atlas/ui';
import { Card } from '@atlas/ui';
import { Progress } from '@atlas/ui';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@atlas/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Domains } from '@/lib/domains';
import { cn } from '@/lib/utils';

interface ProjectDetail {
  id: string;
  slug: string;
  title: string;
  description: string;
  domain: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  estimatedHours: number;
  learningObjectives: string[];
  requirements: string[];
  completionCriteria: string[];
  validationRules: Record<string, any>;
  starterFiles: Record<string, any>;
  technologies: string[];
  prerequisites: string[];
  published: boolean;
  status: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  milestones: ProjectMilestone[];
  learnerProgress?: LearnerProgress;
  learnerProject?: LearnerProject;
}

interface ProjectMilestone {
  id: string;
  projectId: string;
  title: string;
  description: string;
  requirements: string[];
  position: number;
  required: boolean;
  dueDate?: string;
  createdAt: string;
  updatedAt: string;
  learnerStatus?: {
    completed: boolean;
    completedAt?: string;
    evidence?: string;
  };
}

interface LearnerProgress {
  learnerProjectId: string;
  status: string;
  milestonesCompleted: number;
  milestonesTotal: number;
  milestoneProgress: number;
  lastActivityAt: string;
  submissionCount: number;
  currentMilestoneId?: string;
}

interface LearnerProject {
  id: string;
  status: string;
  startedAt: string;
  lastActivityAt: string;
  completedAt?: string;
  submittedAt?: string;
  submissionCount: number;
  currentMilestoneId?: string;
}

interface ProjectDetailClientProps {
  initialProject: ProjectDetail;
}

export default function ProjectDetailClient({ initialProject }: ProjectDetailClientProps) {
  const [project, setProject] = useState(initialProject);
  const [activeTab, setActiveTabState] = useState<'overview' | 'milestones' | 'requirements'>('overview');
  const [starting, setStarting] = useState(false);
  const router = useRouter();

  const setActiveTab = (value: string) => {
    setActiveTabState(value as 'overview' | 'milestones' | 'requirements');
  };

  const domainInfo = Domains[project.domain as keyof typeof Domains];
  const hasStarted = !!project.learnerProject;
  const progress = project.learnerProgress?.milestoneProgress || 0;
  const currentStatus = project.learnerProject?.status || 'not_started';

  const handleStartProject = async () => {
    setStarting(true);
    try {
      const response = await fetch('/api/learner-projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: project.id }),
      });

      const data = await response.json();

      if (response.ok) {
        router.push(`/workspace/${project.id}`);
      } else {
        alert(data.error || 'Failed to start project');
      }
    } catch (error) {
      alert('Failed to start project');
    } finally {
      setStarting(false);
    }
  };

  const handleContinueProject = () => {
    if (project.learnerProject) {
      router.push(`/workspace/${project.id}`);
    }
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'beginner': return 'green';
      case 'intermediate': return 'yellow';
      case 'advanced': return 'red';
      default: return 'gray';
    }
  };

  const getStatusColor = (status: string) => {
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
  };

  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      'not_started': 'Not Started',
      'in_progress': 'In Progress',
      'submitted': 'Submitted',
      'under_review': 'Under Review',
      'changes_requested': 'Changes Requested',
      'approved': 'Approved',
      'completed': 'Completed',
      'abandoned': 'Abandoned',
    };
    return labels[status] || status;
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <Link href="/projects" className="text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 mb-4 inline-block">
            ← Back to Projects
          </Link>

          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-3">
                {domainInfo && (
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium"
                    style={{ backgroundColor: `${domainInfo.color}15`, color: domainInfo.color }}>
                    {domainInfo.icon} {domainInfo.name}
                  </span>
                )}
                <Badge variant={getDifficultyColor(project.difficulty)}>
                  {project.difficulty.charAt(0).toUpperCase() + project.difficulty.slice(1)}
                </Badge>
                <Badge variant={project.published ? 'green' : 'gray'}>
                  {project.published ? 'Published' : 'Draft'}
                </Badge>
              </div>

              <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-3">
                {project.title}
              </h1>

              <p className="text-gray-600 dark:text-gray-400 text-lg mb-4 max-w-2xl">
                {project.description}
              </p>

              {/* Meta Info */}
              <div className="flex flex-wrap gap-6 text-sm text-gray-500 dark:text-gray-400">
                <div className="flex items-center gap-1">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>{project.estimatedHours} hours estimated</span>
                </div>
                <div className="flex items-center gap-1">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                  <span>{project.milestones.length} milestones</span>
                </div>
                {project.prerequisites.length > 0 && (
                  <div className="flex items-center gap-1">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
                    </svg>
                    <span>{project.prerequisites.length} prerequisites</span>
                  </div>
                )}
              </div>
            </div>

            {/* Action Sidebar */}
            <div className="lg:w-72 flex-shrink-0">
              <Card className="sticky top-24">
                <div className="p-5">
                  {hasStarted ? (
                    <div className="space-y-4">
                      {/* Progress Ring */}
                      <div className="relative w-24 h-24 mx-auto">
                        <svg className="w-full h-full transform -rotate-90">
                          <circle
                            cx="48"
                            cy="48"
                            r="40"
                            stroke="#e5e7eb"
                            strokeWidth="8"
                            fill="none"
                            className="dark:stroke-gray-700"
                          />
                          <circle
                            cx="48"
                            cy="48"
                            r="40"
                            stroke={progress === 100 ? '#22c55e' : '#3b82f6'}
                            strokeWidth="8"
                            fill="none"
                            strokeDasharray={251.2}
                            strokeDashoffset={251.2 * (1 - progress / 100)}
                            strokeLinecap="round"
                            className="transition-all duration-500"
                          />
                        </svg>
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span className="text-2xl font-bold text-gray-900 dark:text-white">
                            {progress}%
                          </span>
                        </div>
                      </div>

                      <div className="text-center">
                        <Badge variant={getStatusColor(currentStatus)} className="text-sm px-3 py-1">
                          {getStatusLabel(currentStatus)}
                        </Badge>
                        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                          {project.learnerProgress?.milestonesCompleted || 0} of {project.learnerProgress?.milestonesTotal || 0} milestones
                        </p>
                      </div>

                      <Button
                        className="w-full"
                        onClick={handleContinueProject}
                        variant={currentStatus === 'completed' || currentStatus === 'approved' ? 'secondary' : 'default'}
                        size="lg"
                      >
                        {currentStatus === 'completed' || currentStatus === 'approved' ? 'View Project' : 'Continue Project'}
                      </Button>
                    </div>
                  ) : (
                    <Button
                      className="w-full"
                      onClick={handleStartProject}
                      disabled={starting}
                      size="lg"
                    >
                      {starting ? 'Starting...' : 'Start Project'}
                    </Button>
                  )}

                  <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-700">
                    <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-2">Technologies</h4>
                    <div className="flex flex-wrap gap-1">
                      {project.technologies.slice(0, 6).map(tech => (
                        <span key={tech} className="px-2 py-0.5 text-xs bg-gray-100 dark:bg-gray-700 rounded text-gray-700 dark:text-gray-300">
                          {tech}
                        </span>
                      ))}
                      {project.technologies.length > 6 && (
                        <span className="px-2 py-0.5 text-xs bg-gray-100 dark:bg-gray-700 rounded text-gray-500 dark:text-gray-400">
                          +{project.technologies.length - 6} more
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </div>
      </header>

      {/* Tabs Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="mb-6">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="milestones">Milestones ({project.milestones.length})</TabsTrigger>
            <TabsTrigger value="requirements">Requirements</TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <div className="p-5">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Learning Objectives</h3>
                  <ul className="space-y-2">
                    {project.learningObjectives.length > 0 ? (
                      project.learningObjectives.map((obj, i) => (
                        <li key={i} className="flex items-start gap-2 text-gray-600 dark:text-gray-400">
                          <svg className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                          <span>{obj}</span>
                        </li>
                      ))
                    ) : (
                      <li className="text-gray-500 dark:text-gray-400 italic">No learning objectives defined</li>
                    )}
                  </ul>
                </div>
              </Card>

              <Card>
                <div className="p-5">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Completion Criteria</h3>
                  <ul className="space-y-2">
                    {project.completionCriteria.length > 0 ? (
                      project.completionCriteria.map((criteria, i) => (
                        <li key={i} className="flex items-start gap-2 text-gray-600 dark:text-gray-400">
                          <svg className="w-5 h-5 text-blue-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          <span>{criteria}</span>
                        </li>
                      ))
                    ) : (
                      <li className="text-gray-500 dark:text-gray-400 italic">No completion criteria defined</li>
                    )}
                  </ul>
                </div>
              </Card>

              <Card className="lg:col-span-2">
                <div className="p-5">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Requirements</h3>
                  <ul className="space-y-2">
                    {project.requirements.length > 0 ? (
                      project.requirements.map((req, i) => (
                        <li key={i} className="flex items-start gap-2 text-gray-600 dark:text-gray-400">
                          <svg className="w-5 h-5 text-orange-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9a2 2 0 01-2 2H7a2 2 0 01-2-2v-2a2 2 0 012-2h2a2 2 0 012 2v2z" />
                          </svg>
                          <span>{req}</span>
                        </li>
                      ))
                    ) : (
                      <li className="text-gray-500 dark:text-gray-400 italic">No specific requirements listed</li>
                    )}
                  </ul>
                </div>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="milestones">
            <div className="space-y-4">
              {project.milestones.length > 0 ? (
                project.milestones.map((milestone, index) => (
                  <MilestoneCard
                    key={milestone.id}
                    milestone={milestone}
                    index={index}
                    isCurrent={project.learnerProgress?.currentMilestoneId === milestone.id}
                  />
                ))
              ) : (
                <Card>
                  <div className="p-8 text-center text-gray-500 dark:text-gray-400">
                    No milestones defined for this project
                  </div>
                </Card>
              )}
            </div>
          </TabsContent>

          <TabsContent value="requirements">
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <div className="p-5">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Prerequisites</h3>
                  <ul className="space-y-2">
                    {project.prerequisites.length > 0 ? (
                      project.prerequisites.map((preq, i) => (
                        <li key={i} className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                          <svg className="w-5 h-5 text-purple-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
                          </svg>
                          <span>{preq}</span>
                        </li>
                      ))
                    ) : (
                      <li className="text-gray-500 dark:text-gray-400 italic">No prerequisites required</li>
                    )}
                  </ul>
                </div>
              </Card>

              <Card>
                <div className="p-5">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Validation Rules</h3>
                  <pre className="bg-gray-100 dark:bg-gray-800 p-4 rounded text-sm text-gray-700 dark:text-gray-300 overflow-auto max-h-96">
                    {JSON.stringify(project.validationRules, null, 2) || '{}'}
                  </pre>
                </div>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

function MilestoneCard({ milestone, index, isCurrent }: { milestone: ProjectMilestone; index: number; isCurrent: boolean }) {
  const completed = milestone.learnerStatus?.completed || false;
  const required = milestone.required;

  return (
    <Card className={cn('flex', isCurrent && 'ring-2 ring-blue-500 dark:ring-blue-500/50')}>
      <div className="p-5 flex items-start gap-4">
        {/* Status Indicator */}
        <div className="flex-shrink-0 w-12 h-12 flex items-center justify-center">
          <div className={cn(
            'w-8 h-8 rounded-full flex items-center justify-center',
            completed ? 'bg-green-500' : required ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400' : 'bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400'
          )}>
            {completed ? (
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
              </svg>
            ) : (
              <span className="font-bold text-sm">{index + 1}</span>
            )}
          </div>
        </div>

        {/* Milestone Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <h4 className="font-semibold text-gray-900 dark:text-white">{milestone.title}</h4>
                {required && (
                  <Badge variant="blue" className="text-xs">Required</Badge>
                )}
                {!required && (
                  <Badge variant="gray" className="text-xs">Optional</Badge>
                )}
                {isCurrent && (
                  <Badge variant="green" className="text-xs">Current</Badge>
                )}
              </div>
              <p className="text-gray-600 dark:text-gray-400">{milestone.description}</p>
            </div>

            {milestone.learnerStatus?.completedAt && (
              <div className="text-right text-sm text-gray-500 dark:text-gray-400">
                Completed: {new Date(milestone.learnerStatus.completedAt).toLocaleDateString()}
              </div>
            )}
          </div>

          {milestone.requirements.length > 0 && (
            <div className="mt-3 ml-12 border-l-2 border-gray-200 dark:border-gray-700 pl-3">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">Requirements:</p>
              <ul className="space-y-1">
                {milestone.requirements.map((req, i) => (
                  <li key={i} className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                    <svg className={cn('w-4 h-4 flex-shrink-0', completed ? 'text-green-500' : 'text-gray-400')}
                         fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={completed ? "M5 13l4 4L19 7" : "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"} />
                    </svg>
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {milestone.learnerStatus?.evidence && (
            <div className="mt-3 ml-12 pl-3">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Evidence:</p>
              <p className="text-sm text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-800 p-2 rounded">{milestone.learnerStatus.evidence}</p>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}