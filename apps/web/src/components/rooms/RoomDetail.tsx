/**
 * Phase 15: Learning Rooms - Room Detail Component
 * Main room view with tabs for chat, members, sessions, settings
 */

'use client';

import { useRouter, useParams } from 'next/navigation';
import React, { useState, useEffect, useRef, useCallback } from 'react';

import {
  LearningRoom,
  RoomInvitation,
  RoomMembership,
  RoomMessage,
  RoomRole,
  RoomSession,
  MessageType,
} from '@/lib/rooms/types';

import { CreateRoomModal } from './CreateRoomModal';
import { RoomChat } from './RoomChat';
import { RoomMembers } from './RoomMembers';
import { RoomSessions } from './RoomSessions';
import { RoomSettings } from './RoomSettings';

type Tab = 'chat' | 'members' | 'sessions' | 'settings';

const TAB_LABELS: Record<Tab, string> = {
  chat: 'Chat',
  members: 'Members',
  sessions: 'Sessions',
  settings: 'Settings',
};

const TAB_ICONS: Record<Tab, string> = {
  chat: '💬',
  members: '👥',
  sessions: '📅',
  settings: '⚙️',
};

export function RoomDetail() {
  const router = useRouter();
  const params = useParams();
  const roomId = params.id as string;

  const [room, setRoom] = useState<LearningRoom | null>(null);
  const [membership, setMembership] = useState<RoomMembership | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>('chat');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreateRoom, setShowCreateRoom] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);

  const fetchRoom = useCallback(async () => {
    try {
      const response = await fetch(`/api/rooms/${roomId}`);
      if (!response.ok) {
        if (response.status === 404) throw new Error('Room not found');
        if (response.status === 403) throw new Error('Not a member of this room');
        throw new Error('Failed to load room');
      }
      const data = await response.json();
      setRoom(data.room);
      setMembership(data.room.membership);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load room');
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    fetchRoom();
  }, [fetchRoom]);

  // Realtime subscription for room updates
  useEffect(() => {
    if (!room) return;

    const eventSource = new EventSource(`/api/rooms/${roomId}/realtime`);
    eventSource.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'room_updated') {
        setRoom(prev => prev ? { ...prev, ...data.room } : null);
      }
    };
    return () => eventSource.close();
  }, [roomId, room]);

  if (loading) {
    return (
      <div className="room-detail-loading flex-1 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="room-detail-error flex-1 flex flex-col items-center justify-center p-8 text-center">
        <div className="text-6xl mb-4">😕</div>
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Unable to load room</h2>
        <p className="text-gray-500 mb-6">{error}</p>
        <button
          onClick={() => router.push('/rooms')}
          className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
        >
          Back to Rooms
        </button>
      </div>
    );
  }

  if (!room) return null;

  const isOwner = membership?.role === 'owner';
  const isModerator = ['owner', 'moderator'].includes(membership?.role || '');
  const canManage = isOwner || isModerator;

  return (
    <div className="room-detail flex-1 flex flex-col h-full">
      {/* Room Header */}
      <header className="room-header bg-white border-b sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <button
                onClick={() => router.push('/rooms')}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                aria-label="Back to rooms"
              >
                ←
              </button>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-2xl" aria-hidden="true">
                    {ROOM_TYPE_ICONS[room.room_type]}
                  </span>
                  <h1 className="text-xl font-bold text-gray-900">{room.name}</h1>
                  {room.requires_approval && (
                    <span className="px-2 py-0.5 text-xs font-medium bg-yellow-100 text-yellow-800 rounded">
                      🔒 Private
                    </span>
                  )}
                </div>
                <p className="text-sm text-gray-500">{room.subject || 'General'} • {room.member_count} members</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {canManage && (
                <button
                  onClick={() => setShowInviteModal(true)}
                  className="px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Invite
                </button>
              )}
              <button
                onClick={() => setShowCreateRoom(true)}
                className="px-3 py-1.5 text-sm font-medium text-white bg-blue-500 rounded-lg hover:bg-blue-600"
              >
                + New Room
              </button>
            </div>
          </div>

          {/* Tabs */}
          <nav className="flex border-t" role="tablist" aria-label="Room sections">
            {([
              'chat',
              'members',
              'sessions',
              ...(canManage ? ['settings'] : [])
            ] as Tab[]).map(tab => (
              <button
                key={tab}
                role="tab"
                aria-selected={activeTab === tab}
                aria-controls={`room-${tab}-panel`}
                id={`room-${tab}-tab`}
                onClick={() => setActiveTab(tab)}
                className={`tab-button flex items-center gap-1.5 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === tab
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <span aria-hidden="true">{TAB_ICONS[tab]}</span>
                {TAB_LABELS[tab]}
              </button>
            ))}
          </nav>
        </div>
      </header>

      {/* Tab Panels */}
      <main className="flex-1 overflow-hidden" role="tabpanel" id={`room-${activeTab}-panel`} aria-labelledby={`room-${activeTab}-tab`}>
        {activeTab === 'chat' && <RoomChat roomId={roomId} room={room} membership={membership} />}
        {activeTab === 'members' && <RoomMembers roomId={roomId} room={room} membership={membership} />}
        {activeTab === 'sessions' && <RoomSessions roomId={roomId} room={room} membership={membership} />}
        {activeTab === 'settings' && canManage && <RoomSettings roomId={roomId} room={room} membership={membership} />}
      </main>

      {/* Modals */}
      {showCreateRoom && (
        <CreateRoomModal
          isOpen={showCreateRoom}
          onClose={() => setShowCreateRoom(false)}
          onSuccess={() => { setShowCreateRoom(false); router.push('/rooms'); }}
        />
      )}

      {showInviteModal && (
        <InviteModal
          roomId={roomId}
          roomName={room.name}
          isOpen={showInviteModal}
          onClose={() => setShowInviteModal(false)}
        />
      )}
    </div>
  );
}

// Room type icons
const ROOM_TYPE_ICONS: Record<string, string> = {
  study_group: '📚',
  project_team: '🚀',
  coding_session: '💻',
  workshop: '🛠️',
  office_hours: '👨‍🏫',
  community: '👥',
  private_tutoring: '🎓',
};

// Invite Modal
interface InviteModalProps {
  roomId: string;
  roomName: string;
  isOpen: boolean;
  onClose: () => void;
}

function InviteModal({ roomId, roomName, isOpen, onClose }: InviteModalProps) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'member' | 'moderator'>('member');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/rooms/${roomId}/invitations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invitee_email: email, role, message }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to send invitation');
      }

      setSuccess(true);
      setEmail('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send invitation');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white rounded-xl max-w-md w-full p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Invite to {roomName}</h2>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded">✕</button>
        </div>

        {success ? (
          <div className="text-center py-8">
            <div className="text-4xl mb-3">✅</div>
            <h3 className="text-lg font-medium mb-1">Invitation sent!</h3>
            <p className="text-gray-500 mb-6">An email has been sent to {email}</p>
            <button onClick={onClose} className="px-4 py-2 bg-blue-500 text-white rounded-lg">Close</button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="colleague@example.com"
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as 'member' | 'moderator')}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="member">Member</option>
                <option value="moderator">Moderator</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Personal Message (optional)</label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                placeholder="Hey, join me in this room..."
              />
            </div>

            {error && (
              <div className="p-3 bg-red-50 text-red-700 rounded-lg text-sm">{error}</div>
            )}

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50"
              >
                {loading ? 'Sending...' : 'Send Invitation'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}