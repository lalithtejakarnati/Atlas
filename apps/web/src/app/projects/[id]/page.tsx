/**
 * Phase 8: Projects & Portfolio
 * Project Detail Page - /projects/[id]
 * Server-side rendered with full project data
 */

import { Metadata } from 'next';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';

import { createServerClient } from '@/lib/server/supabase-server';

import ProjectDetailClient from './ProjectDetailClient';

interface ProjectDetailProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: ProjectDetailProps): Promise<Metadata> {
  const { id } = await params;
  const project = await getProjectDetail(id);

  if (!project) {
    return { title: 'Project Not Found | Atlas' };
  }

  return {
    title: `${project.title} | Atlas`,
    description: project.description,
  };
}

async function getProjectDetail(id: string) {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const { data: { user } } = await supabase.auth.getUser();
  const isAdminOrInstructor = user ? await checkAdminOrInstructor(supabase, user.id) : false;

  let query = supabase
    .from('projects')
    .select(`
      *,
      project_milestones (
        id,
        project_id,
        title,
        description,
        requirements,
        position,
        required,
        due_date,
        created_at,
        updated_at,
        created_by
      )
    `)
    .eq('id', id);

  if (!isAdminOrInstructor) {
    query = query.eq('published', true).eq('status', 'published');
  }

  const { data: project, error } = await query.single();

  if (error || !project) {
    return null;
  }

  // Get learner progress if authenticated
  let learnerProgress = null;
  let learnerProject = null;
  let learnerMilestones: any[] = [];

  if (user) {
    const { data: lp } = await supabase
      .from('learner_projects')
      .select('*')
      .eq('user_id', user.id)
      .eq('project_id', id)
      .single();

    learnerProject = lp;

    if (lp) {
      const { data: userMilestones } = await supabase
        .from('project_milestones')
        .select('id, completed, completed_at, evidence')
        .eq('project_id', id)
        .eq('user_id', user.id);

      learnerMilestones = userMilestones || [];

      const requiredMilestones = project.project_milestones?.filter((m: any) => m.required) || [];
      const completedRequired = learnerMilestones.filter((m: any) => m.completed && requiredMilestones.some((rm: any) => rm.id === m.id)).length;
      const totalRequired = requiredMilestones.length;

      learnerProgress = {
        learnerProjectId: lp.id,
        status: lp.status,
        milestonesCompleted: completedRequired,
        milestonesTotal: totalRequired,
        milestoneProgress: totalRequired > 0 ? Math.round((completedRequired / totalRequired) * 100) : 0,
        lastActivityAt: lp.last_activity_at,
        submissionCount: lp.submission_count,
        currentMilestoneId: lp.current_milestone_id,
      };
    }
  }

  return {
    id: project.id,
    slug: project.slug,
    title: project.title,
    description: project.description,
    domain: project.domain_slug,
    difficulty: project.difficulty,
    estimatedHours: project.estimated_hours,
    learningObjectives: project.learning_objectives || [],
    requirements: project.requirements || [],
    completionCriteria: project.completion_criteria || [],
    validationRules: project.validation_rules || {},
    starterFiles: project.starter_files || {},
    technologies: project.technologies || [],
    prerequisites: project.prerequisites || [],
    published: project.published,
    status: project.status,
    createdBy: project.created_by,
    createdAt: project.created_at,
    updatedAt: project.updated_at,
    milestones: project.project_milestones?.map((m: any) => ({
      id: m.id,
      projectId: m.project_id,
      title: m.title,
      description: m.description,
      requirements: m.requirements || [],
      position: m.position,
      required: m.required,
      dueDate: m.due_date,
      createdAt: m.created_at,
      updatedAt: m.updated_at,
      learnerStatus: learnerMilestones.find((lm: any) => lm.id === m.id) ? {
        completed: learnerMilestones.find((lm: any) => lm.id === m.id)?.completed,
        completedAt: learnerMilestones.find((lm: any) => lm.id === m.id)?.completed_at,
        evidence: learnerMilestones.find((lm: any) => lm.id === m.id)?.evidence,
      } : undefined,
    })) || [],
    learnerProgress: learnerProgress || undefined,
    learnerProject: learnerProject ? {
      id: learnerProject.id,
      status: learnerProject.status,
      startedAt: learnerProject.started_at,
      lastActivityAt: learnerProject.last_activity_at,
      completedAt: learnerProject.completed_at,
      submittedAt: learnerProject.submitted_at,
      submissionCount: learnerProject.submission_count,
      currentMilestoneId: learnerProject.current_milestone_id,
    } : undefined,
  };
}

async function checkAdminOrInstructor(supabase: any, userId: string): Promise<boolean> {
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .single();
  return profile?.role === 'admin' || profile?.role === 'instructor';
}

export default async function ProjectDetailPage({ params }: ProjectDetailProps) {
  const { id } = await params;
  const project = await getProjectDetail(id);

  if (!project) {
    notFound();
  }

  return <ProjectDetailClient initialProject={project} />;
}