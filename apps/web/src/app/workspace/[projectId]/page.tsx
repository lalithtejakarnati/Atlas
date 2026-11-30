/**
 * Phase 8: Projects & Portfolio
 * Project Workspace Page - /workspace/[projectId]
 * Server-side rendered with learner project verification
 */

import { Metadata } from 'next';
import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';

import { createServerClient } from '@/lib/server/supabase-server';

import WorkspaceClient from './WorkspaceClient';

interface WorkspacePageProps {
  params: Promise<{ projectId: string }>;
}

export async function generateMetadata({ params }: WorkspacePageProps): Promise<Metadata> {
  const { projectId } = await params;
  const project = await getWorkspaceData(projectId);

  if (!project) {
    return { title: 'Workspace | Atlas' };
  }

  return {
    title: `Workspace: ${project.project.title} | Atlas`,
    description: project.project.description,
  };
}

async function getWorkspaceData(projectId: string) {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  // Verify learner project exists
  const { data: learnerProject, error: lpError } = await supabase
    .from('learner_projects')
    .select(`
      *,
      projects!inner (
        id,
        slug,
        title,
        description,
        domain_slug,
        difficulty,
        estimated_hours,
        learning_objectives,
        requirements,
        completion_criteria,
        validation_rules,
        starter_files,
        technologies,
        prerequisites,
        project_milestones (
          id,
          title,
          description,
          requirements,
          position,
          required,
          due_date
        )
      )
    `)
    .eq('user_id', user.id)
    .eq('project_id', projectId)
    .single();

  if (lpError || !learnerProject) {
    return null;
  }

  // Get project files
  const { data: files } = await supabase
    .from('project_files')
    .select('id, path, content, language, size_bytes, created_at, updated_at')
    .eq('project_id', learnerProject.projects.id)
    .eq('user_id', user.id)
    .order('path', { ascending: true });

  // Get milestone completions (user-specific milestones)
  const { data: userMilestones } = await supabase
    .from('project_milestones')
    .select('id, position, completed, completed_at, evidence')
    .eq('project_id', projectId)
    .eq('user_id', user.id);

  // Map by position since user-specific milestones have different IDs than project-level ones
  const completionMap = new Map(
    (userMilestones || []).map((m: any) => [m.position, { completed: m.completed, completedAt: m.completed_at, evidence: m.evidence }])
  );

  return {
    learnerProject: {
      id: learnerProject.id,
      status: learnerProject.status,
      startedAt: learnerProject.started_at,
      lastActivityAt: learnerProject.last_activity_at,
      completedAt: learnerProject.completed_at,
      submittedAt: learnerProject.submitted_at,
      submissionCount: learnerProject.submission_count,
      currentMilestoneId: learnerProject.current_milestone_id,
    },
    project: {
      id: learnerProject.projects.id,
      slug: learnerProject.projects.slug,
      title: learnerProject.projects.title,
      description: learnerProject.projects.description,
      domain: learnerProject.projects.domain_slug,
      difficulty: learnerProject.projects.difficulty,
      estimatedHours: learnerProject.projects.estimated_hours,
      learningObjectives: learnerProject.projects.learning_objectives || [],
      requirements: learnerProject.projects.requirements || [],
      completionCriteria: learnerProject.projects.completion_criteria || [],
      validationRules: learnerProject.projects.validation_rules || {},
      starterFiles: learnerProject.projects.starter_files || {},
      technologies: learnerProject.projects.technologies || [],
      prerequisites: learnerProject.projects.prerequisites || [],
      milestones: learnerProject.projects.project_milestones?.map((m: any) => ({
        id: m.id,
        title: m.title,
        description: m.description,
        requirements: m.requirements || [],
        position: m.position,
        required: m.required,
        dueDate: m.due_date,
        learnerStatus: completionMap.get(m.position),
      })) || [],
    },
    files: (files || []).map((f: any) => ({
      id: f.id,
      path: f.path,
      content: f.content,
      language: f.language,
      sizeBytes: f.size_bytes,
      createdAt: f.created_at,
      updatedAt: f.updated_at,
    })),
  };
}

export default async function WorkspacePage({ params }: WorkspacePageProps) {
  const { projectId } = await params;
  const data = await getWorkspaceData(projectId);

  if (!data) {
    notFound();
  }

  return <WorkspaceClient initialData={data} />;
}