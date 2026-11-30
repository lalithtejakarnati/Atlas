"use client";

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/button';
import { Card, CardContent } from '@/components/card';
import { Progress } from '@/components/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/tabs';
import { Badge } from '@/components/badge';
import { Loader2, CheckCircle, Clock, BookOpen, Award, AlertCircle, ChevronRight } from 'lucide-react';

// Called by: /apps/web/src/app/pilot/onboarding/page.tsx (line 134) via router.push('/pilot/journey')
// Called by: /apps/web/src/app/pilot/join/[token]/page.tsx (line 86) via router.push('/pilot/onboarding') -> then journey
// No existing file serves this purpose - this is the new learner journey dashboard
// Data schemas read: pilot_cohorts, cohort_assignments, participant_assignment_progress, pilot_participants
// User instruction: "ATLAS — PHASE 11: LEARNER PILOT IMPLEMENTATION - Implement operational functionality for running a real learner pilot including cohort management, learner journey, learning outcome measurement, analytics dashboard, feedback collection, privacy/security"

async function getAssignments(cohortId: string) {
  const res = await fetch(`/api/pilot/assignments?cohortId=${cohortId}`);
  if (!res.ok) return [];
  const data = await res.json();
  return data.assignments || [];
}

async function getAllParticipantProgress(participantId: string) {
  const res = await fetch(`/api/pilot/progress?participantId=${participantId}`);
  if (!res.ok) return [];
  const data = await res.json();
  return data.progress || [];
}

async function getParticipantByUserAndCohort(userId: string, cohortId: string) {
  const res = await fetch(`/api/pilot/participant?userId=${userId}&cohortId=${cohortId}`);
  if (!res.ok) return null;
  const data = await res.json();
  return data.participant;
}

async function getCohort(cohortId: string) {
  const res = await fetch(`/api/pilot/cohort/${cohortId}`);
  if (!res.ok) return null;
  const data = await res.json();
  return data.cohort;
}

function JourneyPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const cohortId = searchParams.get('cohortId');
  const [assignments, setAssignments] = useState<Array<any>>([]);
  const [progress, setProgress] = useState<Array<any>>([]);
  const [cohort, setCohort] = useState<any>(null);
  const [participant, setParticipant] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('all');

  useEffect(() => {
    const loadJourney = async () => {
      try {
        if (!cohortId) {
          setError('No cohort specified');
          return;
        }

        const res = await fetch('/api/auth/session');
        const session = await res.json();

        if (!session.user) {
          router.push('/auth/signin');
          return;
        }

        const participantData = await getParticipantByUserAndCohort(session.user.id, cohortId);
        if (!participantData) {
          setError('You are not enrolled in this cohort');
          return;
        }

        setParticipant(participantData);

        const [assignmentsData, progressData, cohortData] = await Promise.all([
          getAssignments(cohortId),
          getAllParticipantProgress(participantData.id),
          getCohort(cohortId),
        ]);

        setAssignments(assignmentsData);
        setProgress(progressData);
        setCohort(cohortData);
      } catch (err) {
        setError('Failed to load journey data');
      } finally {
        setLoading(false);
      }
    };

    loadJourney();
  }, [cohortId, router]);

  const getAssignmentProgress = (assignmentId: string) => {
    return progress.find(p => p.assignment_id === assignmentId);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge className="bg-green-100 text-green-800"><CheckCircle className="mr-1 h-3 w-3" />Completed</Badge>;
      case 'in_progress':
        return <Badge className="bg-blue-100 text-blue-800"><Clock className="mr-1 h-3 w-3" />In Progress</Badge>;
      case 'submitted':
        return <Badge className="bg-purple-100 text-purple-800"><Award className="mr-1 h-3 w-3" />Submitted</Badge>;
      case 'evaluated':
        return <Badge className="bg-indigo-100 text-indigo-800"><Award className="mr-1 h-3 w-3" />Evaluated</Badge>;
      default:
        return <Badge variant="outline"><BookOpen className="mr-1 h-3 w-3" />Not Started</Badge>;
    }
  };

  const getFilteredAssignments = () => {
    switch (activeTab) {
      case 'completed':
        return assignments.filter(a => {
          const p = getAssignmentProgress(a.id);
          return p && (p.status === 'completed' || p.status === 'evaluated');
        });
      case 'in_progress':
        return assignments.filter(a => getAssignmentProgress(a.id)?.status === 'in_progress');
      case 'upcoming':
        return assignments.filter(a => {
          const p = getAssignmentProgress(a.id);
          return !p || p.status === 'not_started';
        });
      default:
        return assignments;
    }
  };

  const overallProgress = assignments.length > 0
    ? (assignments.filter(a => {
        const p = getAssignmentProgress(a.id);
        return p && (p.status === 'completed' || p.status === 'evaluated');
      }).length / assignments.length) * 100
    : 0;

  const completedCount = assignments.filter(a => {
    const p = getAssignmentProgress(a.id);
    return p && (p.status === 'completed' || p.status === 'evaluated');
  }).length;

  const inProgressCount = assignments.filter(a => {
    const p = getAssignmentProgress(a.id);
    return p && p.status === 'in_progress';
  }).length;

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container mx-auto px-4 py-8">
          <div className="animate-pulse space-y-8">
            <div className="h-8 bg-muted rounded w-1/4" />
            <div className="h-4 bg-muted rounded w-1/2" />
            <div className="grid gap-4 md:grid-cols-3">
              {[1, 2, 3].map(i => (
                <div key={i} className="h-48 bg-muted rounded" />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6 text-center">
            <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
            <h1 className="text-2xl font-bold mb-2">Unable to Load Journey</h1>
            <p className="text-muted-foreground mb-6">{error}</p>
            <Button onClick={() => router.push('/dashboard')}>Go to Dashboard</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!cohort) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <Link href="/dashboard" className="text-sm text-muted-foreground hover:underline mb-1 inline-block">
                ← Dashboard
              </Link>
              <h1 className="text-2xl font-bold tracking-tight">{cohort.name}</h1>
              <p className="text-muted-foreground">{cohort.description}</p>
            </div>
            <div className="text-right">
              <div className="text-3xl font-bold text-primary">{Math.round(overallProgress)}%</div>
              <div className="text-sm text-muted-foreground">Overall Progress</div>
              <Progress value={overallProgress} className="w-48 mt-2" />
            </div>
          </div>
        </div>
      </div>

      <main className="container mx-auto px-4 py-8">
        <div className="grid gap-4 md:grid-cols-3 mb-8">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-green-100 rounded-lg">
                  <CheckCircle className="h-6 w-6 text-green-600" />
                </div>
                <div>
                  <div className="text-2xl font-bold">{completedCount}</div>
                  <div className="text-sm text-muted-foreground">Completed</div>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-blue-100 rounded-lg">
                  <Clock className="h-6 w-6 text-blue-600" />
                </div>
                <div>
                  <div className="text-2xl font-bold">{inProgressCount}</div>
                  <div className="text-sm text-muted-foreground">In Progress</div>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-purple-100 rounded-lg">
                  <BookOpen className="h-6 w-6 text-purple-600" />
                </div>
                <div>
                  <div className="text-2xl font-bold">{assignments.length}</div>
                  <div className="text-sm text-muted-foreground">Total Assignments</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-4 mb-6">
            <TabsTrigger value="all">All ({assignments.length})</TabsTrigger>
            <TabsTrigger value="upcoming">Upcoming ({assignments.filter(a => !getAssignmentProgress(a.id) || getAssignmentProgress(a.id)?.status === 'not_started').length})</TabsTrigger>
            <TabsTrigger value="in_progress">In Progress ({inProgressCount})</TabsTrigger>
            <TabsTrigger value="completed">Completed ({completedCount})</TabsTrigger>
          </TabsList>

          <TabsContent value="all" className="space-y-4">
            {getFilteredAssignments().map((assignment, index) => {
              const assignmentProgress = getAssignmentProgress(assignment.id);
              const status = assignmentProgress?.status || 'not_started';
              const isUnlocked = !assignment.unlock_at || new Date(assignment.unlock_at) <= new Date();
              const isAvailable = isUnlocked && (!assignment.prerequisites || assignment.prerequisites.length === 0 ||
                assignment.prerequisites.every((prereqId: string) => {
                  const prereqProgress = getAssignmentProgress(prereqId);
                  return prereqProgress && (prereqProgress.status === 'completed' || prereqProgress.status === 'evaluated');
                }));

              return (
                <Card key={assignment.id} className={!isAvailable ? 'opacity-50' : ''}>
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3 mb-2">
                          <span className="text-sm font-medium text-muted-foreground">#{assignment.order_index}</span>
                          <h3 className="font-semibold truncate">{assignment.title}</h3>
                          {getStatusBadge(status)}
                          {!isUnlocked && (
                            <Badge variant="secondary">Locked</Badge>
                          )}
                          {!isAvailable && isUnlocked && (
                            <Badge variant="outline">Prerequisites Required</Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground mb-3">{assignment.description}</p>
                        <div className="flex items-center gap-4 text-xs text-muted-foreground">
                          {assignment.due_date && (
                            <span className={new Date(assignment.due_date) < new Date() && status !== 'completed' ? 'text-destructive' : ''}>
                              Due: {new Date(assignment.due_date).toLocaleDateString()}
                            </span>
                          )}
                          {assignmentProgress && (
                            <>
                              {assignmentProgress.attempts > 0 && (
                                <span>Attempts: {assignmentProgress.attempts}</span>
                              )}
                              {assignmentProgress.hints_used > 0 && (
                                <span>Hints used: {assignmentProgress.hints_used}</span>
                              )}
                              {assignmentProgress.time_spent_seconds > 0 && (
                                <span>Time: {Math.round(assignmentProgress.time_spent_seconds / 60)} min</span>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {isAvailable && status !== 'completed' && status !== 'evaluated' && (
                          <Button
                            size="sm"
                            onClick={() => {
                              if (assignment.assignment_type === 'assessment') {
                                router.push(`/assessments/${assignment.assignment_id}?cohort=${cohortId}`);
                              } else if (assignment.assignment_type === 'project') {
                                router.push(`/projects/${assignment.assignment_id}?cohort=${cohortId}`);
                              } else if (assignment.assignment_type === 'challenge') {
                                router.push(`/challenges/${assignment.assignment_id}?cohort=${cohortId}`);
                              } else {
                                router.push(`/learning/${assignment.assignment_type}s/${assignment.assignment_id}?cohort=${cohortId}`);
                              }
                            }}
                          >
                            {status === 'in_progress' ? 'Continue' : 'Start'}
                            <ChevronRight className="ml-1 h-4 w-4" />
                          </Button>
                        )}
                        {status === 'completed' || status === 'evaluated' ? (
                          <Button variant="ghost" size="sm" onClick={() => {
                            if (assignment.assignment_type === 'assessment') {
                              router.push(`/assessments/${assignment.assignment_id}/results?cohort=${cohortId}`);
                            } else {
                              router.push(`/${assignment.assignment_type}s/${assignment.assignment_id}?cohort=${cohortId}`);
                            }
                          }}>
                            View Results
                          </Button>
                        ) : null}
                      </div>
                    </div>
                    {assignmentProgress && (status === 'completed' || status === 'evaluated') && assignmentProgress.score !== null && (
                      <div className="mt-4">
                        <div className="flex items-center justify-between text-sm mb-1">
                          <span>Score</span>
                          <span className="font-medium">
                            {assignmentProgress.score.toFixed(1)}%
                          </span>
                        </div>
                        <Progress value={assignmentProgress.score} className="h-2" />
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </TabsContent>

          <TabsContent value="upcoming" className="space-y-4">
            {getFilteredAssignments().map((assignment) => (
              <Card key={assignment.id}>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold">{assignment.title}</h3>
                      <p className="text-sm text-muted-foreground">{assignment.description}</p>
                    </div>
                    <Badge variant="outline">Upcoming</Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="in_progress" className="space-y-4">
            {getFilteredAssignments().map((assignment) => {
              const assignmentProgress = getAssignmentProgress(assignment.id);
              return (
                <Card key={assignment.id}>
                  <CardContent className="pt-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-semibold">{assignment.title}</h3>
                        <p className="text-sm text-muted-foreground">{assignment.description}</p>
                      </div>
                      <Button size="sm" onClick={() => router.push(`/${assignment.assignment_type}s/${assignment.assignment_id}?cohort=${cohortId}`)}>
                        Continue
                        <ChevronRight className="ml-1 h-4 w-4" />
                      </Button>
                    </div>
                    {assignmentProgress && (
                      <div className="mt-4">
                        <Progress value={(assignmentProgress.score || 0)} className="h-2" />
                        <div className="flex justify-between text-xs text-muted-foreground mt-1">
                          <span>Attempts: {assignmentProgress.attempts}</span>
                          <span>Hints: {assignmentProgress.hints_used}</span>
                          <span>Time: {Math.round(assignmentProgress.time_spent_seconds / 60)} min</span>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </TabsContent>

          <TabsContent value="completed" className="space-y-4">
            {getFilteredAssignments().map((assignment) => {
              const assignmentProgress = getAssignmentProgress(assignment.id);
              return (
                <Card key={assignment.id}>
                  <CardContent className="pt-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold">{assignment.title}</h3>
                          <CheckCircle className="h-4 w-4 text-green-500" />
                        </div>
                        {assignmentProgress && assignmentProgress.score !== null && (
                          <div className="flex items-center gap-4 text-sm text-muted-foreground mt-1">
                            <span>Score: {assignmentProgress.score.toFixed(1)}%</span>
                            <span>Attempts: {assignmentProgress.attempts}</span>
                          </div>
                        )}
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => router.push(`/${assignment.assignment_type}s/${assignment.assignment_id}/results?cohort=${cohortId}`)}>
                        View Results
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </TabsContent>
        </Tabs>

        {assignments.length === 0 && (
          <Card className="text-center py-12">
            <CardContent>
              <BookOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">No Assignments Yet</h3>
              <p className="text-muted-foreground">
                Your instructor hasn't added any assignments to this cohort yet.
              </p>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}

export default function JourneyPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-background">
        <div className="container mx-auto px-4 py-8">
          <div className="animate-pulse space-y-8">
            <div className="h-8 bg-muted rounded w-1/4" />
            <div className="h-4 bg-muted rounded w-1/2" />
            <div className="grid gap-4 md:grid-cols-3">
              {[1, 2, 3].map(i => (
                <div key={i} className="h-48 bg-muted rounded" />
              ))}
            </div>
          </div>
        </div>
      </div>
    }>
      <JourneyPageContent />
    </Suspense>
  );
}