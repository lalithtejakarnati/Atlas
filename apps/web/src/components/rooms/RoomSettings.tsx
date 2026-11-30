/**
 * Phase 15: Learning Rooms - Room Settings Component
 * Room configuration, permissions, and management
 */

'use client';

import React, { useState, useEffect, useCallback } from 'react';

import {
  LearningRoom,
  RoomMembership,
  LearningRoomSettings,
  RoomType,
} from '@/lib/rooms/types';

interface RoomSettingsProps {
  roomId: string;
  room: LearningRoom;
  membership: RoomMembership | null;
}

const ROOM_TYPE_LABELS: Record<RoomType, string> = {
  study_group: 'Study Group',
  project_team: 'Project Team',
  coding_session: 'Coding Session',
  workshop: 'Workshop',
  office_hours: 'Office Hours',
  community: 'Community',
  private_tutoring: 'Private Tutoring',
};

const SKILL_LEVELS = ['beginner', 'intermediate', 'advanced', 'mixed'] as const;

export function RoomSettings({ roomId, room, membership }: RoomSettingsProps) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'general' | 'permissions' | 'advanced' | 'danger'>('general');

  // Form state
  const [formData, setFormData] = useState<{
    name: string;
    description: string;
    room_type: string;
    subject: string;
    technologies: string;
    skill_level: string;
    max_members: number;
    is_nsfw: boolean;
    requires_approval: boolean;
    avatar_url: string;
    cover_url: string;
    rules: string;
    tags: string;
    allowVoice: boolean;
    allowVideo: boolean;
    allowScreenShare: boolean;
    allowFileUpload: boolean;
    messageRetentionDays: number;
    autoDeleteInactiveDays: number;
    welcomeMessage: string;
    aiFacilitatorEnabled: boolean;
  }>({
    name: room.name,
    description: room.description || '',
    room_type: room.room_type,
    subject: room.subject || '',
    technologies: room.technologies.join(', '),
    skill_level: room.skill_level,
    max_members: room.max_members,
    is_nsfw: room.is_nsfw,
    requires_approval: room.requires_approval,
    avatar_url: room.avatar_url || '',
    cover_url: room.cover_url || '',
    rules: room.rules || '',
    tags: room.tags.join(', '),
    // Settings
    allowVoice: room.settings.allowVoice,
    allowVideo: room.settings.allowVideo,
    allowScreenShare: room.settings.allowScreenShare,
    allowFileUpload: room.settings.allowFileUpload,
    messageRetentionDays: room.settings.messageRetentionDays,
    autoDeleteInactiveDays: room.settings.autoDeleteInactiveDays,
    welcomeMessage: room.settings.welcomeMessage,
    aiFacilitatorEnabled: room.settings.aiFacilitatorEnabled,
  });

  const handleChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setError(null);
    setSuccess(null);
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const updateData = {
        name: formData.name,
        description: formData.description || undefined,
        room_type: formData.room_type,
        subject: formData.subject || undefined,
        technologies: formData.technologies.split(',').map((t: string) => t.trim()).filter(Boolean),
        skill_level: formData.skill_level,
        max_members: formData.max_members,
        is_nsfw: formData.is_nsfw,
        requires_approval: formData.requires_approval,
        avatar_url: formData.avatar_url || undefined,
        cover_url: formData.cover_url || undefined,
        rules: formData.rules || undefined,
        tags: formData.tags.split(',').map((t: string) => t.trim()).filter(Boolean),
        settings: {
          allowVoice: formData.allowVoice,
          allowVideo: formData.allowVideo,
          allowScreenShare: formData.allowScreenShare,
          allowFileUpload: formData.allowFileUpload,
          messageRetentionDays: formData.messageRetentionDays,
          autoDeleteInactiveDays: formData.autoDeleteInactiveDays,
          welcomeMessage: formData.welcomeMessage,
          aiFacilitatorEnabled: formData.aiFacilitatorEnabled,
        },
      };

      const response = await fetch(`/api/rooms/${roomId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updateData),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to save settings');
      }

      setSuccess('Settings saved successfully');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRoom = async () => {
    if (!confirm('Are you sure you want to delete this room? This action cannot be undone.')) return;
    if (!confirm('This will permanently delete the room and all its content. Type "DELETE" to confirm.')) return;

    setLoading(true);
    try {
      const response = await fetch(`/api/rooms/${roomId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to delete room');
      }

      // Redirect to rooms list
      window.location.href = '/rooms';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete room');
      setLoading(false);
    }
  };

  const handleTransferOwnership = async (newOwnerId: string) => {
    if (!confirm('Transfer ownership to this member? You will become a moderator.')) return;

    setLoading(true);
    try {
      const response = await fetch(`/api/rooms/${roomId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ owner_id: newOwnerId }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to transfer ownership');
      }

      setSuccess('Ownership transferred');
      setTimeout(() => window.location.reload(), 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to transfer ownership');
      setLoading(false);
    }
  };

  return (
    <div className="room-settings flex-1 overflow-y-auto p-6 bg-gray-50">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Room Settings</h2>
          <p className="text-gray-500 mt-1">Manage your room's configuration and permissions</p>
        </div>

        {/* Tabs */}
        <nav className="flex border-b" role="tablist">
          {(['general', 'permissions', 'advanced', 'danger'] as const).map(tab => (
            <button
              key={tab}
              role="tab"
              aria-selected={activeTab === tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </nav>

        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="text-red-500 hover:text-red-700">✕</button>
          </div>
        )}

        {success && (
          <div className="p-4 bg-green-50 border border-green-200 rounded-lg text-green-700">
            {success}
          </div>
        )}

        {/* General Tab */}
        {activeTab === 'general' && (
          <div className="bg-white rounded-xl border p-6 space-y-6">
            <h3 className="text-lg font-semibold">Basic Information</h3>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Room Name *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => handleChange('name', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Description</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => handleChange('description', e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="What is this room about?"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Room Type</label>
                  <select
                    value={formData.room_type}
                    onChange={(e) => handleChange('room_type', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    {Object.entries(ROOM_TYPE_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Subject</label>
                  <input
                    type="text"
                    value={formData.subject}
                    onChange={(e) => handleChange('subject', e.target.value)}
                    placeholder="e.g., Web Development"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Technologies (comma separated)</label>
                <input
                  type="text"
                  value={formData.technologies}
                  onChange={(e) => handleChange('technologies', e.target.value)}
                  placeholder="React, TypeScript, Node.js"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Skill Level</label>
                  <select
                    value={formData.skill_level}
                    onChange={(e) => handleChange('skill_level', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    {SKILL_LEVELS.map(level => (
                      <option key={level} value={level}>{level.charAt(0).toUpperCase() + level.slice(1)}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Max Members</label>
                  <input
                    type="number"
                    value={formData.max_members}
                    onChange={(e) => handleChange('max_members', parseInt(e.target.value))}
                    min="2"
                    max="1000"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Tags (comma separated)</label>
                <input
                  type="text"
                  value={formData.tags}
                  onChange={(e) => handleChange('tags', e.target.value)}
                  placeholder="beginner-friendly, weekly, project-based"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="pt-4 border-t">
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        )}

        {/* Permissions Tab */}
        {activeTab === 'permissions' && (
          <div className="bg-white rounded-xl border p-6 space-y-6">
            <h3 className="text-lg font-semibold">Room Permissions & Access</h3>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Require Approval to Join</p>
                  <p className="text-sm text-gray-500">Members must be approved before joining</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.requires_approval}
                    onChange={(e) => handleChange('requires_approval', e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">NSFW Content</p>
                  <p className="text-sm text-gray-500">Mark room as not safe for work</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.is_nsfw}
                    onChange={(e) => handleChange('is_nsfw', e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
              </div>

              <hr />

              <h4 className="font-medium">Media Permissions</h4>
              <div className="space-y-3">
                {[
                  { key: 'allowVoice', label: 'Voice Chat', desc: 'Allow voice conversations' },
                  { key: 'allowVideo', label: 'Video Chat', desc: 'Allow video conversations' },
                  { key: 'allowScreenShare', label: 'Screen Sharing', desc: 'Allow screen sharing during sessions' },
                  { key: 'allowFileUpload', label: 'File Uploads', desc: 'Allow members to upload files' },
                ].map(item => (
                  <div key={item.key} className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">{item.label}</p>
                      <p className="text-sm text-gray-500">{item.desc}</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData[item.key as keyof typeof formData] as boolean}
                        onChange={(e) => handleChange(item.key, e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                    </label>
                  </div>
                ))}
              </div>

              <hr />

              <h4 className="font-medium">AI Facilitator</h4>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Enable AI Facilitator</p>
                  <p className="text-sm text-gray-500">Allow AI to help moderate and facilitate discussions</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.aiFacilitatorEnabled}
                    onChange={(e) => handleChange('aiFacilitatorEnabled', e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
              </div>
            </div>

            <div className="pt-4 border-t">
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        )}

        {/* Advanced Tab */}
        {activeTab === 'advanced' && (
          <div className="bg-white rounded-xl border p-6 space-y-6">
            <h3 className="text-lg font-semibold">Advanced Settings</h3>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Avatar URL</label>
                <input
                  type="url"
                  value={formData.avatar_url}
                  onChange={(e) => handleChange('avatar_url', e.target.value)}
                  placeholder="https://example.com/avatar.png"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Cover Image URL</label>
                <input
                  type="url"
                  value={formData.cover_url}
                  onChange={(e) => handleChange('cover_url', e.target.value)}
                  placeholder="https://example.com/cover.png"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Room Rules</label>
                <textarea
                  value={formData.rules}
                  onChange={(e) => handleChange('rules', e.target.value)}
                  rows={4}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="Enter room rules that members must follow..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Welcome Message</label>
                <textarea
                  value={formData.welcomeMessage}
                  onChange={(e) => handleChange('welcomeMessage', e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="Message shown to new members when they join..."
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Message Retention (days)</label>
                  <input
                    type="number"
                    value={formData.messageRetentionDays}
                    onChange={(e) => handleChange('messageRetentionDays', parseInt(e.target.value))}
                    min="1"
                    max="365"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Auto-Delete Inactive (days)</label>
                  <input
                    type="number"
                    value={formData.autoDeleteInactiveDays}
                    onChange={(e) => handleChange('autoDeleteInactiveDays', parseInt(e.target.value))}
                    min="1"
                    max="365"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>

            <div className="pt-4 border-t">
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        )}

        {/* Danger Zone Tab */}
        {activeTab === 'danger' && (
          <div className="bg-white rounded-xl border p-6 space-y-8 border-red-200">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center text-red-600">⚠️</div>
              <div>
                <h3 className="text-lg font-semibold text-red-900">Danger Zone</h3>
                <p className="text-red-700">Irreversible actions. Please be careful.</p>
              </div>
            </div>

            <div className="space-y-6 pt-6 border-t border-red-100">
              <div className="p-4 border border-red-200 rounded-lg bg-red-50">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium text-red-900">Transfer Ownership</h4>
                    <p className="text-sm text-red-700">Transfer room ownership to another member. You will become a moderator.</p>
                  </div>
                  <select
                    className="px-3 py-2 border border-red-300 rounded-lg text-sm"
                    onChange={(e) => handleTransferOwnership(e.target.value)}
                  >
                    <option value="">Select a member...</option>
                    {/* This would be populated with room members */}
                  </select>
                </div>
              </div>

              <div className="p-4 border border-red-200 rounded-lg bg-red-50">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium text-red-900">Delete Room</h4>
                    <p className="text-sm text-red-700">Permanently delete this room and all its content. This cannot be undone.</p>
                  </div>
                  <button
                    onClick={handleDeleteRoom}
                    disabled={loading}
                    className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 disabled:opacity-50"
                  >
                    {loading ? 'Deleting...' : 'Delete Room'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}