'use client';

import {
  Users, Activity, MessageSquare, Calendar, ArrowLeft, Download, Filter,
  CheckCircle, XCircle, Clock, TrendingUp, AlertCircle
} from 'lucide-react';
import Link from 'next/link';
import { useState, useMemo } from 'react';

import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/tabs';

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
  participants: Array<{
    id: string;
    user_id: string;
    enrolled_at: string;
    baseline_completed: boolean;
    final_completed: boolean;
    consent_given: boolean;
    user?: {
      id: string;
      display_name: string | null;
      email?: string | null;
    };
  }>;
  created_by_profile?: {
    display_name: string | null;
    email?: string | null;
  };
}

interface AnalyticsEvent {
  id: string;
  event_type: string;
  created_at: string;
  user_id: string;
  payload: Record<string, any>;
}

interface Feedback {
  id: string;
  user_id: string;
  context_type: string;
  context_id: string | null;
  rating: number;
  feedback_text: string | null;
  category: string;
  created_at: string;
  user?: {
    display_name: string | null;
    email: string | null;
  };
}

interface CohortDetailClientProps {
  cohort: Cohort;
  analyticsEvents: AnalyticsEvent[];
  feedback: Feedback[];
}

const STATUS_STYLES: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
  active: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  completed: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  archived: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
};

const EVENT_TYPE_LABELS: Record<string, string> = {
  lesson_started: 'Lesson Started',
  lesson_completed: 'Lesson Completed',
  exercise_started: 'Exercise Started',
  exercise_completed: 'Exercise Completed',
  code_execution_started: 'Code Execution Started',
  code_execution_succeeded: 'Code Execution Succeeded',
  code_execution_failed: 'Code Execution Failed',
  sql_execution_started: 'SQL Execution Started',
  sql_execution_succeeded: 'SQL Execution Succeeded',
  sql_execution_failed: 'SQL Execution Failed',
  hint_requested: 'Hint Requested',
  assessment_started: 'Assessment Started',
  assessment_submitted: 'Assessment Submitted',
  onboarding_step_completed: 'Onboarding Step',
  onboarding_completed: 'Onboarding Completed',
  journey_selected: 'Journey Selected',
  project_started: 'Project Started',
  project_submitted: 'Project Submitted',
  feedback_submitted: 'Feedback Submitted',
  error_boundary_caught: 'Error Caught',
  page_view: 'Page View',
};

export function CohortDetailClient({ cohort, analyticsEvents, feedback }: CohortDetailClientProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'participants' | 'analytics' | 'feedback'>('overview');

  const handleTabChange = (value: 'overview' | 'participants' | 'analytics' | 'feedback') => {
    setActiveTab(value);
  };
  const [eventFilter, setEventFilter] = useState<string>('all');
  const [feedbackFilter, setFeedbackFilter] = useState<string>('all');

  // Compute metrics
  const metrics = useMemo(() => {
    const participants = cohort.participants || [];
    const totalParticipants = participants.length;
    const activeParticipants = participants.filter(p =>
      new Date(p.enrolled_at) > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    ).length;
    const baselineCompleted = participants.filter(p => p.baseline_completed).length;
    const finalCompleted = participants.filter(p => p.final_completed).length;
    const consentGiven = participants.filter(p => p.consent_given).length;

    // Event counts
    const eventsByType = analyticsEvents.reduce((acc, e) => {
      acc[e.event_type] = (acc[e.event_type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    // Unique active users (from events in last 7 days)
    const recentEvents = analyticsEvents.filter(e =>
      new Date(e.created_at) > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    );
    const uniqueActiveUsers = new Set(recentEvents.map(e => e.user_id)).size;

    // Exercise completion rate
    const exerciseStarted = eventsByType.exercise_started || 0;
    const exerciseCompleted = eventsByType.exercise_completed || 0;
    const exerciseCompletionRate = exerciseStarted > 0 ? Math.round((exerciseCompleted / exerciseStarted) * 100) : 0;

    // Lesson completion rate
    const lessonStarted = eventsByType.lesson_started || 0;
    const lessonCompleted = eventsByType.lesson_completed || 0;
    const lessonCompletionRate = lessonStarted > 0 ? Math.round((lessonCompleted / lessonStarted) * 100) : 0;

    // Error rate
    const errors = eventsByType.error_boundary_caught || 0;
    const totalEvents = analyticsEvents.length;
    const errorRate = totalEvents > 0 ? ((errors / totalEvents) * 100).toFixed(2) : '0';

    // Feedback metrics
    const avgRating = feedback.length > 0
      ? (feedback.reduce((sum, f) => sum + f.rating, 0) / feedback.length).toFixed(1)
      : '0';
    const feedbackByCategory = feedback.reduce((acc, f) => {
      acc[f.category] = (acc[f.category] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    return {
      totalParticipants,
      activeParticipants,
      baselineCompleted,
      finalCompleted,
      consentGiven,
      uniqueActiveUsers,
      exerciseCompletionRate,
      lessonCompletionRate,
      errorRate,
      avgRating,
      totalEvents: analyticsEvents.length,
      eventsByType,
      feedbackByCategory,
      // Store raw counts for display
      lessonStarted,
      lessonCompleted,
      exerciseStarted,
      exerciseCompleted,
    };
  }, [cohort.participants, analyticsEvents, feedback]);

  const filteredEvents = useMemo(() => {
    if (eventFilter === 'all') return analyticsEvents;
    return analyticsEvents.filter(e => e.event_type === eventFilter);
  }, [analyticsEvents, eventFilter]);

  const filteredFeedback = useMemo(() => {
    if (feedbackFilter === 'all') return feedback;
    return feedback.filter(f => f.category === feedbackFilter);
  }, [feedback, feedbackFilter]);

  const eventTypes = useMemo(() => {
    const types = new Set(analyticsEvents.map(e => e.event_type));
    return Array.from(types).sort();
  }, [analyticsEvents]);

  const feedbackCategories = useMemo(() => {
    const cats = new Set(feedback.map(f => f.category));
    return Array.from(cats).sort();
  }, [feedback]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/admin/pilot" className="text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-3xl font-bold">{cohort.name}</h1>
            <p className="text-muted-foreground">{cohort.description || 'No description'}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className={`px-3 py-1 rounded-full text-sm ${STATUS_STYLES[cohort.status]}`}>
            {cohort.status}
          </span>
        </div>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Participants</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.totalParticipants}</div>
            <p className="text-xs text-muted-foreground">{metrics.consentGiven} consented</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Active (7 days)</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.activeParticipants}</div>
            <p className="text-xs text-muted-foreground">{metrics.uniqueActiveUsers} with events</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Lesson Completion</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.lessonCompletionRate}%</div>
            <p className="text-xs text-muted-foreground">{metrics.lessonCompleted || 0} / {metrics.lessonStarted || 0} lessons</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Exercise Completion</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.exerciseCompletionRate}%</div>
            <p className="text-xs text-muted-foreground">{metrics.exerciseCompleted || 0} / {metrics.exerciseStarted || 0} exercises</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="participants">Participants ({metrics.totalParticipants})</TabsTrigger>
          <TabsTrigger value="analytics">Analytics ({metrics.totalEvents})</TabsTrigger>
          <TabsTrigger value="feedback">Feedback ({feedback.length})</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Cohort Info */}
            <Card>
              <CardHeader>
                <CardTitle>Cohort Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-2">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Status</span>
                    <Badge variant="outline" className={STATUS_STYLES[cohort.status]}>
                      {cohort.status.charAt(0).toUpperCase() + cohort.status.slice(1)}
                    </Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Start Date</span>
                    <span>{cohort.start_date ? new Date(cohort.start_date).toLocaleDateString() : 'Not set'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">End Date</span>
                    <span>{cohort.end_date ? new Date(cohort.end_date).toLocaleDateString() : 'Not set'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Created</span>
                    <span>{new Date(cohort.created_at).toLocaleDateString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Created By</span>
                    <span>{cohort.created_by_profile?.display_name || cohort.created_by_profile?.email || 'Unknown'}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Progress Summary */}
            <Card>
              <CardHeader>
                <CardTitle>Participant Progress</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="text-center p-4 bg-muted rounded-lg">
                    <div className="text-3xl font-bold text-green-600">{metrics.baselineCompleted}</div>
                    <div className="text-sm text-muted-foreground">Baseline Completed</div>
                    <div className="text-xs text-muted-foreground">{metrics.totalParticipants > 0 ? Math.round((metrics.baselineCompleted / metrics.totalParticipants) * 100) : 0}%</div>
                  </div>
                  <div className="text-center p-4 bg-muted rounded-lg">
                    <div className="text-3xl font-bold text-blue-600">{metrics.finalCompleted}</div>
                    <div className="text-sm text-muted-foreground">Final Assessment</div>
                    <div className="text-xs text-muted-foreground">{metrics.totalParticipants > 0 ? Math.round((metrics.finalCompleted / metrics.totalParticipants) * 100) : 0}%</div>
                  </div>
                  <div className="text-center p-4 bg-muted rounded-lg">
                    <div className="text-3xl font-bold text-purple-600">{metrics.consentGiven}</div>
                    <div className="text-sm text-muted-foreground">Consent Given</div>
                    <div className="text-xs text-muted-foreground">{metrics.totalParticipants > 0 ? Math.round((metrics.consentGiven / metrics.totalParticipants) * 100) : 0}%</div>
                  </div>
                  <div className="text-center p-4 bg-muted rounded-lg">
                    <div className="text-3xl font-bold {parseFloat(metrics.errorRate) > 1 ? 'text-red-600' : 'text-green-600'}">{metrics.errorRate}%</div>
                    <div className="text-sm text-muted-foreground">Error Rate</div>
                    <div className="text-xs text-muted-foreground">{analyticsEvents.filter(e => e.event_type === 'error_boundary_caught').length} errors</div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Feedback Summary */}
            <Card>
              <CardHeader>
                <CardTitle>Feedback Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="text-center">
                    <div className="text-4xl font-bold">{metrics.avgRating}</div>
                    <div className="text-sm text-muted-foreground">Average Rating (1-5)</div>
                  </div>
                  <div className="text-center">
                    <div className="text-4xl font-bold">{feedback.length}</div>
                    <div className="text-sm text-muted-foreground">Total Responses</div>
                  </div>
                </div>
                <div className="space-y-2">
                  {Object.entries(metrics.feedbackByCategory).map(([category, count]) => (
                    <div key={category} className="flex items-center justify-between text-sm">
                      <span className="capitalize">{category}</span>
                      <span className="font-medium">{count}</span>
                    </div>
                  ))}
                  {Object.keys(metrics.feedbackByCategory).length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-4">No feedback yet</p>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Event Types Distribution */}
            <Card>
              <CardHeader>
                <CardTitle>Event Distribution</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 max-h-96 overflow-y-auto">
                {Object.entries(metrics.eventsByType)
                  .sort(([, a], [, b]) => b - a)
                  .slice(0, 15)
                  .map(([type, count]) => {
                    const percentage = metrics.totalEvents > 0 ? Math.round((count / metrics.totalEvents) * 100) : 0;
                    return (
                      <div key={type} className="flex items-center justify-between text-sm">
                        <span className="flex-1 truncate pr-2">{EVENT_TYPE_LABELS[type] || type}</span>
                        <div className="flex items-center gap-2 w-48">
                          <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                            <div
                              className="h-full bg-primary"
                              style={{ width: `${percentage}%` }}
                            />
                          </div>
                          <span className="text-muted-foreground w-12 text-right">{count} ({percentage}%)</span>
                        </div>
                      </div>
                    );
                  })}
                {Object.keys(metrics.eventsByType).length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-4">No events recorded yet</p>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Participants Tab */}
        <TabsContent value="participants" className="space-y-4">
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left p-4 font-medium text-muted-foreground">Participant</th>
                      <th className="text-left p-4 font-medium text-muted-foreground">Email</th>
                      <th className="text-left p-4 font-medium text-muted-foreground">Enrolled</th>
                      <th className="text-left p-4 font-medium text-muted-foreground">Baseline</th>
                      <th className="text-left p-4 font-medium text-muted-foreground">Final</th>
                      <th className="text-left p-4 font-medium text-muted-foreground">Consent</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cohort.participants.map((participant) => (
                      <tr key={participant.id} className="border-b last:border-0">
                        <td className="p-4">{participant.user?.display_name || 'Unnamed'}</td>
                        <td className="p-4 text-muted-foreground">{participant.user?.email || 'N/A'}</td>
                        <td className="p-4 text-muted-foreground">{new Date(participant.enrolled_at).toLocaleDateString()}</td>
                        <td className="p-4">
                          {participant.baseline_completed ? (
                            <CheckCircle className="h-5 w-5 text-green-600" />
                          ) : (
                            <XCircle className="h-5 w-5 text-muted-foreground" />
                          )}
                        </td>
                        <td className="p-4">
                          {participant.final_completed ? (
                            <CheckCircle className="h-5 w-5 text-blue-600" />
                          ) : (
                            <XCircle className="h-5 w-5 text-muted-foreground" />
                          )}
                        </td>
                        <td className="p-4">
                          {participant.consent_given ? (
                            <CheckCircle className="h-5 w-5 text-purple-600" />
                          ) : (
                            <AlertCircle className="h-5 w-5 text-orange-600" />
                          )}
                        </td>
                      </tr>
                    ))}
                    {cohort.participants.length === 0 && (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-muted-foreground">
                          No participants enrolled yet
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Analytics Tab */}
        <TabsContent value="analytics" className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-medium">Recent Events</h3>
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-muted-foreground" />
              <Select value={eventFilter} onValueChange={setEventFilter}>
                <SelectTrigger className="w-[200px]">
                  <SelectValue placeholder="All events" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Events</SelectItem>
                  {eventTypes.map(type => (
                    <SelectItem key={type} value={type}>
                      {EVENT_TYPE_LABELS[type] || type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left p-4 font-medium text-muted-foreground">Time</th>
                      <th className="text-left p-4 font-medium text-muted-foreground">User</th>
                      <th className="text-left p-4 font-medium text-muted-foreground">Event</th>
                      <th className="text-left p-4 font-medium text-muted-foreground">Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEvents.slice(0, 100).map((event) => (
                      <tr key={event.id} className="border-b last:border-0">
                        <td className="p-4 text-sm text-muted-foreground">
                          {new Date(event.created_at).toLocaleString()}
                        </td>
                        <td className="p-4 text-sm text-muted-foreground">{event.user_id.slice(0, 8)}...</td>
                        <td className="p-4">
                          <Badge variant="outline">{EVENT_TYPE_LABELS[event.event_type] || event.event_type}</Badge>
                        </td>
                        <td className="p-4 text-sm text-muted-foreground max-w-xs truncate">
                          {JSON.stringify(event.payload).slice(0, 100)}
                        </td>
                      </tr>
                    ))}
                    {filteredEvents.length === 0 && (
                      <tr>
                        <td colSpan={4} className="p-8 text-center text-muted-foreground">
                          No events found
                        </td>
                      </tr>
                    )}
                    {filteredEvents.length > 100 && (
                      <tr>
                        <td colSpan={4} className="p-4 text-center text-sm text-muted-foreground">
                          Showing 100 of {filteredEvents.length} events
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Feedback Tab */}
        <TabsContent value="feedback" className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-medium">Feedback Responses</h3>
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-muted-foreground" />
              <Select value={feedbackFilter} onValueChange={setFeedbackFilter}>
                <SelectTrigger className="w-[200px]">
                  <SelectValue placeholder="All categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {feedbackCategories.map(cat => (
                    <SelectItem key={cat} value={cat}>
                      {cat.charAt(0).toUpperCase() + cat.slice(1)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <Card>
            <CardContent className="p-0">
              <div className="divide-y">
                {filteredFeedback.map((item) => (
                  <div key={item.id} className="p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <span className="font-medium">{item.user?.display_name || 'Anonymous'}</span>
                          <span className="text-sm text-muted-foreground">{item.user?.email || 'N/A'}</span>
                          <Badge variant="outline" className="capitalize">{item.category}</Badge>
                          <div className="flex items-center gap-1 text-yellow-500">
                            {Array.from({ length: 5 }, (_, i) => (
                              <span key={i} className={i < item.rating ? 'text-yellow-500' : 'text-muted-foreground'}>★</span>
                            ))}
                          </div>
                          <span className="text-sm text-muted-foreground">
                            {new Date(item.created_at).toLocaleString()}
                          </span>
                        </div>
                        <div className="text-sm text-muted-foreground">
                          <span className="font-medium capitalize">{item.context_type}</span>
                          {item.context_id && <span className="ml-2 font-mono text-xs">{item.context_id.slice(0, 8)}...</span>}
                        </div>
                        {item.feedback_text && (
                          <p className="mt-2 text-sm">{item.feedback_text}</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                {filteredFeedback.length === 0 && (
                  <div className="p-8 text-center text-muted-foreground">
                    <MessageSquare className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
                    <p>No feedback responses yet</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}