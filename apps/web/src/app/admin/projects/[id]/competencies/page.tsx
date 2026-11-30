/**
 * Phase 8: Projects & Portfolio
 * Admin Project Competencies Page
 * Manage competency mappings for a project
 */

'use client';

import { ArrowLeft, Plus, Trash2, Loader2, Search, X, Edit } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState, useEffect, useCallback } from 'react';

import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/card';
import { Input } from '@/components/input';
import { Label } from '@/components/label';
import { Navigation } from '@/components/navigation';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/select';
import { toast } from '@/hooks/use-toast';

interface Competency {
  id: string;
  code: string;
  name: string;
  description: string;
  level: 'beginner' | 'intermediate' | 'advanced';
  domain_slug: string;
  domains: { name: string };
}

interface CompetencyMapping {
  id: string;
  competency_id: string;
  project_id: string;
  milestone_id: string | null;
  min_score_threshold: number;
  weight: number;
  question_ids: string[];
  created_at: string;
  updated_at: string;
  competencies: Competency;
}

interface Project {
  id: string;
  title: string;
  slug: string;
}

export default function ProjectCompetenciesPage() {
  const params = useParams();
  const projectId = params.id as string;
  const [loading, setLoading] = useState(true);
  const [project, setProject] = useState<Project | null>(null);
  const [mappings, setMappings] = useState<CompetencyMapping[]>([]);
  const [allCompetencies, setAllCompetencies] = useState<Competency[]>([]);
  const [search, setSearch] = useState('');
  const [domainFilter, setDomainFilter] = useState('all');
  const [levelFilter, setLevelFilter] = useState('all');
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [addingMapping, setAddingMapping] = useState(false);
  const [selectedCompetencyId, setSelectedCompetencyId] = useState('');
  const [minScoreThreshold, setMinScoreThreshold] = useState(70);
  const [weight, setWeight] = useState(1);
  const [milestoneId, setMilestoneId] = useState('');
  const [milestones, setMilestones] = useState<Array<{ id: string; title: string }>>([]);

  const fetchData = useCallback(async () => {
    try {
      // Fetch project
      const projectResponse = await fetch(`/api/projects/${projectId}`);
      const projectData = await projectResponse.json();
      if (projectResponse.ok) {
        setProject(projectData.project);
      }

      // Fetch existing competency mappings
      const mappingsResponse = await fetch(`/api/projects/${projectId}/competencies`);
      const mappingsData = await mappingsResponse.json();
      if (mappingsResponse.ok) {
        setMappings(mappingsData.mappings || []);
      }

      // Fetch all competencies
      const competenciesResponse = await fetch('/api/competencies?limit=200');
      const competenciesData = await competenciesResponse.json();
      if (competenciesResponse.ok) {
        setAllCompetencies(competenciesData.competencies || []);
      }

      // Fetch milestones for this project
      const milestonesResponse = await fetch(`/api/projects/${projectId}`);
      const milestonesData = await milestonesResponse.json();
      if (milestonesResponse.ok && milestonesData.project?.milestones) {
        setMilestones(milestonesData.project.milestones.map((m: { id: string; title: string }) => ({ id: m.id, title: m.title })));
      }
    } catch {
      toast({ title: 'Error', description: 'Failed to fetch data', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  const handleAddMapping = async () => {
    if (!selectedCompetencyId) {
      toast({ title: 'Error', description: 'Please select a competency', variant: 'destructive' });
      return;
    }

    setAddingMapping(true);
    try {
      const response = await fetch(`/api/projects/${projectId}/competencies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          competency_id: selectedCompetencyId,
          min_score_threshold: minScoreThreshold,
          weight,
          milestone_id: milestoneId || null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to add competency mapping');
      }

      toast({ title: 'Success', description: 'Competency mapping added' });
      setShowAddDialog(false);
      setSelectedCompetencyId('');
      setMinScoreThreshold(70);
      setWeight(1);
      setMilestoneId('');
      fetchData();
    } catch (err) {
      toast({ title: 'Error', description: err instanceof Error ? err.message : 'Failed to add mapping', variant: 'destructive' });
    } finally {
      setAddingMapping(false);
    }
  };

  const handleDeleteMapping = async (mappingId: string) => {
    if (!confirm('Are you sure you want to remove this competency mapping?')) {
      return;
    }

    try {
      const response = await fetch(`/api/projects/${projectId}/competencies/${mappingId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to delete mapping');
      }

      toast({ title: 'Success', description: 'Competency mapping removed' });
      fetchData();
    } catch {
      toast({ title: 'Error', description: 'Failed to delete mapping', variant: 'destructive' });
    }
  };

  const handleUpdateMapping = async (_mapping: CompetencyMapping) => {
    // For now, we'll just show a toast. In a full implementation, you'd open an edit dialog.
    toast({ title: 'Info', description: 'Edit functionality coming soon. Use delete and re-add for now.' });
  };

  const filteredCompetencies = allCompetencies.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(search.toLowerCase()) ||
                         c.code.toLowerCase().includes(search.toLowerCase()) ||
                         c.description.toLowerCase().includes(search.toLowerCase());
    const matchesDomain = domainFilter === 'all' || c.domain_slug === domainFilter;
    const matchesLevel = levelFilter === 'all' || c.level === levelFilter;
    // Exclude already mapped competencies
    const alreadyMapped = mappings.some(m => m.competency_id === c.id);
    return matchesSearch && matchesDomain && matchesLevel && !alreadyMapped;
  });

  const domains = [...new Set(allCompetencies.map(c => c.domain_slug))].sort();

  const getLevelBadge = (level: string) => {
    const styles: Record<string, string> = {
      beginner: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
      intermediate: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
      advanced: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
    };
    return styles[level] || 'bg-gray-100 text-gray-800';
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <Navigation />
      <main id="main-content" className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div className="flex items-center gap-4">
            <Link href={`/admin/projects/${projectId}/edit`} className="text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <Link href="/admin/projects" className="text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 mb-2 inline-block">
                ← Back to Projects
              </Link>
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Competency Mappings</h1>
              <p className="mt-2 text-gray-600 dark:text-gray-400">
                {project?.title} - Define which competencies this project demonstrates
              </p>
            </div>
          </div>
          <Button onClick={() => setShowAddDialog(true)} className="w-full sm:w-auto">
            <Plus className="w-4 h-4 mr-2" />
            Add Competency Mapping
          </Button>
        </div>

        {/* Current Mappings */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Current Mappings</CardTitle>
            <CardDescription>{mappings.length} competenc{ mappings.length === 1 ? 'y' : 'ies' } linked to this project</CardDescription>
          </CardHeader>
          <CardContent>
            {mappings.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-gray-500 dark:text-gray-400 mb-4">No competency mappings yet</p>
                <Button onClick={() => setShowAddDialog(true)} variant="outline">
                  <Plus className="w-4 h-4 mr-2" />
                  Add First Mapping
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {mappings.map((mapping) => (
                  <div key={mapping.id} className="flex items-center justify-between p-4 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800/50">
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <div>
                        <h4 className="font-medium text-gray-900 dark:text-white truncate">{mapping.competencies.name}</h4>
                        <p className="text-sm text-gray-500 dark:text-gray-400 truncate max-w-md">{mapping.competencies.description}</p>
                        <p className="text-xs text-gray-400 dark:text-gray-500">{mapping.competencies.code}</p>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="secondary" className={getLevelBadge(mapping.competencies.level)}>
                          {mapping.competencies.level}
                        </Badge>
                        <Badge variant="outline">{mapping.competencies.domains?.name || mapping.competencies.domain_slug}</Badge>
                        {mapping.milestone_id && milestones.length > 0 && (
                          <Badge variant="secondary">
                            {milestones.find(m => m.id === mapping.milestone_id)?.title || 'Milestone'}
                          </Badge>
                        )}
                        <Badge variant="outline">Threshold: {mapping.min_score_threshold}%</Badge>
                        <Badge variant="outline">Weight: {mapping.weight}</Badge>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 ml-4">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleUpdateMapping(mapping)}
                        title="Edit mapping"
                      >
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDeleteMapping(mapping.id)}
                        title="Remove mapping"
                        className="text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Add Competency Dialog */}
        {showAddDialog && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
            <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Add Competency Mapping</CardTitle>
                  <Button variant="ghost" size="icon" onClick={() => setShowAddDialog(false)}>
                    <X className="w-5 h-5" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Search & Filters */}
                <div className="space-y-4">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <Input
                      placeholder="Search competencies..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                  <div className="flex gap-4">
                    <Select value={domainFilter} onValueChange={setDomainFilter}>
                      <SelectTrigger className="w-48">
                        <SelectValue placeholder="All Domains" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Domains</SelectItem>
                        {domains.map(domain => (
                          <SelectItem key={domain} value={domain}>{domain}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select value={levelFilter} onValueChange={setLevelFilter}>
                      <SelectTrigger className="w-48">
                        <SelectValue placeholder="All Levels" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Levels</SelectItem>
                        <SelectItem value="beginner">Beginner</SelectItem>
                        <SelectItem value="intermediate">Intermediate</SelectItem>
                        <SelectItem value="advanced">Advanced</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Competency List */}
                <div className="max-h-96 overflow-y-auto space-y-2">
                  {filteredCompetencies.length === 0 ? (
                    <p className="text-center text-gray-500 dark:text-gray-400 py-8">
                      {search || domainFilter !== 'all' || levelFilter !== 'all'
                        ? 'No competencies match your filters'
                        : 'All competencies are already mapped to this project'}
                    </p>
                  ) : (
                    filteredCompetencies.map((competency) => (
                      <Button
                        key={competency.id}
                        variant={selectedCompetencyId === competency.id ? 'default' : 'outline'}
                        className="w-full justify-start text-left p-3 h-auto gap-3"
                        onClick={() => setSelectedCompetencyId(
                          selectedCompetencyId === competency.id ? '' : competency.id
                        )}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-gray-900 dark:text-white truncate">{competency.name}</span>
                            <Badge variant="secondary" className={getLevelBadge(competency.level)}>
                              {competency.level}
                            </Badge>
                          </div>
                          <p className="text-sm text-gray-500 dark:text-gray-400 truncate">{competency.description}</p>
                          <p className="text-xs text-gray-400 dark:text-gray-500">{competency.code} • {competency.domains?.name || competency.domain_slug}</p>
                        </div>
                        {selectedCompetencyId === competency.id && (
                          <svg className="w-5 h-5 text-blue-600 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </svg>
                        )}
                      </Button>
                    ))
                  )}
                </div>

                {/* Configuration */}
                {selectedCompetencyId && (
                  <div className="border-t border-gray-200 dark:border-gray-700 pt-6 space-y-4">
                    <h4 className="font-medium text-gray-900 dark:text-white">Mapping Configuration</h4>
                    <div className="grid gap-4 md:grid-cols-3">
                      <div className="space-y-2">
                        <Label htmlFor="min_score_threshold">Minimum Score Threshold (%)</Label>
                        <Input
                          id="min_score_threshold"
                          type="number"
                          value={minScoreThreshold}
                          onChange={(e) => setMinScoreThreshold(parseInt(e.target.value) || 0)}
                          min="0"
                          max="100"
                        />
                        <p className="text-xs text-gray-500 dark:text-gray-400">Score needed to earn this competency</p>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="weight">Weight</Label>
                        <Input
                          id="weight"
                          type="number"
                          value={weight}
                          onChange={(e) => setWeight(parseFloat(e.target.value) || 1)}
                          min="0.1"
                          max="10"
                          step="0.1"
                        />
                        <p className="text-xs text-gray-500 dark:text-gray-400">Relative weight in competency calculation</p>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="milestone_id">Milestone (Optional)</Label>
                        <Select value={milestoneId} onValueChange={setMilestoneId}>
                          <SelectTrigger id="milestone_id">
                            <SelectValue placeholder="Any milestone" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="">Any milestone</SelectItem>
                            {milestones.map(m => (
                              <SelectItem key={m.id} value={m.id}>{m.title}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <p className="text-xs text-gray-500 dark:text-gray-400">Link to specific milestone</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Actions */}
                <div className="flex justify-end gap-4 border-t border-gray-200 dark:border-gray-700 pt-4">
                  <Button variant="outline" onClick={() => setShowAddDialog(false)}>
                    Cancel
                  </Button>
                  <Button
                    onClick={handleAddMapping}
                    disabled={!selectedCompetencyId || addingMapping}
                  >
                    {addingMapping ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin mr-2" />
                        Adding...
                      </>
                    ) : (
                      'Add Mapping'
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Info Card */}
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>How It Works</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-gray-600 dark:text-gray-400">
            <ul className="list-disc list-inside space-y-2">
              <li>Competency mappings define which skills this project demonstrates</li>
              <li>When a learner completes a project (submission approved), competency evidence is automatically awarded</li>
              <li><strong>Threshold:</strong> Minimum score (from rubric or validation) needed to earn the competency</li>
              <li><strong>Weight:</strong> Relative importance of this competency in the overall calculation</li>
              <li><strong>Milestone:</strong> Optionally link to a specific milestone for granular tracking</li>
              <li>Learners can view their earned competencies on their profile page</li>
            </ul>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}