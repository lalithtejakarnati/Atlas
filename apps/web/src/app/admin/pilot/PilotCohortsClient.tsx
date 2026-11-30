'use client';

import { Plus, Users, Calendar, Activity, Trash2, Edit, Eye, ChevronDown, ChevronUp } from 'lucide-react';
import Link from 'next/link';
import { useState, type FormEvent, type ChangeEvent } from 'react';

import { Button } from '@/components/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/dialog';
import { Input } from '@/components/input';
import { Label } from '@/components/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/select';

interface Cohort {
  id: string;
  name: string;
  description: string | null;
  start_date: string | null;
  end_date: string | null;
  status: 'draft' | 'active' | 'completed' | 'archived';
  created_by: string;
  created_at: string;
  updated_at: string;
  participants_count?: Array<{ count: number }>;
  created_by_profile?: {
    display_name: string | null;
    email: string | null;
  };
}

interface PilotCohortsClientProps {
  cohorts: Cohort[];
  userId: string;
}

const STATUS_STYLES: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
  active: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  completed: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  archived: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
};

export function PilotCohortsClient({ cohorts, userId }: PilotCohortsClientProps) {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newCohort, setNewCohort] = useState({
    name: '',
    description: '',
    start_date: '',
    end_date: '',
    status: 'draft' as 'draft' | 'active' | 'completed' | 'archived',
  });
  const [isCreating, setIsCreating] = useState(false);
  const [expandedCohort, setExpandedCohort] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const handleCreate = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsCreating(true);

    try {
      const response = await fetch('/api/admin/pilot/cohorts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newCohort),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to create cohort');
      }

      window.location.reload();
    } catch (error) {
      console.error('Create cohort error:', error);
      alert(error instanceof Error ? error.message : 'Failed to create cohort');
    } finally {
      setIsCreating(false);
    }
  };

  const handleDelete = async (cohortId: string) => {
    try {
      const response = await fetch(`/api/admin/pilot/cohorts/${cohortId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to delete cohort');
      }

      window.location.reload();
    } catch (error) {
      console.error('Delete cohort error:', error);
      alert(error instanceof Error ? error.message : 'Failed to delete cohort');
    }
  };

  const handleStatusChange = async (cohortId: string, newStatus: Cohort['status']) => {
    try {
      const response = await fetch(`/api/admin/pilot/cohorts/${cohortId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to update cohort');
      }

      window.location.reload();
    } catch (error) {
      console.error('Update cohort error:', error);
      alert(error instanceof Error ? error.message : 'Failed to update cohort');
    }
  };

  return (
    <div className="space-y-6">
      {/* Create Cohort Dialog */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Create New Pilot Cohort</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate}>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="name">Cohort Name</Label>
                <Input
                  id="name"
                  value={newCohort.name}
                  onChange={(e: ChangeEvent<HTMLInputElement>) => setNewCohort(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g., Fall 2026 Engineering Pilot"
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="description">Description</Label>
                <Input
                  id="description"
                  value={newCohort.description}
                  onChange={(e: ChangeEvent<HTMLInputElement>) => setNewCohort(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Optional description of the pilot cohort"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="start_date">Start Date</Label>
                <Input
                  id="start_date"
                  type="date"
                  value={newCohort.start_date}
                  onChange={(e: ChangeEvent<HTMLInputElement>) => setNewCohort(prev => ({ ...prev, start_date: e.target.value }))}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="end_date">End Date</Label>
                <Input
                  id="end_date"
                  type="date"
                  value={newCohort.end_date}
                  onChange={(e: ChangeEvent<HTMLInputElement>) => setNewCohort(prev => ({ ...prev, end_date: e.target.value }))}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="status">Initial Status</Label>
                <Select value={newCohort.status} onValueChange={(v: string) => setNewCohort(prev => ({ ...prev, status: v as any }))}>
                  <SelectTrigger id="status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="archived">Archived</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={isCreating || !newCohort.name.trim()}>
                {isCreating ? 'Creating...' : 'Create Cohort'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Cohorts List */}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Cohorts</h2>
        <Button onClick={() => setIsCreateOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          New Cohort
        </Button>
      </div>

      {cohorts.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">No pilot cohorts yet</h3>
            <p className="text-muted-foreground mb-6">Create your first pilot cohort to start the learner pilot program.</p>
            <Button onClick={() => setIsCreateOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Create Cohort
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {cohorts.map((cohort) => {
            const isExpanded = expandedCohort === cohort.id;
            const participantCount = cohort.participants_count?.[0]?.count || 0;

            return (
              <Card key={cohort.id} className={deleteConfirm === cohort.id ? 'border-destructive' : ''}>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <div className="flex items-center gap-4">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setExpandedCohort(isExpanded ? null : cohort.id)}
                      aria-label={isExpanded ? 'Collapse' : 'Expand'}
                    >
                      {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </Button>
                    <div>
                      <CardTitle className="text-lg">{cohort.name}</CardTitle>
                      <CardDescription className="text-sm">
                        {cohort.description || 'No description'}
                      </CardDescription>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-1 text-xs rounded-full ${STATUS_STYLES[cohort.status]}`}>
                      {cohort.status}
                    </span>
                    <Link href={`/admin/pilot/${cohort.id}`}>
                      <Button variant="ghost" size="icon" aria-label="View details">
                        <Eye className="h-4 w-4" />
                      </Button>
                    </Link>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeleteConfirm(cohort.id)}
                      aria-label="Delete cohort"
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </CardHeader>

                {deleteConfirm === cohort.id ? (
                  <CardContent className="flex items-center justify-end gap-2 p-4 border-t bg-destructive/5">
                    <p className="text-sm text-destructive">Delete "{cohort.name}"? This cannot be undone.</p>
                    <Button variant="ghost" size="sm" onClick={() => setDeleteConfirm(null)}>Cancel</Button>
                    <Button variant="destructive" size="sm" onClick={() => handleDelete(cohort.id)}>Delete</Button>
                  </CardContent>
                ) : (
                  <>
                    <CardContent className="pt-0">
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                        <div>
                          <p className="text-muted-foreground">Participants</p>
                          <p className="font-medium">{participantCount}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Start Date</p>
                          <p className="font-medium">{cohort.start_date ? new Date(cohort.start_date).toLocaleDateString() : 'Not set'}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">End Date</p>
                          <p className="font-medium">{cohort.end_date ? new Date(cohort.end_date).toLocaleDateString() : 'Not set'}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Created</p>
                          <p className="font-medium">{new Date(cohort.created_at).toLocaleDateString()}</p>
                        </div>
                      </div>

                      {cohort.status !== 'completed' && cohort.status !== 'archived' && (
                        <div className="mt-4 flex items-center gap-2">
                          <Label className="text-sm">Change status:</Label>
                          <Select value={cohort.status} onValueChange={(v: string) => handleStatusChange(cohort.id, v as any)}>
                            <SelectTrigger className="w-[180px]">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="draft">Draft</SelectItem>
                              <SelectItem value="active">Active</SelectItem>
                              <SelectItem value="completed">Completed</SelectItem>
                              <SelectItem value="archived">Archived</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                    </CardContent>

                    {isExpanded && (
                      <CardContent className="pt-4 border-t">
                        <Link href={`/admin/pilot/${cohort.id}`} className="inline-flex items-center gap-2 text-primary hover:underline">
                          <Activity className="h-4 w-4" />
                          View detailed analytics, participants, and feedback
                        </Link>
                      </CardContent>
                    )}
                  </>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}