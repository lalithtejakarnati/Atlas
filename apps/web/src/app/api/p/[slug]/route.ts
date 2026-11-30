/**
 * Phase 8: Projects & Portfolio
 * GET /api/p/[slug] - Public portfolio view (no auth required)
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { slug } = await params;

    // Get user by portfolio slug (we'll use the user's ID as slug or a custom field)
    // For now, assume slug is the user ID or we need a profile lookup
    // Let's check if there's a profile with this slug or use the user ID directly

    let userId = slug;

    // Try to find user by a portfolio slug field if we add one, or use the slug as user ID
    const { data: profile } = await supabase
      .from('profiles')
      .select('id, display_name, bio, avatar_url')
      .or(`id.eq.${slug},portfolio_slug.eq.${slug}`)
      .single();

    if (!profile) {
      return NextResponse.json({ error: 'Portfolio not found' }, { status: 404 });
    }

    userId = profile.id;

    // Get user's learning preferences for portfolio visibility
    const { data: preferences } = await supabase
      .from('learning_preferences')
      .select('portfolio_visibility')
      .eq('user_id', userId)
      .single();

    const portfolioVisibility = preferences?.portfolio_visibility || 'public';

    // Check if portfolio is public
    if (portfolioVisibility === 'private') {
      return NextResponse.json({ error: 'Portfolio is private' }, { status: 404 });
    }

    // Get portfolio projects with visibility filter
    let projectQuery = supabase
      .from('portfolio_projects')
      .select(`
        *,
        projects!left (id, slug, title, domain_slug, difficulty, technologies),
        learner_projects!left (id, status, completed_at, score)
      `)
      .eq('user_id', userId)
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: false });

    // For unlisted, only show if accessing via direct link (we can't easily check referrer)
    // For public, show all public and unlisted
    if (portfolioVisibility === 'public') {
      projectQuery = projectQuery.in('visibility', ['public', 'unlisted']);
    } else if (portfolioVisibility === 'unlisted') {
      projectQuery = projectQuery.eq('visibility', 'unlisted');
    }

    const { data: portfolioProjects, error: projectsError } = await projectQuery;

    if (projectsError) {
      console.error('Error fetching portfolio projects:', projectsError);
      return NextResponse.json({ error: 'Failed to fetch portfolio' }, { status: 500 });
    }

    // Get portfolio skills (based on competencies from completed projects)
    const { data: competencies } = await supabase
      .from('competency_records')
      .select(`
        domain,
        competency,
        evidence,
        last_updated,
        projects!inner (domain_slug)
      `)
      .eq('user_id', userId)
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
        if (c.projects) {
          skill.projects.push(c.projects.id);
        }
        if (new Date(c.last_updated) > new Date(skill.lastDemonstrated)) {
          skill.lastDemonstrated = c.last_updated;
        }
        // Upgrade level if any competency is higher
        const levelOrder = ['not-assessed', 'needs-practice', 'developing', 'demonstrated'];
        if (levelOrder.indexOf(c.competency) > levelOrder.indexOf(skill.level)) {
          skill.level = c.competency;
        }
      }
    }

    const transformedProjects = (portfolioProjects || []).map((pp: any) => ({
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
    }));

    const transformedSkills = Array.from(skillsMap.values()).map(s => ({
      id: s.domain,
      name: s.name,
      domain: s.domain,
      level: s.level,
      evidenceCount: s.evidenceCount,
      projects: s.projects,
      lastDemonstrated: s.lastDemonstrated,
    }));

    return NextResponse.json({
      portfolio: {
        userId: profile.id,
        displayName: profile.display_name,
        bio: profile.bio,
        avatarUrl: profile.avatar_url,
        projects: transformedProjects,
        skills: transformedSkills,
        visibility: portfolioVisibility,
        updatedAt: new Date().toISOString(), // Could track actual last update
      }
    });
  } catch (error) {
    console.error('GET /api/p/[slug] error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}