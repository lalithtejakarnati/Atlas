/**
 * Phase 8: Projects & Portfolio
 * Portfolio Page - /portfolio
 * User's portfolio management with CRUD operations
 */

import { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { createServerClient } from '@/lib/server/supabase-server';

import PortfolioClient from './PortfolioClient';

export const metadata: Metadata = {
  title: 'My Portfolio | Atlas',
  description: 'Manage and showcase your completed projects',
};

async function getPortfolioData() {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  // Get portfolio projects
  const { data: portfolioProjects } = await supabase
    .from('portfolio_projects')
    .select(`
      *,
      projects!left (id, slug, title, domain_slug, difficulty, technologies),
      learner_projects!left (id, status, completed_at, score)
    `)
    .eq('user_id', user.id)
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: false });

  // Get user profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('display_name, bio, avatar_url')
    .eq('id', user.id)
    .single();

  // Get learning preferences for visibility
  const { data: preferences } = await supabase
    .from('learning_preferences')
    .select('portfolio_visibility')
    .eq('user_id', user.id)
    .single();

  // Get competencies for skills
  const { data: competencies } = await supabase
    .from('competency_records')
    .select('domain, competency, evidence, last_updated')
    .eq('user_id', user.id)
    .in('competency', ['developing', 'demonstrated']);

  // Build skills from competencies
  const skillsMap = new Map();
  if (competencies) {
    for (const c of competencies) {
      const domain = c.domain;
      if (!skillsMap.has(domain)) {
        skillsMap.set(domain, {
          name: domain.charAt(0).toUpperCase() + domain.slice(1).replace('-', ' '),
          domain,
          level: c.competency,
          evidenceCount: 0,
          projects: [],
          lastDemonstrated: c.last_updated,
        });
      }
      const skill = skillsMap.get(domain);
      skill.evidenceCount += c.evidence?.length || 0;
      if (new Date(c.last_updated) > new Date(skill.lastDemonstrated)) {
        skill.lastDemonstrated = c.last_updated;
      }
      const levelOrder = ['not-assessed', 'needs-practice', 'developing', 'demonstrated'];
      if (levelOrder.indexOf(c.competency) > levelOrder.indexOf(skill.level)) {
        skill.level = c.competency;
      }
    }
  }

  return {
    user: {
      id: user.id,
      displayName: profile?.display_name,
      bio: profile?.bio,
      avatarUrl: profile?.avatar_url,
      portfolioVisibility: preferences?.portfolio_visibility || 'public',
    },
    portfolioProjects: (portfolioProjects || []).map((pp: any) => ({
      id: pp.id,
      projectId: pp.project_id,
      learnerProjectId: pp.learner_project_id,
      title: pp.title,
      slug: pp.slug,
      description: pp.description,
      githubUrl: pp.github_url,
      liveUrl: pp.live_url,
      visibility: pp.visibility,
      featured: pp.featured,
      displayOrder: pp.display_order,
      tags: pp.tags || [],
      createdAt: pp.created_at,
      updatedAt: pp.updated_at,
      project: pp.projects ? {
        id: pp.projects.id,
        slug: pp.projects.slug,
        title: pp.projects.title,
        domain: pp.projects.domain_slug,
        difficulty: pp.projects.difficulty,
        technologies: pp.projects.technologies || [],
      } : null,
      learnerProject: pp.learner_projects ? {
        id: pp.learner_projects.id,
        status: pp.learner_projects.status,
        completedAt: pp.learner_projects.completed_at,
        score: pp.learner_projects.score,
      } : null,
    })),
    skills: Array.from(skillsMap.values()),
  };
}

export default async function PortfolioPage() {
  const data = await getPortfolioData();

  if (!data) {
    redirect('/login');
  }

  return <PortfolioClient initialData={data} />;
}