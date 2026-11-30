/**
 * Phase 8: Projects & Portfolio
 * Public Portfolio Client Component
 * Read-only public portfolio view with share functionality
 */

'use client';

import { Badge } from '@atlas/ui';
import { Button } from '@atlas/ui';
import { Card } from '@atlas/ui';
import {
  ExternalLink, Github, Globe, Star, Share2, Copy, Check,
  Mail, Linkedin, Twitter, Download
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { Domains } from '@/lib/domains';
import { cn } from '@/lib/utils';

interface PublicPortfolio {
  userId: string;
  slug: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  visibility: 'private' | 'public' | 'unlisted';
  projects: PortfolioProject[];
  skills: Skill[];
}

interface PortfolioProject {
  id: string;
  projectId: string | null;
  learnerProjectId: string | null;
  title: string;
  slug: string;
  description: string;
  githubUrl: string | null;
  liveUrl: string | null;
  visibility: 'private' | 'public' | 'unlisted';
  featured: boolean;
  displayOrder: number;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  project: {
    id: string;
    slug: string;
    title: string;
    domain: string;
    difficulty: string;
    technologies: string[];
  } | null;
  learnerProject: {
    id: string;
    status: string;
    completedAt: string | null;
    score: number | null;
  } | null;
}

interface Skill {
  name: string;
  domain: string;
  level: 'not-assessed' | 'needs-practice' | 'developing' | 'demonstrated';
  evidenceCount: number;
  projects: string[];
  lastDemonstrated: string;
}

interface PublicPortfolioClientProps {
  portfolio: PublicPortfolio;
}

export default function PublicPortfolioClient({ portfolio }: PublicPortfolioClientProps) {
  const [copied, setCopied] = useState<string | null>(null);
  const [shareUrl] = useState(() => typeof window !== 'undefined' ? window.location.href : '');

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'beginner': return 'green';
      case 'intermediate': return 'yellow';
      case 'advanced': return 'red';
      default: return 'gray';
    }
  };

  const getLevelColor = (level: string) => {
    switch (level) {
      case 'demonstrated': return 'green';
      case 'developing': return 'blue';
      case 'needs-practice': return 'yellow';
      default: return 'gray';
    }
  };

  const getLevelLabel = (level: string) => {
    return level.charAt(0).toUpperCase() + level.slice(1).replace('-', ' ');
  };

  async function copyToClipboard(text: string, label: string) {
    await navigator.clipboard.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(null), 2000);
  }

  async function sharePortfolio() {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${portfolio.displayName}'s Portfolio`,
          text: portfolio.bio || `Check out ${portfolio.displayName}'s engineering portfolio`,
          url: shareUrl,
        });
      } catch (err) {
        if (err instanceof Error && err.name !== 'AbortError') {
          copyToClipboard(shareUrl, 'Link copied!');
        }
      }
    } else {
      copyToClipboard(shareUrl, 'Link copied!');
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="flex items-center gap-6">
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white text-3xl font-bold flex-shrink-0">
                {portfolio.displayName?.charAt(0).toUpperCase() || 'U'}
              </div>
              <div>
                <div className="flex items-center gap-3">
                  <h1 className="text-3xl font-bold text-gray-900 dark:text-white">{portfolio.displayName}</h1>
                  <span className="px-2 py-1 text-xs font-medium rounded-full bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400">
                    {portfolio.visibility === 'public' ? 'Public' : 'Unlisted'}
                  </span>
                </div>
                {portfolio.bio && (
                  <p className="mt-2 text-gray-600 dark:text-gray-400 max-w-2xl">{portfolio.bio}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Button variant="outline" onClick={sharePortfolio} className="gap-2">
                <Share2 className="w-4 h-4" />
                Share
              </Button>
              <Button variant="ghost" onClick={() => copyToClipboard(shareUrl, 'Link copied!')} className="gap-2">
                <Copy className="w-4 h-4" />
                {copied === 'Link copied!' ? <Check className="w-4 h-4 text-green-500" /> : 'Copy Link'}
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Featured Projects */}
        {portfolio.projects.filter(p => p.featured).length > 0 && (
          <section className="mb-12">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Featured Projects</h2>
              <span className="text-sm text-gray-500 dark:text-gray-400">
                {portfolio.projects.filter(p => p.featured).length} project{portfolio.projects.filter(p => p.featured).length !== 1 ? 's' : ''}
              </span>
            </div>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {portfolio.projects.filter(p => p.featured).map(project => (
                <PublicProjectCard key={project.id} project={project} />
              ))}
            </div>
          </section>
        )}

        {/* All Projects */}
        {portfolio.projects.length > 0 && (
          <section className="mb-12">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">All Projects</h2>
              <span className="text-sm text-gray-500 dark:text-gray-400">
                {portfolio.projects.length} project{portfolio.projects.length !== 1 ? 's' : ''}
              </span>
            </div>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {portfolio.projects.filter(p => !p.featured).map(project => (
                <PublicProjectCard key={project.id} project={project} />
              ))}
            </div>
          </section>
        )}

        {portfolio.projects.length === 0 && (
          <div className="text-center py-16">
            <svg className="mx-auto h-16 w-16 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2M7 7h10" />
            </svg>
            <h3 className="mt-4 text-lg font-medium text-gray-900 dark:text-white">No projects yet</h3>
            <p className="mt-2 text-gray-500 dark:text-gray-400">This portfolio is empty</p>
          </div>
        )}

        {/* Skills */}
        {portfolio.skills.length > 0 && (
          <section className="mb-12">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">Skills</h2>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {portfolio.skills.map(skill => (
                <Card key={skill.domain} className="h-full">
                  <div className="p-5">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h3 className="font-semibold text-gray-900 dark:text-white">{skill.name}</h3>
                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{skill.domain}</p>
                      </div>
                      <Badge variant={getLevelColor(skill.level)}>
                        {getLevelLabel(skill.level)}
                      </Badge>
                    </div>
                    <div className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
                      <div className="flex justify-between">
                        <span>Evidence</span>
                        <span className="font-medium">{skill.evidenceCount}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Projects</span>
                        <span className="font-medium">{skill.projects.length}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Last demonstrated</span>
                        <span className="font-medium">{new Date(skill.lastDemonstrated).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </section>
        )}

        {/* Footer */}
        <footer className="border-t border-gray-200 dark:border-gray-700 pt-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Built with <span className="text-red-500">♥</span> on Atlas
            </p>
            <div className="flex items-center gap-4">
              <a href="https://github.com" target="_blank" rel="noopener noreferrer" className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                <Github className="w-5 h-5" />
              </a>
              <a href="https://linkedin.com" target="_blank" rel="noopener noreferrer" className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                <Linkedin className="w-5 h-5" />
              </a>
              <a href="https://twitter.com" target="_blank" rel="noopener noreferrer" className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                <Twitter className="w-5 h-5" />
              </a>
              <a href="mailto:" className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                <Mail className="w-5 h-5" />
              </a>
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}

function PublicProjectCard({ project }: { project: PortfolioProject }) {
  const domainInfo = project.project ? Domains[project.project.domain as keyof typeof Domains] : null;

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'beginner': return 'green';
      case 'intermediate': return 'yellow';
      case 'advanced': return 'red';
      default: return 'gray';
    }
  };

  return (
    <Card className={cn('h-full flex flex-col', project.featured && 'ring-2 ring-yellow-500/50')}>
      {project.featured && (
        <div className="absolute top-3 right-3 z-10">
          <Star className="w-5 h-5 text-yellow-500" />
        </div>
      )}
      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1">
            <h3 className="font-semibold text-gray-900 dark:text-white mb-1">{project.title}</h3>
            <p className="text-gray-600 dark:text-gray-400 text-sm line-clamp-2">{project.description}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 mb-4">
          {domainInfo && (
            <Badge variant="gray" className="gap-1">
              {domainInfo.icon} {domainInfo.name}
            </Badge>
          )}
          {project.project && (
            <Badge variant={getDifficultyColor(project.project.difficulty)}>{project.project.difficulty}</Badge>
          )}
          {project.tags.slice(0, 3).map(tag => (
            <Badge key={tag} variant="gray" className="text-xs">{tag}</Badge>
          ))}
          {project.tags.length > 3 && (
            <Badge variant="gray" className="text-xs">+{project.tags.length - 3}</Badge>
          )}
        </div>

        <div className="mt-auto pt-4 border-t border-gray-100 dark:border-gray-700">
          <div className="flex flex-wrap gap-2">
            {project.githubUrl && (
              <a href={project.githubUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300">
                <Github className="w-4 h-4" />
                <span>Code</span>
              </a>
            )}
            {project.liveUrl && (
              <a href={project.liveUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300">
                <Globe className="w-4 h-4" />
                <span>Demo</span>
              </a>
            )}
            {project.project && (
              <Link href={`/projects/${project.project.id}`} className="flex items-center gap-1 text-sm text-blue-600 dark:text-blue-400 hover:underline">
                <ExternalLink className="w-4 h-4" />
                <span>View Project</span>
              </Link>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}