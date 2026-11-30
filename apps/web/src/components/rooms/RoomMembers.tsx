/**
 * Phase 15: Learning Rooms - Room Members Component
 * Member list with role management, invitations, and moderation
 */

'use client';

import React, { useState, useEffect, useCallback } from 'react';

import {
  RoomMembership,
  RoomRole,
  RoomInvitation,
  LearningRoom,
  RoomMembershipStatus,
  NotificationLevel,
} from '@/lib/rooms/types';

interface RoomMembersProps {
  roomId: string;
  room: LearningRoom;
  membership: RoomMembership | null;
}

const ROLE_HIERARCHY: Record<RoomRole, number> = {
  owner: 4,
  moderator: 3,
  member: 2,
  guest: 1,
};

const ROLE_LABELS: Record<RoomRole, string> = {
  owner: 'Owner',
  moderator: 'Moderator',
  member: 'Member',
  guest: 'Guest',
};

const ROLE_COLORS: Record<RoomRole, string> = {
  owner: 'bg-purple-100 text-purple-800',
  moderator: 'bg-blue-100 text-blue-800',
  member: 'bg-green-100 text-green-800',
  guest: 'bg-gray-100 text-gray-800',
};

const STATUS_LABELS: Record<RoomMembershipStatus, string> = {
  active: 'Active',
  muted: 'Muted',
  banned: 'Banned',
  left: 'Left',
  pending: 'Pending',
};

const STATUS_COLORS: Record<RoomMembershipStatus, string> = {
  active: 'bg-green-100 text-green-800',
  muted: 'bg-yellow-100 text-yellow-800',
  banned: 'bg-red-100 text-red-800',
  left: 'bg-gray-100 text-gray-800',
  pending: 'bg-blue-100 text-blue-800',
};

export function RoomMembers({ roomId, room, membership }: RoomMembersProps) {
  const [members, setMembers] = useState<RoomMembership[]>([]);
  const [invitations, setInvitations] = useState<RoomInvitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterRole, setFilterRole] = useState<RoomRole | 'all'>('all');
  const [filterStatus, setFilterStatus] = useState<RoomMembershipStatus | 'all'>('all');
  const [showInviteModal, setShowInviteModal] = useState(false);

  const isOwner = membership?.role === 'owner';
  const isModerator = ['owner', 'moderator'].includes(membership?.role || '');
  const canManage = isOwner || isModerator;
  const currentUserId = membership?.user_id;

  const fetchMembers = useCallback(async () => {
    try {
      const response = await fetch(`/api/rooms/${roomId}/members`);
      if (!response.ok) throw new Error('Failed to fetch members');
      const data = await response.json();
      setMembers(data.members || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load members');
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  const fetchInvitations = useCallback(async () => {
    if (!canManage) return;
    try {
      const response = await fetch(`/api/rooms/${roomId}/invitations`);
      if (!response.ok) throw new Error('Failed to fetch invitations');
      const data = await response.json();
      setInvitations(data.invitations || []);
    } catch (err) {
      console.error('Failed to load invitations:', err);
    }
  }, [roomId, canManage]);

  useEffect(() => {
    fetchMembers();
    fetchInvitations();
  }, [fetchMembers, fetchInvitations]);

  // Filter members
  const filteredMembers = members.filter(member => {
    const matchesSearch = member.user?.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      member.user?.email?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = filterRole === 'all' || member.role === filterRole;
    const matchesStatus = filterStatus === 'all' || member.status === filterStatus;
    return matchesSearch && matchesRole && matchesStatus;
  });

  // Sort: owner first, then moderators, then members, then by join date
  const sortedMembers = [...filteredMembers].sort((a, b) => {
    const roleDiff = ROLE_HIERARCHY[b.role] - ROLE_HIERARCHY[a.role];
    if (roleDiff !== 0) return roleDiff;
    return new Date(a.joined_at).getTime() - new Date(b.joined_at).getTime();
  });

  const handleRoleChange = async (targetUserId: string, newRole: RoomRole) => {
    try {
      const response = await fetch(`/api/rooms/${roomId}/members`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetUserId, role: newRole }),
      });
      if (!response.ok) throw new Error('Failed to update role');

      setMembers(prev => prev.map(m =>
        m.user_id === targetUserId ? { ...m, role: newRole } : m
      ));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update role');
    }
  };

  const handleStatusChange = async (
    targetUserId: string,
    status: RoomMembershipStatus,
    options?: { mutedUntil?: string; bannedUntil?: string; banReason?: string }
  ) => {
    try {
      const response = await fetch(`/api/rooms/${roomId}/members`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetUserId, status, ...options }),
      });
      if (!response.ok) throw new Error('Failed to update status');

      if (status === 'left') {
        setMembers(prev => prev.filter(m => m.user_id !== targetUserId));
      } else {
        setMembers(prev => prev.map(m =>
          m.user_id === targetUserId ? { ...m, status, ...options } : m
        ));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status');
    }
  };

  const handleRemove = async (targetUserId: string) => {
    if (!confirm('Remove this member from the room?')) return;
    try {
      const response = await fetch(`/api/rooms/${roomId}/members?userId=${targetUserId}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Failed to remove member');
      setMembers(prev => prev.filter(m => m.user_id !== targetUserId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove member');
    }
  };

  const canManageMember = (targetMember: RoomMembership) => {
    if (!canManage) return false;
    if (targetMember.user_id === currentUserId) return false; // Can't manage self
    if (targetMember.role === 'owner') return false; // Can't manage owner
    if (isOwner) return true; // Owner can manage anyone
    // Moderators can manage members/guests but not other moderators
    return targetMember.role === 'member' || targetMember.role === 'guest';
  };

  return (
    <div className="room-members flex-1 flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b bg-white">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Members</h2>
            <p className="text-sm text-gray-500">{members.length} members</p>
          </div>
          {canManage && (
            <button
              onClick={() => setShowInviteModal(true)}
              className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 text-sm font-medium"
            >
              Invite Members
            </button>
          )}
        </div>

        {/* Filters */}
        <div className="mt-4 flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <input
              type="search"
              placeholder="Search members..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-4 py-2 pl-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            />
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">🔍</span>
          </div>
          <select
            value={filterRole}
            onChange={(e) => setFilterRole(e.target.value as RoomRole | 'all')}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Roles</option>
            <option value="owner">Owner</option>
            <option value="moderator">Moderators</option>
            <option value="member">Members</option>
            <option value="guest">Guests</option>
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as RoomMembershipStatus | 'all')}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="muted">Muted</option>
            <option value="banned">Banned</option>
          </select>
        </div>
      </div>

      {/* Pending Invitations */}
      {canManage && invitations.length > 0 && (
        <div className="p-4 border-b bg-yellow-50">
          <h3 className="text-sm font-medium text-yellow-800 mb-3">Pending Invitations ({invitations.length})</h3>
          <div className="space-y-2 max-h-40 overflow-y-auto">
            {invitations.filter(i => i.status === 'pending').map(inv => (
              <div key={inv.id} className="flex items-center justify-between p-3 bg-white rounded-lg">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-sm font-medium text-blue-700">
                    {inv.invitee_email?.charAt(0).toUpperCase() || '?'}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900">{inv.invitee_email || inv.invitee_id}</p>
                    <p className="text-xs text-gray-500">Invited as {ROLE_LABELS[inv.role]}</p>
                  </div>
                </div>
                <button
                  onClick={() => cancelInvitation(inv.id)}
                  className="text-sm text-red-500 hover:text-red-700"
                >
                  Cancel
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Members List */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="p-4 space-y-4">
            {[1, 2, 3, 4, 5].map(i => (
              <div key={i} className="animate-pulse flex items-center gap-3 px-4 py-3">
                <div className="w-10 h-10 rounded-full bg-gray-200"></div>
                <div className="flex-1"><div className="h-4 bg-gray-200 rounded w-1/4"></div></div>
              </div>
            ))}
          </div>
        ) : sortedMembers.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-gray-500">
            No members found
          </div>
        ) : (
          <ul className="divide-y divide-gray-100" role="list">
            {sortedMembers.map(member => (
              <MemberItem
                key={member.id}
                member={member}
                currentUserId={currentUserId}
                isOwner={isOwner}
                isModerator={isModerator}
                canManage={canManageMember(member)}
                onRoleChange={handleRoleChange}
                onStatusChange={handleStatusChange}
                onRemove={handleRemove}
              />
            ))}
          </ul>
        )}
      </div>

      {/* Invite Modal */}
      {showInviteModal && (
        <InviteModal
          roomId={roomId}
          roomName={room.name}
          isOpen={showInviteModal}
          onClose={() => setShowInviteModal(false)}
          onSuccess={() => { setShowInviteModal(false); fetchInvitations(); }}
        />
      )}
    </div>
  );
}

interface MemberItemProps {
  member: RoomMembership;
  currentUserId: string | undefined;
  isOwner: boolean;
  isModerator: boolean;
  canManage: boolean;
  onRoleChange: (userId: string, role: RoomRole) => void;
  onStatusChange: (userId: string, status: RoomMembershipStatus, options?: any) => void;
  onRemove: (userId: string) => void;
}

function MemberItem({
  member,
  currentUserId,
  isOwner,
  isModerator,
  canManage,
  onRoleChange,
  onStatusChange,
  onRemove
}: MemberItemProps) {
  const isCurrentUser = member.user_id === currentUserId;
  const [showActions, setShowActions] = useState(false);

  const handleMute = (durationMinutes: number) => {
    const until = new Date(Date.now() + durationMinutes * 60 * 1000).toISOString();
    onStatusChange(member.user_id, 'muted', { muted_until: until });
  };

  const handleBan = (durationMinutes: number) => {
    const until = new Date(Date.now() + durationMinutes * 60 * 1000).toISOString();
    onStatusChange(member.user_id, 'banned', { banned_until: until, ban_reason: 'Moderator action' });
  };

  return (
    <li className="px-4 py-3 hover:bg-gray-50 transition-colors">
      <div className="flex items-center gap-3">
        <div className="relative">
          <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-sm font-medium text-blue-700">
            {member.user?.full_name?.charAt(0).toUpperCase() || '?'}
          </div>
          {member.status === 'active' && (
            <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white rounded-full" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium text-gray-900 truncate">
              {member.user?.full_name || 'Unknown User'}
            </span>
            {isCurrentUser && (
              <span className="px-1.5 py-0.5 text-xs bg-blue-100 text-blue-800 rounded">You</span>
            )}
            <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${ROLE_COLORS[member.role]}`}>
              {ROLE_LABELS[member.role]}
            </span>
            <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${STATUS_COLORS[member.status]}`}>
              {STATUS_LABELS[member.status]}
            </span>
          </div>
          <p className="text-sm text-gray-500 truncate">{member.user?.email}</p>
        </div>

        <div className="flex items-center gap-2">
          {/* Notification level */}
          <select
            value={member.notification_level}
            onChange={(e) => updateNotificationLevel(member.user_id, e.target.value as NotificationLevel)}
            className="text-sm border border-gray-300 rounded px-2 py-1"
            disabled={!isCurrentUser}
          >
            <option value="all">All</option>
            <option value="mentions">Mentions</option>
            <option value="none">None</option>
          </select>

          {canManage && (
            <div className="relative">
              <button
                onClick={() => setShowActions(!showActions)}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded"
                aria-label="Member actions"
              >
                ⋮
              </button>
              {showActions && (
                <div className="absolute right-0 top-full mt-1 w-48 bg-white rounded-lg shadow-lg border py-1 z-10">
                  {member.role !== 'owner' && (
                    <>
                      {member.role !== 'moderator' && (
                        <button
                          onClick={() => onRoleChange(member.user_id, 'moderator')}
                          className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50"
                        >
                          Make Moderator
                        </button>
                      )}
                      {member.role === 'moderator' && isOwner && (
                        <button
                          onClick={() => onRoleChange(member.user_id, 'member')}
                          className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50"
                        >
                          Demote to Member
                        </button>
                      )}
                      <hr className="my-1" />
                      {member.status === 'active' && (
                        <>
                          <button onClick={() => handleMute(60)} className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50">Mute 1h</button>
                          <button onClick={() => handleMute(1440)} className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50">Mute 24h</button>
                          <button onClick={() => handleBan(1440)} className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50 text-red-600">Ban 24h</button>
                          <button onClick={() => handleBan(10080)} className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50 text-red-600">Ban 7d</button>
                        </>
                      )}
                      {member.status === 'muted' && (
                        <button onClick={() => onStatusChange(member.user_id, 'active')} className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50">Unmute</button>
                      )}
                      {member.status === 'banned' && (
                        <button onClick={() => onStatusChange(member.user_id, 'active')} className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50">Unban</button>
                      )}
                      <hr className="my-1" />
                      <button
                        onClick={() => onRemove(member.user_id)}
                        className="w-full px-3 py-2 text-left text-sm text-red-600 hover:bg-gray-50"
                      >
                        Remove from Room
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

function updateNotificationLevel(userId: string, level: NotificationLevel) {
  // This would need to be implemented with a proper API call
  console.log('Update notification level', userId, level);
}

function cancelInvitation(invitationId: string) {
  // This would need to be implemented with a proper API call
  console.log('Cancel invitation', invitationId);
}

interface InviteModalProps {
  roomId: string;
  roomName: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

function InviteModal({ roomId, roomName, isOpen, onClose, onSuccess }: InviteModalProps) {
  const [emails, setEmails] = useState('');
  const [role, setRole] = useState<'member' | 'moderator'>('member');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const emailList = emails.split(',').map(e => e.trim()).filter(Boolean);

    try {
      for (const email of emailList) {
        const response = await fetch(`/api/rooms/${roomId}/invitations`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ invitee_email: email, role, message }),
        });
        if (!response.ok) {
          const data = await response.json();
          throw new Error(`${email}: ${data.error || 'Failed'}`);
        }
      }
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send invitations');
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Email Addresses (comma separated)</label>
            <textarea
              value={emails}
              onChange={(e) => setEmails(e.target.value)}
              placeholder="alice@example.com, bob@example.com"
              rows={3}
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
              rows={2}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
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
              disabled={loading || !emails.trim()}
              className="flex-1 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50"
            >
              {loading ? 'Sending...' : 'Send Invitations'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}