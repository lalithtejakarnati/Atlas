/**
 * Phase 8: Projects & Portfolio
 * Admin Project Milestones Page - Manage project milestones
 * Called from: Admin projects page "Milestones" link (src/app/admin/projects/page.tsx line 301)
 * Reads/Writes: project_milestones table via /api/project-milestones API
 * User instruction: Complete WS9 - admin project/milestone/submission management
 */

'use client';

import { ArrowLeft, Copy, Edit, Loader2, MoreVertical, Plus, Search, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState, useEffect, useCallback } from 'react';

import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/card';
import { Input } from '@/components/input';
import { Navigation } from '@/components/navigation';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/select';
import { Textarea } from '@/components/textarea';
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface Milestone {
  id: string;
  project_id: string;
  title: string;
  description: string;
  requirements: string[];
  position: number;
  required: boolean;
  due_date: string | null;
  created_at: string;
  updated_at: string;
}

interface Project {
  id: string;
  title: string;
  slug: string;
}

export default function AdminProjectMilestonesPage() {
  const params = useParams();
  const projectId = params.id as string;
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formData, setFormData] = useState<Partial<Milestone>>({
    title: '',
    description: '',
    requirements: [''],
    position: 0,
    required: true,
    due_date: '',
  });

  const fetchProject = useCallback(async () => {
    try {
      const response = await fetch(`/api/projects/${projectId}`);
      const data = await response.json();
      if (response.ok) {
        setProject(data.project);
      }
    } catch (err) {
      console.error('Failed to fetch project:', err);
    }
  }, [projectId]);

  const fetchMilestones = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      params.set('projectId', projectId);
      params.set('page', page.toString());
      params.set('pageSize', pageSize.toString());
      if (search) params.set('search', search);

      const response = await fetch(`/api/project-milestones?${params.toString()}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to load milestones');
      }

      setMilestones(data.milestones || []);
      setTotal(data.total || 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load milestones');
      toast({ title: 'Error', description: err instanceof Error ? err.message : 'Failed to load milestones', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [projectId, page, search, pageSize]);

  useEffect(() => {
    fetchProject();
    fetchMilestones();
  }, [fetchProject, fetchMilestones]);

  const handleInputChange = (field: string, value: string | boolean | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleArrayChange = (index: number, value: string) => {
    setFormData(prev => {
      const arr = [...prev.requirements as string[]];
      arr[index] = value;
      return { ...prev, requirements: arr };
    });
  };

  const handleAddRequirement = () => {
    setFormData(prev => ({ ...prev, requirements: [...(prev.requirements as string[]), ''] }));
  };

  const handleRemoveRequirement = (index: number) => {
    setFormData(prev => {
      const arr = [...prev.requirements as string[]];
      arr.splice(index, 1);
      return { ...prev, requirements: arr };
    });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const response = await fetch('/api/project-milestones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_id: projectId,
          title: formData.title,
          description: formData.description,
          requirements: (formData.requirements as string[]).filter((r: string) => r.trim()),
          position: formData.position || milestones.length,
          required: formData.required || true,
          due_date: formData.due_date || null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to create milestone');
      }

      toast({ title: 'Success', description: 'Milestone created successfully' });
      setShowCreateModal(false);
      setFormData({
        title: '',
        description: '',
        requirements: [''],
        position: milestones.length,
        required: true,
        due_date: '',
      });
      fetchMilestones();
    } catch (err) {
      toast({ title: 'Error', description: err instanceof Error ? err.message : 'Failed to create milestone', variant: 'destructive' });
    }
  };

  const handleUpdate = async (milestone: Milestone) => {
    try {
      const response = await fetch(`/api/project-milestones/${milestone.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: milestone.title,
          description: milestone.description,
          requirements: milestone.requirements,
          position: milestone.position,
          required: milestone.required,
          due_date: milestone.due_date,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to update milestone');
      }

      toast({ title: 'Success', description: 'Milestone updated successfully' });
      setEditingId(null);
      fetchMilestones();
    } catch (err) {
      toast({ title: 'Error', description: err instanceof Error ? err.message : 'Failed to update milestone', variant: 'destructive' });
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (!confirm(`Are you sure you want to delete "${title}"? This action cannot be undone.`)) {
      return;
    }

    setDeletingId(id);
    try {
      const response = await fetch(`/api/project-milestones/${id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to delete milestone');
      }

      toast({ title: 'Success', description: 'Milestone deleted successfully' });
      fetchMilestones();
    } catch (err) {
      toast({ title: 'Error', description: err instanceof Error ? err.message : 'Failed to delete milestone', variant: 'destructive' });
    } finally {
      setDeletingId(null);
    }
  };

  const handleDuplicate = async (milestone: Milestone) => {
    try {
      const response = await fetch('/api/project-milestones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_id: projectId,
          title: `${milestone.title} (Copy)`,
          description: milestone.description,
          requirements: milestone.requirements,
          position: milestones.length,
          required: milestone.required,
          due_date: milestone.due_date,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to duplicate milestone');
      }

      toast({ title: 'Success', description: 'Milestone duplicated successfully' });
      fetchMilestones();
    } catch (err) {
      toast({ title: 'Error', description: err instanceof Error ? err.message : 'Failed to duplicate milestone', variant: 'destructive' });
    }
  };

  const getRequirementBadge = (required: boolean) => {
    return required
      ? 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
      : 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200';
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString();
  };

  if (loading && milestones.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <Navigation />
      <main id="main-content" className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-4">
            <Link href="/admin/projects" className="text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <Link href={`/admin/projects/${projectId}`} className="text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200">
              <ArrowLeft className="w-5 h-5" />
            </Link>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Milestones</h1>
              <p className="mt-2 text-gray-600 dark:text-gray-400">
                {project?.title || 'Project'} - Define learning milestones
              </p>
            </div>
            <Button onClick={() => setShowCreateModal(true)}>
              <Plus className="w-4 h-4 mr-2" />
              New Milestone
            </Button>
          </div>
        </div>

        {/* Search */}
        <Card className="mb-6">
          <CardContent className="p-4">
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Search milestones..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); fetchMilestones(); }}
                onKeyDown={(e) => e.key === 'Enter' && (setPage(1), fetchMilestones())}
                className="pl-10"
              />
            </div>
          </CardContent>
        </Card>

        {/* Milestones Table */}
        <Card>
          <CardContent className="p-0">
            {loading && milestones.length === 0 ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
              </div>
            ) : error ? (
              <div className="text-center py-12 text-red-600">
                Error: {error}
              </div>
            ) : milestones.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-gray-500 dark:text-gray-400">No milestones found</p>
                <Button variant="outline" onClick={() => setShowCreateModal(true)} className="mt-4">
                  <Plus className="w-4 h-4 mr-2" />
                  Create your first milestone
                </Button>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800">
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-700 dark:text-gray-300">#</th>
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-700 dark:text-gray-300">Title</th>
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-700 dark:text-gray-300 hidden md:table-cell">Description</th>
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-700 dark:text-gray-300">Requirements</th>
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-700 dark:text-gray-300">Required</th>
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-700 dark:text-gray-300 hidden lg:table-cell">Due Date</th>
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-700 dark:text-gray-300">Created</th>
                        <th className="text-right py-3 px-4 text-sm font-medium text-gray-700 dark:text-gray-300">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {milestones.map((milestone, index) => (
                        <tr key={milestone.id} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50">
                          <td className="py-4 px-4 font-medium text-gray-900 dark:text-white">
                            {milestone.position + 1}
                          </td>
                          <td className="py-4 px-4">
                            {editingId === milestone.id ? (
                              <Input
                                value={formData.title}
                                onChange={(e) => handleInputChange('title', e.target.value)}
                                className="max-w-xs"
                              />
                            ) : (
                              <span className="font-medium text-gray-900 dark:text-white">{milestone.title}</span>
                            )}
                          </td>
                          <td className="py-4 px-4 hidden md:table-cell text-sm text-gray-600 dark:text-gray-400 max-w-xs truncate">
                            {editingId === milestone.id ? (
                              <Textarea
                                value={formData.description}
                                onChange={(e) => handleInputChange('description', e.target.value)}
                                rows={2}
                                className="min-w-[200px]"
                              />
                            ) : (
                              milestone.description || '-'
                            )}
                          </td>
                          <td className="py-4 px-4">
                            {editingId === milestone.id ? (
                              <div className="space-y-1 max-w-xs">
                                {(formData.requirements as string[]).map((req, reqIndex) => (
                                  <div key={reqIndex} className="flex gap-1">
                                    <Input
                                      value={req}
                                      onChange={(e) => handleArrayChange(reqIndex, e.target.value)}
                                      placeholder={`Requirement ${reqIndex + 1}`}
                                      className="flex-1 text-sm"
                                    />
                                    {(formData.requirements as string[]).length > 1 && (
                                      <Button type="button" variant="ghost" size="icon" onClick={() => handleRemoveRequirement(reqIndex)} className="h-6 w-6 p-0">
                                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                        </svg>
                                      </Button>
                                    )}
                                  </div>
                                ))}
                                <Button type="button" variant="outline" size="sm" onClick={handleAddRequirement} className="w-fit">
                                  + Add Requirement
                                </Button>
                              </div>
                            ) : (
                              <div className="flex flex-wrap gap-1">
                                {milestone.requirements.map((req, i) => (
                                  <Badge key={i} variant="secondary" className="text-xs">
                                    {req}
                                  </Badge>
                                ))}
                                {milestone.requirements.length === 0 && (
                                  <span className="text-gray-400 text-sm">No requirements</span>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="py-4 px-4">
                            {editingId === milestone.id ? (
                              <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={formData.required}
                                  onChange={(e) => handleInputChange('required', e.target.checked)}
                                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                />
                                <span className="text-sm">Required</span>
                              </label>
                            ) : (
                              <Badge variant="secondary" className={getRequirementBadge(milestone.required)}>
                                {milestone.required ? 'Required' : 'Optional'}
                              </Badge>
                            )}
                          </td>
                          <td className="py-4 px-4 hidden lg:table-cell text-sm text-gray-600 dark:text-gray-400">
                            {editingId === milestone.id ? (
                              <Input
                                type="date"
                                value={formData.due_date || ''}
                                onChange={(e) => handleInputChange('due_date', e.target.value)}
                                className="w-full"
                              />
                            ) : (
                              formatDate(milestone.due_date)
                            )}
                          </td>
                          <td className="py-4 px-4 text-sm text-gray-500 dark:text-gray-400 hidden sm:table-cell">
                            {new Date(milestone.created_at).toLocaleDateString()}
                          </td>
                          <td className="py-4 px-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              {editingId === milestone.id ? (
                                <>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleUpdate(milestone)}
                                  >
                                    Save
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                      setFormData({
                                        title: milestone.title,
                                        description: milestone.description,
                                        requirements: milestone.requirements,
                                        position: milestone.position,
                                        required: milestone.required,
                                        due_date: milestone.due_date || '',
                                      });
                                      setEditingId(null);
                                    }}
                                  >
                                    Cancel
                                  </Button>
                                </>
                              ) : (
                                <>
                                  <Link
                                    href={`/admin/projects/${projectId}/milestones/${milestone.id}/edit`}
                                    className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                                    title="Edit"
                                  >
                                    <Edit className="w-4 h-4" />
                                  </Link>
                                  <button
                                    onClick={() => {
                                      setFormData({
                                        title: milestone.title,
                                        description: milestone.description,
                                        requirements: milestone.requirements,
                                        position: milestone.position,
                                        required: milestone.required,
                                        due_date: milestone.due_date || '',
                                      });
                                      setEditingId(milestone.id);
                                    }}
                                    className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                                    title="Edit Inline"
                                  >
                                    <Edit className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => handleDuplicate(milestone)}
                                    className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                                    title="Duplicate"
                                  >
                                    <Copy className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => handleDelete(milestone.id, milestone.title)}
                                    disabled={deletingId === milestone.id}
                                    className="text-gray-500 hover:text-red-600 dark:text-gray-400 dark:hover:text-red-400 disabled:opacity-50"
                                    title="Delete"
                                  >
                                    {deletingId === milestone.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {total > pageSize && (
                  <div className="flex items-center justify-between p-4 border-t border-gray-200 dark:border-gray-700">
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      Showing {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, total)} of {total} milestones
                    </p>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPage(p => Math.max(1, p - 1))}
                        disabled={page === 1}
                      >
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPage(p => p + 1)}
                        disabled={page * pageSize >= total}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* Create Milestone Modal */}
        {showCreateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
            <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Create New Milestone</CardTitle>
                  <Button variant="ghost" size="icon" onClick={() => setShowCreateModal(false)}>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </Button>
                </div>
              </CardHeader>
              <form onSubmit={handleCreate} className="p-4 space-y-4">
                <div className="space-y-2">
                  <label htmlFor="title" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Title *</label>
                  <Input
                    id="title"
                    value={formData.title}
                    onChange={(e) => handleInputChange('title', e.target.value)}
                    placeholder="e.g., Project Setup & Structure"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="description" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Description</label>
                  <Textarea
                    id="description"
                    value={formData.description}
                    onChange={(e) => handleInputChange('description', e.target.value)}
                    placeholder="Describe what learners will accomplish in this milestone..."
                    rows={3}
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Requirements</label>
                  {(formData.requirements as string[]).map((req, reqIndex) => (
                    <div key={reqIndex} className="flex gap-2">
                      <Input
                        value={req}
                        onChange={(e) => handleArrayChange(reqIndex, e.target.value)}
                        placeholder={`Requirement ${reqIndex + 1}`}
                        className="flex-1"
                      />
                      {(formData.requirements as string[]).length > 1 && (
                        <Button type="button" variant="ghost" size="icon" onClick={() => handleRemoveRequirement(reqIndex)}>
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </Button>
                      )}
                    </div>
                  ))}
                  <Button type="button" variant="outline" size="sm" onClick={handleAddRequirement} className="w-fit">
                    + Add Requirement
                  </Button>
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-2">
                    <label htmlFor="position" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Position</label>
                    <Input
                      id="position"
                      type="number"
                      value={formData.position}
                      onChange={(e) => handleInputChange('position', parseInt(e.target.value) || 0)}
                      min="0"
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="required" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Required</label>
                    <select
                      id="required"
                      value={formData.required?.toString()}
                      onChange={(e) => handleInputChange('required', e.target.value === 'true')}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                    >
                      <option value="true">Yes</option>
                      <option value="false">No</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="due_date" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Due Date (optional)</label>
                    <Input
                      id="due_date"
                      type="date"
                      value={formData.due_date || ''}
                      onChange={(e) => handleInputChange('due_date', e.target.value)}
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-4 border-t border-gray-200 dark:border-gray-700">
                  <Button type="button" variant="outline" onClick={() => setShowCreateModal(false)}>Cancel</Button>
                  <Button type="submit">Create Milestone</Button>
                </div>
              </form>
            </Card>
          </div>
        )}
      </main>
    </div>
  );
}