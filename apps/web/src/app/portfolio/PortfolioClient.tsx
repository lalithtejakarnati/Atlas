/**
 * Phase 8: Projects & Portfolio
 * Portfolio Client Component
 * User's portfolio management with drag-and-drop, edit, delete
 */

'use client';

import { Badge } from '@atlas/ui';
import { Button } from '@atlas/ui';
import { Card } from '@atlas/ui';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@atlas/ui';
import { Input } from '@atlas/ui';
import { Modal } from '@atlas/ui';
import { Select } from '@atlas/ui';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@atlas/ui';
import { Textarea } from '@atlas/ui';
import {
  Plus, Edit, Trash2, Eye, ExternalLink, Github, Globe,
  Star, Tag, Settings, GripVertical, ChevronUp, ChevronDown,
  Lock, Unlock, Share2, Copy, Check
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Domains } from '@/lib/domains';
import { cn } from '@/lib/utils';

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

interface UserProfile {
  id: string;
  displayName: string | null;
  bio: string | null;
  avatarUrl: string | null;
  portfolioVisibility: 'private' | 'public' | 'unlisted';
}

interface Skill {
  name: string;
  domain: string;
  level: 'not-assessed' | 'needs-practice' | 'developing' | 'demonstrated';
  evidenceCount: number;
  projects: string[];
  lastDemonstrated: string;
}

interface PortfolioClientProps {
  initialData: {
    user: UserProfile;
    portfolioProjects: PortfolioProject[];
    skills: Skill[];
  };
}

export default function PortfolioClient({ initialData }: PortfolioClientProps) {
  const [user, setUser] = useState(initialData.user);
  const [projects, setProjects] = useState(initialData.portfolioProjects);
  const [skills] = useState(initialData.skills);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingProject, setEditingProject] = useState<PortfolioProject | null>(null);
  const [editVisibility, setEditVisibilityState] = useState<'private' | 'public' | 'unlisted'>('public');
  const [deletingProject, setDeletingProject] = useState<PortfolioProject | null>(null);

  const setEditVisibility = (value: string) => {
    setEditVisibilityState(value as 'private' | 'public' | 'unlisted');
  };
  const [visibilityLoading, setVisibilityLoading] = useState<string | null>(null);
  const router = useRouter();

  const getVisibilityIcon = (visibility: string) => {
    switch (visibility) {
      case 'public': return <Globe className="w-4 h-4" />;
      case 'unlisted': return <Share2 className="w-4 h-4" />;
      case 'private': return <Lock className="w-4 h-4" />;
      default: return <Lock className="w-4 h-4" />;
    }
  };

  const getVisibilityLabel = (visibility: string) => {
    switch (visibility) {
      case 'public': return 'Public';
      case 'unlisted': return 'Unlisted';
      case 'private': return 'Private';
      default: return 'Private';
    }
  };

  const getVisibilityColor = (visibility: string) => {
    switch (visibility) {
      case 'public': return 'green';
      case 'unlisted': return 'blue';
      case 'private': return 'gray';
      default: return 'gray';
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

  const getLevelColor = (level: string) => {
    switch (level) {
      case 'demonstrated': return 'green';
      case 'developing': return 'blue';
      case 'needs-practice': return 'yellow';
      default: return 'gray';
    }
  };

  async function handleAddProject(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const title = formData.get('title') as string;
    const description = formData.get('description') as string;
    const githubUrl = formData.get('githubUrl') as string;
    const liveUrl = formData.get('liveUrl') as string;
    const visibility = formData.get('visibility') as 'private' | 'public' | 'unlisted';
    const tags = (formData.get('tags') as string).split(',').map(t => t.trim()).filter(Boolean);

    try {
      const response = await fetch('/api/portfolio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description, githubUrl, liveUrl, visibility, tags }),
      });

      const data = await response.json();
      if (response.ok) {
        setShowAddModal(false);
        router.refresh();
      } else {
        alert(data.error || 'Failed to add project');
      }
    } catch (error) {
      alert('Failed to add project');
    }
  }

  async function handleUpdateProject(projectId: string, updates: Partial<PortfolioProject>) {
    try {
      const response = await fetch(`/api/portfolio/${projectId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });

      if (response.ok) {
        router.refresh();
      } else {
        alert('Failed to update project');
      }
    } catch (error) {
      alert('Failed to update project');
    }
  }

  async function handleDeleteProject(projectId: string) {
    if (!confirm('Are you sure you want to remove this project from your portfolio?')) return;

    try {
      const response = await fetch(`/api/portfolio/${projectId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        router.refresh();
      } else {
        alert('Failed to delete project');
      }
    } catch (error) {
      alert('Failed to delete project');
    }
  }

  async function handleToggleVisibility(projectId: string, currentVisibility: string) {
    setVisibilityLoading(projectId);
    const visibilities: ('private' | 'public' | 'unlisted')[] = ['private', 'public', 'unlisted'];
    const currentIndex = visibilities.indexOf(currentVisibility as any);
    const nextVisibility = visibilities[(currentIndex + 1) % visibilities.length];

    try {
      await handleUpdateProject(projectId, { visibility: nextVisibility });
    } finally {
      setVisibilityLoading(null);
    }
  }

  async function handleReorder(projectId: string, direction: 'up' | 'down') {
    const project = projects.find(p => p.id === projectId);
    if (!project) return;

    const currentIndex = projects.findIndex(p => p.id === projectId);
    const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;

    if (targetIndex < 0 || targetIndex >= projects.length) return;

    const newProjects = [...projects];
    const [moved] = newProjects.splice(currentIndex, 1);
    newProjects.splice(targetIndex, 0, moved);

    // Update display orders
    const updates = newProjects.map((p, i) => ({
      id: p.id,
      displayOrder: i,
    }));

    try {
      // Update all in parallel
      await Promise.all(updates.map(u =>
        fetch(`/api/portfolio/${u.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ displayOrder: u.displayOrder }),
        })
      ));
      router.refresh();
    } catch (error) {
      alert('Failed to reorder');
    }
  }

  async function handleUpdateProfileVisibility(visibility: 'private' | 'public' | 'unlisted') {
    try {
      const response = await fetch('/api/portfolio/visibility', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visibility }),
      });

      if (response.ok) {
        setUser(prev => ({ ...prev, portfolioVisibility: visibility }));
      } else {
        alert('Failed to update visibility');
      }
    } catch (error) {
      alert('Failed to update visibility');
    }
  }

  const getProjectUrl = (project: PortfolioProject) => {
    if (project.learnerProjectId) {
      return `/workspace/${project.projectId}`;
    }
    return project.project ? `/projects/${project.project.id}` : '#';
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white">My Portfolio</h1>
              <p className="mt-1 text-gray-600 dark:text-gray-400">
                Showcase your completed projects and skills
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Button variant="outline" onClick={() => handleUpdateProfileVisibility(
                user.portfolioVisibility === 'public' ? 'private' : 'public'
              )}>
                {user.portfolioVisibility === 'public' ? <Lock className="w-4 h-4 mr-2" /> : <Unlock className="w-4 h-4 mr-2" />}
                {user.portfolioVisibility === 'public' ? 'Make Private' : 'Make Public'}
              </Button>
              <Button onClick={() => setShowAddModal(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Add Project
              </Button>
            </div>
          </div>

          {/* Portfolio Visibility */}
          <div className="mt-6 flex items-center gap-4">
            <span className="text-sm font-medium text-gray-900 dark:text-white">Portfolio Visibility:</span>
            <div className="flex items-center gap-2">
              {(['private', 'public', 'unlisted'] as const).map(v => (
                <button
                  key={v}
                  onClick={() => handleUpdateProfileVisibility(v)}
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors',
                    user.portfolioVisibility === v
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                  )}
                >
                  {getVisibilityIcon(v)}
                  <span className="ml-1">{getVisibilityLabel(v)}</span>
                </button>
              ))}
            </div>
            <span className="text-sm text-gray-500 dark:text-gray-400 ml-2">
              {user.portfolioVisibility === 'public' && 'Anyone can view your portfolio at '}
              {user.portfolioVisibility === 'unlisted' && 'Anyone with the link can view your portfolio'}
              {user.portfolioVisibility === 'private' && 'Only you can view your portfolio'}
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Tabs defaultValue="projects" className="w-full">
          <TabsList className="mb-6">
            <TabsTrigger value="projects">Projects ({projects.length})</TabsTrigger>
            <TabsTrigger value="skills">Skills ({skills.length})</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
          </TabsList>

          {/* Projects Tab */}
          <TabsContent value="projects">
            {/* Domain Filter */}
            <div className="mb-6 flex items-center gap-4">
              <label htmlFor="domain-filter" className="text-sm font-medium text-gray-700 dark:text-gray-300">Filter by domain:</label>
              <select
                id="domain-filter"
                aria-label="Filter by domain"
                className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm"
                onChange={(e) => {
                  // Domain filter changed: e.target.value
                }}
              >
                <option value="">All Domains</option>
                <option value="python">Python</option>
                <option value="javascript">JavaScript</option>
                <option value="typescript">TypeScript</option>
                <option value="sql">SQL</option>
                <option value="web">Web Development</option>
                <option value="data-science">Data Science</option>
                <option value="ml-ai">ML/AI</option>
                <option value="devops">DevOps</option>
              </select>
            </div>
            {projects.length === 0 ? (
              <div className="text-center py-16">
                <svg className="mx-auto h-16 w-16 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                </svg>
                <h3 className="mt-4 text-lg font-medium text-gray-900 dark:text-white">No projects in portfolio</h3>
                <p className="mt-2 text-gray-500 dark:text-gray-400">Add your completed projects to showcase your work</p>
                <Button className="mt-4" onClick={() => setShowAddModal(true)}>
                  <Plus className="w-4 h-4 mr-2" />
                  Add First Project
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {projects.map((project, index) => (
                  <ProjectCard
                    key={project.id}
                    project={project}
                    index={index}
                    onEdit={() => { setEditingProject(project); setEditVisibility(project.visibility); }}
                    onDelete={() => setDeletingProject(project)}
                    onToggleVisibility={() => handleToggleVisibility(project.id, project.visibility)}
                    onMoveUp={() => index > 0 && handleReorder(project.id, 'up')}
                    onMoveDown={() => index < projects.length - 1 && handleReorder(project.id, 'down')}
                    visibilityLoading={visibilityLoading === project.id}
                  />
                ))}
              </div>
            )}
          </TabsContent>

          {/* Skills Tab */}
          <TabsContent value="skills">
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {skills.length > 0 ? (
                skills.map(skill => (
                  <Card key={skill.domain} className="h-full">
                    <div className="p-5">
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <h3 className="font-semibold text-gray-900 dark:text-white">{skill.name}</h3>
                          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{skill.domain}</p>
                        </div>
                        <Badge variant={getLevelColor(skill.level)}>
                          {skill.level.charAt(0).toUpperCase() + skill.level.slice(1).replace('-', ' ')}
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
                ))
              ) : (
                <div className="col-span-full text-center py-16">
                  <svg className="mx-auto h-16 w-16 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                  <h3 className="mt-4 text-lg font-medium text-gray-900 dark:text-white">No skills yet</h3>
                  <p className="mt-2 text-gray-500 dark:text-gray-400">Complete projects to build your skill profile</p>
                </div>
              )}
            </div>
          </TabsContent>

          {/* Settings Tab */}
          <TabsContent value="settings">
            <Card>
              <div className="p-6">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Profile Settings</h3>
                <div className="space-y-4 max-w-md">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Display Name</label>
                    <Input
                      value={user.displayName || ''}
                      onChange={e => setUser(prev => ({ ...prev, displayName: e.target.value }))}
                      placeholder="Your name"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Bio</label>
                    <Textarea
                      value={user.bio || ''}
                      onChange={e => setUser(prev => ({ ...prev, bio: e.target.value }))}
                      placeholder="Tell others about yourself"
                      rows={4}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Avatar URL</label>
                    <Input
                      value={user.avatarUrl || ''}
                      onChange={e => setUser(prev => ({ ...prev, avatarUrl: e.target.value }))}
                      placeholder="https://example.com/avatar.png"
                    />
                  </div>
                  <Button onClick={async () => {
                    try {
                      const response = await fetch('/api/profile', {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ displayName: user.displayName, bio: user.bio, avatarUrl: user.avatarUrl }),
                      });
                      if (response.ok) alert('Profile updated!');
                    } catch { alert('Failed to update profile'); }
                  }}>
                    Save Profile
                  </Button>
                </div>
              </div>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      {/* Add Project Modal */}
      <Modal isOpen={showAddModal} onClose={() => setShowAddModal(false)} title="Add Project to Portfolio">
        <form onSubmit={handleAddProject} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Title *</label>
            <Input name="title" required placeholder="My Awesome Project" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Description *</label>
            <Textarea name="description" required rows={3} placeholder="Describe your project..." />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">GitHub URL</label>
            <Input name="githubUrl" type="url" placeholder="https://github.com/username/repo" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Live Demo URL</label>
            <Input name="liveUrl" type="url" placeholder="https://myproject.demo.com" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Visibility</label>
            <Select
              name="visibility"
              value="public"
              onChange={e => {}}
              options={[
                { value: 'public', label: 'Public - Visible to everyone' },
                { value: 'unlisted', label: 'Unlisted - Only with link' },
                { value: 'private', label: 'Private - Only you' },
              ]}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Tags (comma separated)</label>
            <Input name="tags" placeholder="react, typescript, portfolio" />
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="secondary" onClick={() => setShowAddModal(false)}>Cancel</Button>
            <Button type="submit">Add Project</Button>
          </div>
        </form>
      </Modal>

      {/* Edit Project Modal */}
      {editingProject && (
        <Modal isOpen={true} onClose={() => setEditingProject(null)} title="Edit Project">
          <form onSubmit={async (e) => {
            e.preventDefault();
            const formData = new FormData(e.currentTarget);
            await handleUpdateProject(editingProject.id, {
              title: formData.get('title') as string,
              description: formData.get('description') as string,
              githubUrl: formData.get('githubUrl') as string,
              liveUrl: formData.get('liveUrl') as string,
              visibility: formData.get('visibility') as any,
              featured: formData.get('featured') === 'on',
              tags: (formData.get('tags') as string).split(',').map(t => t.trim()).filter(Boolean),
            });
            setEditingProject(null);
          }} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Title *</label>
              <Input name="title" defaultValue={editingProject.title} required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Description *</label>
              <Textarea name="description" defaultValue={editingProject.description} required rows={3} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">GitHub URL</label>
              <Input name="githubUrl" type="url" defaultValue={editingProject.githubUrl || ''} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Live Demo URL</label>
              <Input name="liveUrl" type="url" defaultValue={editingProject.liveUrl || ''} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Visibility</label>
              <Select
                name="visibility"
                value={editVisibility}
                onChange={setEditVisibility}
                options={[
                  { value: 'public', label: 'Public' },
                  { value: 'unlisted', label: 'Unlisted' },
                  { value: 'private', label: 'Private' },
                ]}
              />
            </div>
            <div className="flex items-center gap-2">
              <input type="checkbox" name="featured" id="featured" defaultChecked={editingProject.featured} className="rounded" />
              <label htmlFor="featured" className="text-sm text-gray-700 dark:text-gray-300">Featured project</label>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Tags (comma separated)</label>
              <Input name="tags" defaultValue={editingProject.tags.join(', ')} />
            </div>
            <div className="flex justify-end gap-3 pt-4">
              <Button type="button" variant="secondary" onClick={() => setEditingProject(null)}>Cancel</Button>
              <Button type="submit">Save Changes</Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Delete Confirmation Modal */}
      {deletingProject && (
        <Modal isOpen={true} onClose={() => setDeletingProject(null)} title="Delete Project">
          <p className="text-gray-600 dark:text-gray-400 mb-6">
            Are you sure you want to remove <strong>{deletingProject.title}</strong> from your portfolio?
            This action cannot be undone.
          </p>
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setDeletingProject(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => handleDeleteProject(deletingProject.id)}>Delete</Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function ProjectCard({
  project,
  index,
  onEdit,
  onDelete,
  onToggleVisibility,
  onMoveUp,
  onMoveDown,
  visibilityLoading
}: {
  project: PortfolioProject;
  index: number;
  onEdit: () => void;
  onDelete: () => void;
  onToggleVisibility: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  visibilityLoading: boolean;
}) {
  const domainInfo = project.project ? Domains[project.project.domain as keyof typeof Domains] : null;

  return (
    <Card className="flex flex-col sm:flex-row gap-4 p-4">
      <div className="flex items-center justify-center w-12 h-12 bg-gray-100 dark:bg-gray-800 rounded-lg flex-shrink-0">
        <GripVertical className="w-6 h-6 text-gray-400" />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-semibold text-gray-900 dark:text-white truncate">{project.title}</h3>
              {project.featured && <Star className="w-4 h-4 text-yellow-500" />}
            </div>
            <p className="text-gray-600 dark:text-gray-400 text-sm mb-2 line-clamp-1">{project.description}</p>
            <div className="flex flex-wrap items-center gap-2 text-xs">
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
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" onClick={onToggleVisibility} disabled={visibilityLoading} className="h-8 w-8">
                  {getVisibilityIcon(project.visibility)}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={onToggleVisibility} disabled={visibilityLoading}>
                  {getVisibilityIcon(project.visibility)}
                  <span className="ml-2">{getVisibilityLabel(project.visibility)}</span>
                  {visibilityLoading && <span className="ml-2 animate-spin">⟳</span>}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={onEdit}>
                  <Edit className="w-4 h-4 mr-2" /> Edit
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => window.open(getProjectUrl(project), '_blank')}>
                  <ExternalLink className="w-4 h-4 mr-2" /> View
                </DropdownMenuItem>
                {project.githubUrl && (
                  <DropdownMenuItem onClick={() => window.open(project.githubUrl!, '_blank')}>
                    <Github className="w-4 h-4 mr-2" /> GitHub
                  </DropdownMenuItem>
                )}
                {project.liveUrl && (
                  <DropdownMenuItem onClick={() => window.open(project.liveUrl!, '_blank')}>
                    <Globe className="w-4 h-4 mr-2" /> Live Demo
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={onDelete} className="text-red-600">
                  <Trash2 className="w-4 h-4 mr-2" /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <div className="flex flex-col gap-1">
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onMoveUp} disabled={index === 0}>
                <ChevronUp className="w-4 h-4" />
              </Button>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onMoveDown} disabled={index === 999}>
                <ChevronDown className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>

        {project.project && (
          <div className="mt-3 flex items-center gap-3 text-sm text-gray-500 dark:text-gray-400">
            <span>From: {project.project.title}</span>
            {project.learnerProject && project.learnerProject.completedAt && (
              <span>Completed: {new Date(project.learnerProject.completedAt).toLocaleDateString()}</span>
            )}
            {project.learnerProject && project.learnerProject.score !== null && (
              <span>Score: {project.learnerProject.score}%</span>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}

function getVisibilityIcon(visibility: string) {
  switch (visibility) {
    case 'public': return <Globe className="w-4 h-4" />;
    case 'unlisted': return <Share2 className="w-4 h-4" />;
    case 'private': return <Lock className="w-4 h-4" />;
    default: return <Lock className="w-4 h-4" />;
  }
}

function getVisibilityLabel(visibility: string) {
  switch (visibility) {
    case 'public': return 'Public';
    case 'unlisted': return 'Unlisted';
    case 'private': return 'Private';
    default: return 'Private';
  }
}

function getProjectUrl(project: PortfolioProject) {
  if (project.learnerProjectId) {
    return `/workspace/${project.projectId}`;
  }
  return project.project ? `/projects/${project.project.id}` : '#';
}

function getDifficultyColor(difficulty: string) {
  switch (difficulty) {
    case 'beginner': return 'green';
    case 'intermediate': return 'yellow';
    case 'advanced': return 'red';
    default: return 'gray';
  }
}

function getLevelColor(level: string) {
  switch (level) {
    case 'demonstrated': return 'green';
    case 'developing': return 'blue';
    case 'needs-practice': return 'yellow';
    default: return 'gray';
  }
}