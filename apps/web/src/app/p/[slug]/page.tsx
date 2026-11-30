/**
 * Phase 8: Projects & Portfolio
 * Public Portfolio Page - /p/[slug]
 * Publicly accessible portfolio view
 */

import { Metadata } from 'next';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';

import { createServerClient } from '@/lib/server/supabase-server';

import PublicPortfolioClient from './PublicPortfolioClient';

interface PublicPortfolioPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PublicPortfolioPageProps): Promise<Metadata> {
  const { slug } = await params;
  const portfolio = await getPublicPortfolio(slug);

  if (!portfolio) {
    return { title: 'Portfolio Not Found | Atlas' };
  }

  return {
    title: `${portfolio.displayName}'s Portfolio | Atlas`,
    description: portfolio.bio || `View ${portfolio.displayName}'s engineering portfolio`,
    openGraph: {
      title: `${portfolio.displayName}'s Portfolio`,
      description: portfolio.bio || `View ${portfolio.displayName}'s engineering portfolio`,
      type: 'profile',
    },
  };
}

async function getPublicPortfolio(slug: string) {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  // Find user by ID or portfolio slug
  const { data: profile } = await supabase
    .from('profiles')
    .select('id, display_name, bio, avatar_url')
    .or(`id.eq.${slug},portfolio_slug.eq.${slug}`)
    .single();

  if (!profile) {
    return null;
  }

  // Check portfolio visibility
  const { data: preferences } = await supabase
    .from('learning_preferences')
    .select('portfolio_visibility')
    .eq('user_id', profile.id)
    .single();

  const portfolioVisibility = preferences?.portfolio_visibility || 'public';

  if (portfolioVisibility === 'private') {
    return null;
  }

  // Get portfolio projects
  let projectQuery = supabase
    .from('portfolio_projects')
    .select(`
      *,
      projects!left (id, slug, title, domain_slug, difficulty, technologies),
      learner_projects!left (id, status, completed_at, score)
    `)
    .eq('user_id', profile.id)
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: false });

  if (portfolioVisibility === 'public') {
    projectQuery = projectQuery.in('visibility', ['public', 'unlisted']);
  } else if (portfolioVisibility === 'unlisted') {
    projectQuery = projectQuery.eq('visibility', 'unlisted');
  }

  const { data: portfolioProjects } = await projectQuery;

  // Get skills from competencies
  const { data: competencies } = await supabase
    .from('competency_records')
    .select('domain, competency, evidence, last_updated')
    .eq('user_id', profile.id)
    .in('competency', ['developing', 'demonstrated']);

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
    userId: profile.id,
    slug,
    displayName: profile.display_name,
    bio: profile.bio,
    avatarUrl: profile.avatar_url,
    visibility: portfolioVisibility,
    projects: (portfolioProjects || []).map((pp: any) => ({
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

export default async function PublicPortfolioPage({ params }: PublicPortfolioPageProps) {
  const { slug } = await params;
  const portfolio = await getPublicPortfolio(slug);

  if (!portfolio) {
    notFound();
  }

  return <PublicPortfolioClient portfolio={portfolio} />;
}