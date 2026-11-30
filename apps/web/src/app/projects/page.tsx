/**
 * Phase 8: Projects & Portfolio
 * Projects Catalogue Page - /projects
 * Server-side rendered with database integration
 */

import { Metadata } from 'next';
import { cookies } from 'next/headers';

import { createServerClient } from '@/lib/server/supabase-server';

import ProjectCatalogueClient from './ProjectCatalogueClient';

export const metadata: Metadata = {
  title: 'Projects | Atlas',
  description: 'Browse hands-on engineering projects to build real-world skills',
};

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

async function getProjects(): Promise<ProjectCatalogueItem[]> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const { data: { user } } = await supabase.auth.getUser();
  const isAdminOrInstructor = user ? await checkAdminOrInstructor(supabase, user.id) : false;

  let query = supabase
    .from('projects')
    .select(`
      id,
      slug,
      title,
      description,
      domain_slug,
      difficulty,
      estimated_hours,
      technologies,
      prerequisites,
      published,
      status,
      created_by,
      created_at,
      updated_at,
      project_milestones!project_id (id, title, required, position)
    `);

  if (!isAdminOrInstructor) {
    query = query.eq('published', true).eq('status', 'published');
  }

  query = query.order('created_at', { ascending: false });

  const { data: projects, error } = await query;

  if (error) {
    console.error('Error fetching projects:', error);
    return [];
  }

  // Get learner progress for authenticated users
  const learnerProgressMap: Record<string, any> = {};
  if (user) {
    const projectIds = projects?.map((p: any) => p.id) || [];
    if (projectIds.length > 0) {
      const { data: learnerProjects } = await supabase
        .from('learner_projects')
        .select(`
          id,
          project_id,
          status,
          started_at,
          last_activity_at,
          submission_count
        `)
        .eq('user_id', user.id)
        .in('project_id', projectIds);

      if (learnerProjects) {
        for (const lp of learnerProjects) {
          const { data: userMilestones } = await supabase
            .from('project_milestones')
            .select('id, completed')
            .eq('project_id', lp.project_id)
            .eq('user_id', user.id);

          const projectMilestones = projects?.find((p: any) => p.id === lp.project_id)?.project_milestones || [];
          const requiredMilestones = projectMilestones.filter((m: any) => m.required);
          const completedRequired = userMilestones?.filter((m: any) => m.completed && requiredMilestones.some((rm: any) => rm.id === m.id)).length || 0;
          const totalRequired = requiredMilestones.length;

          learnerProgressMap[lp.project_id] = {
            learnerProjectId: lp.id,
            status: lp.status,
            milestonesCompleted: completedRequired,
            milestonesTotal: totalRequired,
            milestoneProgress: totalRequired > 0 ? Math.round((completedRequired / totalRequired) * 100) : 0,
            lastActivityAt: lp.last_activity_at,
            submissionCount: lp.submission_count,
          };
        }
      }
    }
  }

  return (projects || []).map((project: any) => ({
    id: project.id,
    slug: project.slug,
    title: project.title,
    description: project.description,
    domain: project.domain_slug,
    difficulty: project.difficulty,
    estimatedHours: project.estimated_hours,
    technologies: project.technologies || [],
    prerequisites: project.prerequisites || [],
    published: project.published,
    status: project.status,
    createdBy: project.created_by,
    createdAt: project.created_at,
    updatedAt: project.updated_at,
    milestones: project.project_milestones?.map((m: any) => ({
      id: m.id,
      title: m.title,
      required: m.required,
      position: m.position,
    })) || [],
    learnerProgress: learnerProgressMap[project.id],
  }));
}

async function checkAdminOrInstructor(supabase: any, userId: string): Promise<boolean> {
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .single();
  return profile?.role === 'admin' || profile?.role === 'instructor';
}

export default async function ProjectsPage() {
  const projects = await getProjects();

  return (
    <ProjectCatalogueClient initialProjects={projects} />
  );
}