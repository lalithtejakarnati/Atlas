/**
 * Phase 15: Learning Rooms - Room Sessions Component
 * Session scheduling, registration, and management
 */

'use client';

import React, { useState, useEffect, useCallback } from 'react';

import {
  RoomSession,
  RoomSessionRegistration,
  RoomSessionType,
  RoomSessionStatus,
  RoomRegistrationStatus,
  LearningRoom,
  RoomMembership,
} from '@/lib/rooms/types';

interface RoomSessionsProps {
  roomId: string;
  room: LearningRoom;
  membership: RoomMembership | null;
}

const SESSION_TYPE_LABELS: Record<RoomSessionType, string> = {
  discussion: 'Discussion',
  coding: 'Coding Session',
  workshop: 'Workshop',
  presentation: 'Presentation',
  office_hours: 'Office Hours',
  study_session: 'Study Session',
  pair_programming: 'Pair Programming',
};

const SESSION_TYPE_ICONS: Record<RoomSessionType, string> = {
  discussion: '💬',
  coding: '💻',
  workshop: '🛠️',
  presentation: '📊',
  office_hours: '👨‍🏫',
  study_session: '📚',
  pair_programming: '👥',
};

const STATUS_LABELS: Record<RoomSessionStatus, string> = {
  scheduled: 'Scheduled',
  live: 'Live Now',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

const STATUS_COLORS: Record<RoomSessionStatus, string> = {
  scheduled: 'bg-blue-100 text-blue-800',
  live: 'bg-green-100 text-green-800 animate-pulse',
  completed: 'bg-gray-100 text-gray-800',
  cancelled: 'bg-red-100 text-red-800',
};

const REGISTRATION_STATUS_LABELS: Record<RoomRegistrationStatus, string> = {
  registered: 'Registered',
  attended: 'Attended',
  cancelled: 'Cancelled',
  waitlisted: 'Waitlisted',
  no_show: 'No Show',
};

export function RoomSessions({ roomId, room, membership }: RoomSessionsProps) {
  const [sessions, setSessions] = useState<RoomSession[]>([]);
  const [registrations, setRegistrations] = useState<Record<string, RoomSessionRegistration>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<RoomSessionStatus | 'all'>('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedSession, setSelectedSession] = useState<RoomSession | null>(null);

  const isOwner = membership?.role === 'owner';
  const isModerator = ['owner', 'moderator'].includes(membership?.role || '');
  const canManage = isOwner || isModerator;
  const currentUserId = membership?.user_id;

  const fetchSessions = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (filterStatus !== 'all') params.set('status', filterStatus);

      const response = await fetch(`/api/rooms/${roomId}/sessions?${params.toString()}`);
      if (!response.ok) throw new Error('Failed to fetch sessions');

      const data = await response.json();
      setSessions(data.sessions || []);

      // Build registrations map
      const regMap: Record<string, RoomSessionRegistration> = {};
      data.sessions?.forEach((s: RoomSession) => {
        if (s.user_registration) {
          regMap[s.id] = s.user_registration;
        }
      });
      setRegistrations(regMap);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sessions');
    } finally {
      setLoading(false);
    }
  }, [roomId, filterStatus]);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  const handleRegister = async (sessionId: string) => {
    try {
      const response = await fetch(`/api/rooms/${roomId}/sessions/${sessionId}/register`, {
        method: 'POST',
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to register');
      }
      const data = await response.json();
      setRegistrations(prev => ({ ...prev, [sessionId]: data.registration }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to register');
    }
  };

  const handleCancelRegistration = async (sessionId: string) => {
    if (!confirm('Cancel your registration for this session?')) return;
    try {
      const response = await fetch(`/api/rooms/${roomId}/sessions/${sessionId}/register`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Failed to cancel registration');
      setRegistrations(prev => {
        const next = { ...prev };
        delete next[sessionId];
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to cancel registration');
    }
  };

  const handleSubmitFeedback = async (sessionId: string, rating: number, feedback: string) => {
    try {
      const response = await fetch(`/api/rooms/${roomId}/sessions/${sessionId}/register`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating, feedback }),
      });
      if (!response.ok) throw new Error('Failed to submit feedback');
      fetchSessions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit feedback');
    }
  };

  const handleSessionAction = async (sessionId: string, action: 'start' | 'end' | 'cancel') => {
    try {
      const response = await fetch(`/api/rooms/${roomId}/sessions/${sessionId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      if (!response.ok) throw new Error(`Failed to ${action} session`);
      fetchSessions();
      setSelectedSession(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${action} session`);
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    if (!confirm('Delete this session? This cannot be undone.')) return;
    try {
      const response = await fetch(`/api/rooms/${roomId}/sessions/${sessionId}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Failed to delete session');
      fetchSessions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete session');
    }
  };

  // Group sessions by status
  const groupedSessions = sessions.reduce((acc, session) => {
    const status = session.status;
    if (!acc[status]) acc[status] = [];
    acc[status].push(session);
    return acc;
  }, {} as Record<RoomSessionStatus, RoomSession[]>);

  const statusOrder: RoomSessionStatus[] = ['live', 'scheduled', 'completed', 'cancelled'];

  return (
    <div className="room-sessions flex-1 flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b bg-white">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Sessions</h2>
            <p className="text-sm text-gray-500">{sessions.length} sessions</p>
          </div>
          {canManage && (
            <button
              onClick={() => setShowCreateModal(true)}
              className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 text-sm font-medium"
            >
              Schedule Session
            </button>
          )}
        </div>

        {/* Filter Tabs */}
        <div className="mt-4 flex gap-2 overflow-x-auto">
          {(['all', 'live', 'scheduled', 'completed', 'cancelled'] as const).map(status => (
            <button
              key={status}
              onClick={() => setFilterStatus(status === 'all' ? 'all' : status)}
              className={`px-3 py-1.5 text-sm font-medium rounded-lg whitespace-nowrap transition-colors ${
                filterStatus === status
                  ? 'bg-blue-500 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {status === 'all' ? 'All' : STATUS_LABELS[status as RoomSessionStatus]}
            </button>
          ))}
        </div>
      </div>

      {/* Sessions List */}
      <div className="flex-1 overflow-y-auto p-4">
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="animate-pulse bg-white rounded-xl p-5 border">
                <div className="flex items-center justify-between">
                  <div className="h-6 bg-gray-200 rounded w-1/3"></div>
                  <div className="h-6 bg-gray-200 rounded w-24"></div>
                </div>
                <div className="mt-3 h-4 bg-gray-200 rounded w-1/2"></div>
                <div className="mt-3 flex gap-3">
                  <div className="h-8 bg-gray-200 rounded w-24"></div>
                  <div className="h-8 bg-gray-200 rounded w-24"></div>
                </div>
              </div>
            ))}
          </div>
        ) : sessions.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
            <div className="text-6xl mb-4">📅</div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No sessions scheduled</h3>
            <p className="text-gray-500 mb-6">Create a session to start collaborating</p>
            {canManage && (
              <button
                onClick={() => setShowCreateModal(true)}
                className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
              >
                Schedule First Session
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {statusOrder.map(status => {
              const statusSessions = groupedSessions[status] || [];
              if (statusSessions.length === 0) return null;

              return (
                <div key={status} className="space-y-3">
                  <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider">
                    {STATUS_LABELS[status]} ({statusSessions.length})
                  </h3>
                  <div className="space-y-3">
                    {statusSessions.map(session => (
                      <SessionCard
                        key={session.id}
                        session={session}
                        registration={registrations[session.id]}
                        currentUserId={currentUserId}
                        canManage={canManage}
                        isHost={session.host_id === currentUserId}
                        onRegister={handleRegister}
                        onCancelRegistration={handleCancelRegistration}
                        onSubmitFeedback={handleSubmitFeedback}
                        onAction={handleSessionAction}
                        onDelete={handleDeleteSession}
                        onClick={() => setSelectedSession(session)}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Session Modal */}
      {showCreateModal && (
        <CreateSessionModal
          roomId={roomId}
          roomName={room.name}
          isOpen={showCreateModal}
          onClose={() => setShowCreateModal(false)}
          onSuccess={() => { setShowCreateModal(false); fetchSessions(); }}
        />
      )}

      {/* Session Detail Modal */}
      {selectedSession && (
        <SessionDetailModal
          session={selectedSession}
          registration={registrations[selectedSession.id]}
          currentUserId={currentUserId}
          canManage={canManage}
          isHost={selectedSession.host_id === currentUserId}
          onClose={() => setSelectedSession(null)}
          onAction={handleSessionAction}
          onDelete={handleDeleteSession}
          onRegister={handleRegister}
          onCancelRegistration={handleCancelRegistration}
          onSubmitFeedback={handleSubmitFeedback}
        />
      )}
    </div>
  );
}

interface SessionCardProps {
  session: RoomSession;
  registration: RoomSessionRegistration | undefined;
  currentUserId: string | undefined;
  canManage: boolean;
  isHost: boolean;
  onRegister: (sessionId: string) => void;
  onCancelRegistration: (sessionId: string) => void;
  onSubmitFeedback: (sessionId: string, rating: number, feedback: string) => void;
  onAction: (sessionId: string, action: 'start' | 'end' | 'cancel') => void;
  onDelete: (sessionId: string) => void;
  onClick: () => void;
}

function SessionCard({
  session,
  registration,
  currentUserId,
  canManage,
  isHost,
  onRegister,
  onCancelRegistration,
  onSubmitFeedback,
  onAction,
  onDelete,
  onClick
}: SessionCardProps) {
  const isRegistered = !!registration;
  const isAttended = registration?.status === 'attended';
  const canGiveFeedback = isRegistered && isAttended && !registration.feedback_rating;
  const isFull = session.max_capacity && session.attendee_count && session.attendee_count >= session.max_capacity;
  const isPast = new Date(session.scheduled_at) < new Date() && session.status !== 'live';

  return (
    <article
      className="session-card bg-white rounded-xl border p-5 hover:shadow-md transition-shadow cursor-pointer"
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); }}}
    >
      <div className="flex items-start gap-4">
        <div className="flex-shrink-0 w-14 h-14 rounded-xl bg-blue-50 flex items-center justify-center text-2xl">
          {SESSION_TYPE_ICONS[session.session_type]}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h4 className="font-semibold text-gray-900 truncate">{session.title}</h4>
            <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${STATUS_COLORS[session.status]}`}>
              {STATUS_LABELS[session.status]}
            </span>
          </div>

          {session.description && (
            <p className="text-sm text-gray-500 mt-1 line-clamp-2">{session.description}</p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-gray-500">
            <span className="flex items-center gap-1">
              📅 {new Date(session.scheduled_at).toLocaleDateString()}
            </span>
            <span className="flex items-center gap-1">
              🕐 {new Date(session.scheduled_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
            <span className="flex items-center gap-1">
              ⏱️ {session.duration_minutes} min
            </span>
            {session.max_capacity && (
              <span className="flex items-center gap-1">
                👥 {session.attendee_count || 0}/{session.max_capacity}
              </span>
            )}
          </div>

          {session.tags.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {session.tags.map(tag => (
                <span key={tag} className="px-2 py-0.5 text-xs bg-gray-100 text-gray-700 rounded">{tag}</span>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col items-end gap-2">
          {session.status === 'live' && (
            <button
              onClick={(e) => { e.stopPropagation(); onAction(session.id, 'end'); }}
              className="px-3 py-1.5 bg-green-500 text-white rounded-lg text-sm hover:bg-green-600"
            >
              End Session
            </button>
          )}

          {session.status === 'scheduled' && !isPast && (
            <div className="flex flex-col gap-1">
              {isRegistered ? (
                <button
                  onClick={(e) => { e.stopPropagation(); onCancelRegistration(session.id); }}
                  className="px-3 py-1.5 border border-gray-300 text-gray-700 rounded-lg text-sm hover:bg-gray-50"
                >
                  Cancel Registration
                </button>
              ) : !isFull && (
                <button
                  onClick={(e) => { e.stopPropagation(); onRegister(session.id); }}
                  className="px-3 py-1.5 bg-blue-500 text-white rounded-lg text-sm hover:bg-blue-600"
                >
                  Register
                </button>
              )}

              {canGiveFeedback && (
                <FeedbackPrompt
                  sessionId={session.id}
                  onSubmit={onSubmitFeedback}
                />
              )}

              {canManage && isHost && (
                <div className="flex gap-1">
                  <button
                    onClick={(e) => { e.stopPropagation(); onAction(session.id, 'start'); }}
                    className="px-3 py-1.5 bg-green-500 text-white rounded-lg text-sm hover:bg-green-600"
                  >
                    Start
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); onAction(session.id, 'cancel'); }}
                    className="px-3 py-1.5 border border-red-300 text-red-600 rounded-lg text-sm hover:bg-red-50"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          )}

          {canManage && isHost && session.status !== 'live' && (
            <button
              onClick={(e) => { e.stopPropagation(); onDelete(session.id); }}
              className="px-3 py-1.5 border border-gray-300 text-gray-500 rounded-lg text-sm hover:bg-gray-50"
            >
              Delete
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function FeedbackPrompt({ sessionId, onSubmit }: { sessionId: string; onSubmit: (sessionId: string, rating: number, feedback: string) => void }) {
  const [show, setShow] = useState(false);
  const [rating, setRating] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!rating) return;
    setSubmitting(true);
    try {
      await onSubmit(sessionId, rating, feedback);
      setShow(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative">
      <button
        onClick={(e) => { e.stopPropagation(); setShow(!show); }}
        className="px-3 py-1.5 border border-yellow-300 text-yellow-700 rounded-lg text-sm hover:bg-yellow-50"
      >
        ⭐ Rate
      </button>

      {show && (
        <div className="absolute bottom-full right-0 mb-2 w-72 bg-white rounded-lg shadow-lg border p-4 z-10">
          <h5 className="font-medium mb-3">Rate this session</h5>
          <div className="flex justify-center gap-1 mb-3">
            {[1, 2, 3, 4, 5].map(star => (
              <button
                key={star}
                onClick={() => setRating(star)}
                className={`text-2xl ${star <= rating ? 'text-yellow-400' : 'text-gray-300'} hover:text-yellow-400`}
              >
                ★
              </button>
            ))}
          </div>
          <textarea
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="Optional feedback..."
            rows={2}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm mb-3 focus:ring-2 focus:ring-blue-500"
          />
          <div className="flex gap-2">
            <button
              onClick={() => setShow(false)}
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={!rating || submitting}
              className="flex-1 px-3 py-2 bg-blue-500 text-white rounded-lg text-sm hover:bg-blue-600 disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

interface CreateSessionModalProps {
  roomId: string;
  roomName: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

function CreateSessionModal({ roomId, roomName, isOpen, onClose, onSuccess }: CreateSessionModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [sessionType, setSessionType] = useState<RoomSessionType>('discussion');
  const [scheduledAt, setScheduledAt] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [maxCapacity, setMaxCapacity] = useState('');
  const [tags, setTags] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/rooms/${roomId}/sessions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          session_type: sessionType,
          scheduled_at: scheduledAt,
          duration_minutes: durationMinutes,
          max_capacity: maxCapacity ? parseInt(maxCapacity) : undefined,
          tags: tags.split(',').map(t => t.trim()).filter(Boolean),
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to create session');
      }

      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create session');
    } finally {
      setLoading(false);
    }
  };

  // Default to tomorrow at 7pm
  const defaultDate = new Date();
  defaultDate.setDate(defaultDate.getDate() + 1);
  defaultDate.setHours(19, 0, 0, 0);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold">Schedule Session in {roomName}</h2>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded">✕</button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Title *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., React Workshop: Hooks Deep Dive"
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Type</label>
              <select
                value={sessionType}
                onChange={(e) => setSessionType(e.target.value as RoomSessionType)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                {Object.entries(SESSION_TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{SESSION_TYPE_ICONS[value as RoomSessionType]} {label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Duration (minutes)</label>
              <select
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(parseInt(e.target.value))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value={30}>30 min</option>
                <option value={60}>60 min</option>
                <option value={90}>90 min</option>
                <option value={120}>120 min</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Date & Time *</label>
            <input
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              defaultValue={defaultDate.toISOString().slice(0, 16)}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Max Capacity (optional)</label>
              <input
                type="number"
                value={maxCapacity}
                onChange={(e) => setMaxCapacity(e.target.value)}
                placeholder="Unlimited"
                min="1"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Tags (comma separated)</label>
              <input
                type="text"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="react, hooks, workshop"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {error && (
            <div className="p-3 bg-red-50 text-red-700 rounded-lg text-sm">{error}</div>
          )}

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !title.trim() || !scheduledAt}
              className="flex-1 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50"
            >
              {loading ? 'Creating...' : 'Create Session'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface SessionDetailModalProps {
  session: RoomSession;
  registration: RoomSessionRegistration | undefined;
  currentUserId: string | undefined;
  canManage: boolean;
  isHost: boolean;
  onClose: () => void;
  onAction: (sessionId: string, action: 'start' | 'end' | 'cancel') => void;
  onDelete: (sessionId: string) => void;
  onRegister: (sessionId: string) => void;
  onCancelRegistration: (sessionId: string) => void;
  onSubmitFeedback: (sessionId: string, rating: number, feedback: string) => void;
}

function SessionDetailModal({
  session,
  registration,
  currentUserId,
  canManage,
  isHost,
  onClose,
  onAction,
  onDelete,
  onRegister,
  onCancelRegistration,
  onSubmitFeedback
}: SessionDetailModalProps) {
  const isRegistered = !!registration;
  const isAttended = registration?.status === 'attended';
  const canGiveFeedback = isRegistered && isAttended && !registration.feedback_rating;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-lg font-semibold">{session.title}</h2>
            <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${STATUS_COLORS[session.status]}`}>
              {STATUS_LABELS[session.status]}
            </span>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded">✕</button>
        </div>

        <div className="space-y-6">
          {session.description && (
            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-1">Description</h3>
              <p className="text-gray-900">{session.description}</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-gray-500">Date & Time</p>
              <p className="font-medium">
                {new Date(session.scheduled_at).toLocaleDateString()} at {new Date(session.scheduled_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
            <div>
              <p className="text-gray-500">Duration</p>
              <p className="font-medium">{session.duration_minutes} minutes</p>
            </div>
            <div>
              <p className="text-gray-500">Type</p>
              <p className="font-medium">{SESSION_TYPE_ICONS[session.session_type]} {SESSION_TYPE_LABELS[session.session_type]}</p>
            </div>
            {session.max_capacity && (
              <div>
                <p className="text-gray-500">Capacity</p>
                <p className="font-medium">{session.attendee_count || 0} / {session.max_capacity}</p>
              </div>
            )}
            {session.is_recorded && (
              <div>
                <p className="text-gray-500">Recording</p>
                <p className="font-medium text-green-600">This session will be recorded</p>
              </div>
            )}
          </div>

          {session.tags.length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-1">Tags</h3>
              <div className="flex flex-wrap gap-1">
                {session.tags.map(tag => (
                  <span key={tag} className="px-2 py-0.5 text-xs bg-gray-100 text-gray-700 rounded">{tag}</span>
                ))}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="pt-4 border-t flex flex-wrap gap-3">
            {session.status === 'scheduled' && (
              <>
                {isRegistered ? (
                  <button
                    onClick={() => onCancelRegistration(session.id)}
                    className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                  >
                    Cancel Registration
                  </button>
                ) : (
                  <button
                    onClick={() => onRegister(session.id)}
                    className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
                  >
                    Register
                  </button>
                )}

                {canGiveFeedback && (
                  <FeedbackPrompt
                    sessionId={session.id}
                    onSubmit={onSubmitFeedback}
                  />
                )}

                {canManage && isHost && (
                  <>
                    <button
                      onClick={() => onAction(session.id, 'start')}
                      className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600"
                    >
                      Start Session
                    </button>
                    <button
                      onClick={() => onAction(session.id, 'cancel')}
                      className="px-4 py-2 border border-red-300 text-red-600 rounded-lg hover:bg-red-50"
                    >
                      Cancel Session
                    </button>
                  </>
                )}
              </>
            )}

            {session.status === 'live' && canManage && isHost && (
              <button
                onClick={() => onAction(session.id, 'end')}
                className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600"
              >
                End Session
              </button>
            )}

            {canManage && isHost && session.status !== 'live' && (
              <button
                onClick={() => onDelete(session.id)}
                className="px-4 py-2 border border-gray-300 text-gray-500 rounded-lg hover:bg-gray-50 ml-auto"
              >
                Delete Session
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}