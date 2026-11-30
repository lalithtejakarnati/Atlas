/**
 * Phase 8: Projects & Portfolio
 * Admin Edit Project Page
 * Edit project with milestones
 */

'use client';

import { ArrowLeft, Loader2, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import { useState, useEffect } from 'react';

import { Button } from '@/components/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/card';
import { Input } from '@/components/input';
import { Label } from '@/components/label';
import { Navigation } from '@/components/navigation';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/select';
import { Textarea } from '@/components/textarea';
import { toast } from '@/hooks/use-toast';

interface Project {
  id: string;
  slug: string;
  title: string;
  description: string;
  domain_slug: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  estimated_hours: number;
  learning_objectives: string[];
  requirements: string[];
  completion_criteria: string[];
  validation_rules: Record<string, any>;
  starter_files: Record<string, any>;
  technologies: string[];
  prerequisites: string[];
  published: boolean;
  status: 'draft' | 'published' | 'archived';
  created_by: string;
  created_at: string;
  updated_at: string;
  milestones: Milestone[];
}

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
  created_by: string;
}

const initialMilestone: Milestone = {
  id: '',
  project_id: '',
  title: '',
  description: '',
  requirements: [''],
  position: 0,
  required: true,
  due_date: null,
  created_at: '',
  updated_at: '',
  created_by: '',
};

interface FormData {
  title: string;
  description: string;
  domain_slug: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  estimated_hours: string;
  learning_objectives: string[];
  requirements: string[];
  completion_criteria: string[];
  technologies: string[];
  prerequisites: string[];
  validation_rules: string;
  starter_files: string;
  status: 'draft' | 'published' | 'archived';
  published: boolean;
}

export default function EditProjectPage() {
  const router = useRouter();
  const params = useParams();
  const projectId = params.id as string;
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [project, setProject] = useState<Project | null>(null);
  const [milestones, setMilestones] = useState<Milestone[]>([]);

  const [formData, setFormData] = useState<FormData>({
    title: '',
    description: '',
    domain_slug: '',
    difficulty: 'beginner',
    estimated_hours: '',
    learning_objectives: [''],
    requirements: [''],
    completion_criteria: [''],
    technologies: [''],
    prerequisites: [''],
    validation_rules: '{}',
    starter_files: '{}',
    status: 'draft',
    published: false,
  });

  useEffect(() => {
    fetchProject();
  }, [projectId]);

  const fetchProject = async () => {
    try {
      const response = await fetch(`/api/projects/${projectId}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch project');
      }

      const projectData = data.project;
      setProject(projectData);

      setFormData({
        title: projectData.title,
        description: projectData.description,
        domain_slug: projectData.domain,
        difficulty: projectData.difficulty,
        estimated_hours: projectData.estimatedHours.toString(),
        learning_objectives: projectData.learningObjectives?.length > 0 ? projectData.learningObjectives : [''],
        requirements: projectData.requirements?.length > 0 ? projectData.requirements : [''],
        completion_criteria: projectData.completionCriteria?.length > 0 ? projectData.completionCriteria : [''],
        technologies: projectData.technologies?.length > 0 ? projectData.technologies : [''],
        prerequisites: projectData.prerequisites?.length > 0 ? projectData.prerequisites : [''],
        validation_rules: projectData.validationRules ? JSON.stringify(projectData.validationRules, null, 2) : '{}',
        starter_files: projectData.starterFiles ? JSON.stringify(projectData.starterFiles, null, 2) : '{}',
        status: projectData.status,
        published: projectData.published,
      });

      setMilestones(projectData.milestones || []);
    } catch (err) {
      toast({ title: 'Error', description: err instanceof Error ? err.message : 'Failed to fetch project', variant: 'destructive' });
      router.push('/admin/projects');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field: string, value: string | boolean) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleArrayChange = (field: 'learning_objectives' | 'requirements' | 'completion_criteria' | 'technologies' | 'prerequisites', index: number, value: string) => {
    setFormData(prev => {
      const arr = [...prev[field]];
      arr[index] = value;
      return { ...prev, [field]: arr };
    });
  };

  const handleAddArrayItem = (field: 'learning_objectives' | 'requirements' | 'completion_criteria' | 'technologies' | 'prerequisites') => {
    setFormData(prev => {
      const arr = [...prev[field]];
      arr.push('');
      return { ...prev, [field]: arr };
    });
  };

  const handleRemoveArrayItem = (field: 'learning_objectives' | 'requirements' | 'completion_criteria' | 'technologies' | 'prerequisites', index: number) => {
    setFormData(prev => {
      const arr = [...prev[field]];
      arr.splice(index, 1);
      return { ...prev, [field]: arr };
    });
  };

  const handleMilestoneChange = (index: number, field: keyof Milestone, value: any) => {
    setMilestones(prev => {
      const newMilestones = [...prev];
      newMilestones[index] = { ...newMilestones[index], [field]: value };
      return newMilestones;
    });
  };

  const handleMilestoneRequirementChange = (milestoneIndex: number, reqIndex: number, value: string) => {
    setMilestones(prev => {
      const newMilestones = [...prev];
      const requirements = [...newMilestones[milestoneIndex].requirements];
      requirements[reqIndex] = value;
      newMilestones[milestoneIndex] = { ...newMilestones[milestoneIndex], requirements };
      return newMilestones;
    });
  };

  const addMilestone = () => {
    setMilestones(prev => [...prev, { ...initialMilestone, id: `new-${Date.now()}`, project_id: projectId, position: prev.length }]);
  };

  const removeMilestone = (index: number) => {
    if (milestones.length <= 1) return;
    setMilestones(prev => prev.filter((_, i) => i !== index));
  };

  const addMilestoneRequirement = (milestoneIndex: number) => {
    setMilestones(prev => {
      const newMilestones = [...prev];
      newMilestones[milestoneIndex] = {
        ...newMilestones[milestoneIndex],
        requirements: [...newMilestones[milestoneIndex].requirements, ''],
      };
      return newMilestones;
    });
  };

  const removeMilestoneRequirement = (milestoneIndex: number, reqIndex: number) => {
    setMilestones(prev => {
      const newMilestones = [...prev];
      const requirements = newMilestones[milestoneIndex].requirements.filter((_, i) => i !== reqIndex);
      newMilestones[milestoneIndex] = { ...newMilestones[milestoneIndex], requirements };
      return newMilestones;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const response = await fetch(`/api/projects/${projectId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          estimated_hours: parseInt(formData.estimated_hours) || 0,
          learning_objectives: formData.learning_objectives.filter((o: string) => o.trim()),
          requirements: formData.requirements.filter((r: string) => r.trim()),
          completion_criteria: formData.completion_criteria.filter((c: string) => c.trim()),
          technologies: formData.technologies.filter((t: string) => t.trim()),
          prerequisites: formData.prerequisites.filter((p: string) => p.trim()),
          validation_rules: formData.validation_rules ? JSON.parse(formData.validation_rules) : {},
          starter_files: formData.starter_files ? JSON.parse(formData.starter_files) : {},
          milestones: milestones.map((m, i) => ({
            id: m.id.startsWith('new-') ? undefined : m.id,
            title: m.title,
            description: m.description,
            requirements: m.requirements.filter((r: string) => r.trim()),
            position: m.position,
            required: m.required,
            due_date: m.due_date || null,
          })),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to update project');
      }

      toast({ title: 'Success', description: 'Project updated successfully' });
      router.push('/admin/projects');
    } catch (err) {
      toast({ title: 'Error', description: err instanceof Error ? err.message : 'Failed to update project', variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  const renderArrayField = (field: 'learning_objectives' | 'requirements' | 'completion_criteria' | 'technologies' | 'prerequisites', label: string, placeholder: string) => {
    const arr = formData[field];
    return (
      <div className="space-y-2">
        <Label className="block">{label}</Label>
        {arr.map((value: string, index: number) => (
          <div key={index} className="flex gap-2">
            <Input
              value={value}
              onChange={(e) => handleArrayChange(field, index, e.target.value)}
              placeholder={placeholder}
              className="flex-1"
            />
            {arr.length > 1 && (
              <Button type="button" variant="ghost" size="icon" onClick={() => handleRemoveArrayItem(field, index)}>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </Button>
            )}
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={() => handleAddArrayItem(field)} className="w-fit">
          Add {label}
        </Button>
        <p className="text-sm text-gray-500 dark:text-gray-400">One per line</p>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!project) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <Navigation />
      <main id="main-content" className="container mx-auto px-4 py-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div className="flex items-center gap-4">
            <Link href="/admin/projects" className="text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Edit Project</h1>
              <p className="mt-2 text-gray-600 dark:text-gray-400">{project.title}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Link href={`/admin/projects/${projectId}/competencies`} className="text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 px-3 py-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800">
              Manage Competencies
            </Link>
            <Link href={`/admin/projects/${projectId}/submissions`} className="text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 px-3 py-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800">
              View Submissions
            </Link>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-8 max-w-4xl">
          {/* Basic Info */}
          <Card>
            <CardHeader>
              <CardTitle>Basic Information</CardTitle>
              <CardDescription>Required fields marked with *</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="title">Title *</Label>
                  <Input
                    id="title"
                    value={formData.title}
                    onChange={(e) => handleInputChange('title', e.target.value)}
                    placeholder="e.g., Personal Portfolio Website"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="slug">Slug</Label>
                  <Input
                    id="slug"
                    value={project.slug}
                    disabled
                    className="bg-gray-100 dark:bg-gray-800"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description *</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => handleInputChange('description', e.target.value)}
                  placeholder="Describe what learners will build and learn..."
                  rows={4}
                  required
                />
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="domain">Domain *</Label>
                  <Select value={formData.domain_slug} onValueChange={(v) => handleInputChange('domain_slug', v)}>
                    <SelectTrigger id="domain">
                      <SelectValue placeholder="Select domain" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="web-development">Web Development</SelectItem>
                      <SelectItem value="backend-development">Backend Development</SelectItem>
                      <SelectItem value="data-engineering">Data Engineering</SelectItem>
                      <SelectItem value="devops">DevOps & Cloud</SelectItem>
                      <SelectItem value="mobile-development">Mobile Development</SelectItem>
                      <SelectItem value="ai-ml">AI & Machine Learning</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="difficulty">Difficulty *</Label>
                  <Select value={formData.difficulty} onValueChange={(v) => handleInputChange('difficulty', v as any)}>
                    <SelectTrigger id="difficulty">
                      <SelectValue placeholder="Select difficulty" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="beginner">Beginner</SelectItem>
                      <SelectItem value="intermediate">Intermediate</SelectItem>
                      <SelectItem value="advanced">Advanced</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="estimated_hours">Estimated Hours *</Label>
                  <Input
                    id="estimated_hours"
                    type="number"
                    value={formData.estimated_hours}
                    onChange={(e) => handleInputChange('estimated_hours', e.target.value)}
                    placeholder="20"
                    required
                    min="1"
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="status">Status</Label>
                  <Select value={formData.status} onValueChange={(v) => handleInputChange('status', v as any)}>
                    <SelectTrigger id="status">
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="draft">Draft</SelectItem>
                      <SelectItem value="published">Published</SelectItem>
                      <SelectItem value="archived">Archived</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="published">Published</Label>
                  <select
                    id="published"
                    value={formData.published.toString()}
                    onChange={(e) => handleInputChange('published', e.target.value === 'true')}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                  >
                    <option value="false">No</option>
                    <option value="true">Yes</option>
                  </select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Learning Objectives & Requirements */}
          <Card>
            <CardHeader>
              <CardTitle>Learning Objectives & Requirements</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-6 md:grid-cols-2">
                {renderArrayField('learning_objectives', 'Learning Objectives', 'e.g., Build a responsive layout with Flexbox/Grid')}
                {renderArrayField('requirements', 'Requirements', 'e.g., HTML, CSS, JavaScript knowledge')}
              </div>
              {renderArrayField('completion_criteria', 'Completion Criteria', 'e.g., Deployed to production URL')}
              {renderArrayField('technologies', 'Technologies', 'e.g., React, TypeScript, Tailwind')}
              {renderArrayField('prerequisites', 'Prerequisites', 'e.g., JavaScript fundamentals')}
            </CardContent>
          </Card>

          {/* Advanced Settings */}
          <Card>
            <CardHeader>
              <CardTitle>Advanced Settings</CardTitle>
              <CardDescription>Optional JSON configuration for validation and starter files</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="validation_rules">Validation Rules (JSON)</Label>
                <Textarea
                  id="validation_rules"
                  value={formData.validation_rules}
                  onChange={(e) => handleInputChange('validation_rules', e.target.value)}
                  placeholder='{"required_files": ["index.html", "style.css"], "required_functions": ["validateForm"]}'
                  rows={3}
                  className="font-mono text-sm"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="starter_files">Starter Files (JSON)</Label>
                <Textarea
                  id="starter_files"
                  value={formData.starter_files}
                  onChange={(e) => handleInputChange('starter_files', e.target.value)}
                  placeholder='{"index.html": "<!DOCTYPE html>...", "style.css": "/* styles */"}'
                  rows={3}
                  className="font-mono text-sm"
                />
              </div>
            </CardContent>
          </Card>

          {/* Milestones */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Milestones</CardTitle>
                <CardDescription>Define the learning milestones for this project</CardDescription>
              </div>
              <Button type="button" variant="outline" onClick={addMilestone}>
                <Plus className="w-4 h-4 mr-2" />
                Add Milestone
              </Button>
            </CardHeader>
            <CardContent>
              {milestones.map((milestone, index) => (
                <div key={milestone.id} className="border border-gray-200 dark:border-gray-700 rounded-lg p-4 mb-4">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h4 className="font-medium text-gray-900 dark:text-white">Milestone {index + 1}</h4>
                      <p className="text-sm text-gray-500 dark:text-gray-400">Step {milestone.position + 1} in the learning path</p>
                    </div>
                    {milestones.length > 1 && (
                      <Button type="button" variant="ghost" size="icon" onClick={() => removeMilestone(index)} className="text-red-600 hover:text-red-700">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </Button>
                    )}
                  </div>

                  <div className="grid gap-4 md:grid-cols-2 mb-4">
                    <div className="space-y-2">
                      <Label htmlFor={`milestone-title-${index}`}>Title *</Label>
                      <Input
                        id={`milestone-title-${index}`}
                        value={milestone.title}
                        onChange={(e) => handleMilestoneChange(index, 'title', e.target.value)}
                        placeholder="e.g., Project Setup & Structure"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor={`milestone-position-${index}`}>Position</Label>
                      <Input
                        id={`milestone-position-${index}`}
                        type="number"
                        value={milestone.position}
                        onChange={(e) => handleMilestoneChange(index, 'position', parseInt(e.target.value) || 0)}
                        min="0"
                      />
                    </div>
                  </div>

                  <div className="space-y-2 mb-4">
                    <Label htmlFor={`milestone-description-${index}`}>Description</Label>
                    <Textarea
                      id={`milestone-description-${index}`}
                      value={milestone.description}
                      onChange={(e) => handleMilestoneChange(index, 'description', e.target.value)}
                      placeholder="Describe what learners will accomplish in this milestone..."
                      rows={2}
                    />
                  </div>

                  <div className="flex items-center gap-4 mb-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={milestone.required}
                        onChange={(e) => handleMilestoneChange(index, 'required', e.target.checked)}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span className="text-sm text-gray-700 dark:text-gray-300">Required milestone</span>
                    </label>
                    <div className="space-y-2 flex-1">
                      <Label htmlFor={`milestone-due_date-${index}`}>Due Date (optional)</Label>
                      <Input
                        id={`milestone-due_date-${index}`}
                        type="date"
                        value={milestone.due_date || ''}
                        onChange={(e) => handleMilestoneChange(index, 'due_date', e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label className="block">Requirements</Label>
                    {milestone.requirements.map((req, reqIndex) => (
                      <div key={reqIndex} className="flex gap-2">
                        <Input
                          value={req}
                          onChange={(e) => handleMilestoneRequirementChange(index, reqIndex, e.target.value)}
                          placeholder={`Requirement ${reqIndex + 1}`}
                          className="flex-1"
                        />
                        {milestone.requirements.length > 1 && (
                          <Button type="button" variant="ghost" size="icon" onClick={() => removeMilestoneRequirement(index, reqIndex)}>
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          </Button>
                        )}
                      </div>
                    ))}
                    <Button type="button" variant="outline" size="sm" onClick={() => addMilestoneRequirement(index)} className="w-fit">
                      Add Requirement
                    </Button>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Each requirement will be validated automatically</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Actions */}
          <div className="flex justify-end gap-4 pt-4 border-t border-gray-200 dark:border-gray-700">
            <Link href="/admin/projects">
              <Button type="button" variant="outline">Cancel</Button>
            </Link>
            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  Saving...
                </>
              ) : (
                'Save Changes'
              )}
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}