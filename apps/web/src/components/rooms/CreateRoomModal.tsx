/**
 * Phase 15: Learning Rooms - Create Room Modal
 * Modal for creating new learning rooms
 */

'use client';

import React, { useState } from 'react';

import { RoomType } from '@/lib/rooms/types';

interface CreateRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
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

const ROOM_TYPE_DESCRIPTIONS: Record<RoomType, string> = {
  study_group: 'Collaborative learning with peers',
  project_team: 'Work together on a shared project',
  coding_session: 'Live coding and pair programming',
  workshop: 'Structured learning sessions',
  office_hours: 'Q&A and mentoring sessions',
  community: 'General discussion and networking',
  private_tutoring: 'One-on-one or small group tutoring',
};

const ROOM_TYPE_ICONS: Record<RoomType, string> = {
  study_group: '📚',
  project_team: '🚀',
  coding_session: '💻',
  workshop: '🛠️',
  office_hours: '👨‍🏫',
  community: '👥',
  private_tutoring: '🎓',
};

const SKILL_LEVELS = ['beginner', 'intermediate', 'advanced', 'mixed'] as const;

export function CreateRoomModal({ isOpen, onClose, onSuccess }: CreateRoomModalProps) {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form data
  const [formData, setFormData] = useState({
    // Step 1: Basic info
    name: '',
    description: '',
    room_type: 'study_group' as RoomType,
    subject: '',
    // Step 2: Details
    technologies: '',
    skill_level: 'mixed' as 'beginner' | 'intermediate' | 'advanced' | 'mixed',
    max_members: 50,
    // Step 3: Settings
    is_nsfw: false,
    requires_approval: false,
    tags: '',
    rules: '',
  });

  const handleChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name,
          description: formData.description || undefined,
          room_type: formData.room_type,
          subject: formData.subject || undefined,
          technologies: formData.technologies.split(',').map(t => t.trim()).filter(Boolean),
          skill_level: formData.skill_level,
          max_members: formData.max_members,
          is_nsfw: formData.is_nsfw,
          requires_approval: formData.requires_approval,
          tags: formData.tags.split(',').map(t => t.trim()).filter(Boolean),
          rules: formData.rules || undefined,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to create room');
      }

      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create room');
    } finally {
      setLoading(false);
    }
  };

  const nextStep = () => {
    if (step === 1 && !formData.name.trim()) {
      setError('Room name is required');
      return;
    }
    setStep(prev => Math.min(prev + 1, 3));
  };

  const prevStep = () => {
    setStep(prev => Math.max(prev - 1, 1));
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <div>
            <h2 className="text-xl font-semibold">Create New Room</h2>
            <p className="text-gray-500 text-sm">Step {step} of 3</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg" aria-label="Close">
            ✕
          </button>
        </div>

        {/* Progress Indicator */}
        <div className="px-6 py-4 border-b bg-gray-50">
          <div className="flex items-center">
            {[1, 2, 3].map(s => (
              <React.Fragment key={s}>
                <div className={`flex items-center ${s < 3 ? 'flex-1' : ''}`}>
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                    s < step ? 'bg-blue-500 text-white' : s === step ? 'bg-blue-100 text-blue-600' : 'bg-gray-200 text-gray-500'
                  }`}>
                    {s < step ? '✓' : s}
                  </div>
                  {s < 3 && (
                    <div className={`flex-1 h-1 mx-2 ${
                      s < step ? 'bg-blue-500' : 'bg-gray-200'
                    }`} />
                  )}
                </div>
              </React.Fragment>
            ))}
          </div>
          <div className="flex justify-between mt-2 text-xs text-gray-500">
            <span>Basic Info</span>
            <span>Details</span>
            <span>Settings</span>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {error && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 flex items-center justify-between">
              <span>{error}</span>
              <button type="button" onClick={() => setError(null)} className="text-red-500 hover:text-red-700">✕</button>
            </div>
          )}

          {/* Step 1: Basic Info */}
          {step === 1 && (
            <div className="space-y-5" data-step="1">
              <h3 className="text-lg font-medium">Basic Information</h3>

              <div>
                <label className="block text-sm font-medium mb-1">Room Name *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => handleChange('name', e.target.value)}
                  placeholder="e.g., React Study Group"
                  required
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Description</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => handleChange('description', e.target.value)}
                  rows={3}
                  placeholder="What's this room about? What will members do here?"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Room Type *</label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {Object.entries(ROOM_TYPE_LABELS).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => handleChange('room_type', value as RoomType)}
                      className={`p-4 rounded-xl border-2 text-center transition-all ${
                        formData.room_type === value
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div className="text-3xl mb-2">{ROOM_TYPE_ICONS[value as RoomType]}</div>
                      <div className="font-medium text-sm">{label}</div>
                      <div className="text-xs text-gray-500 mt-1">{ROOM_TYPE_DESCRIPTIONS[value as RoomType]}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Subject (optional)</label>
                <input
                  type="text"
                  value={formData.subject}
                  onChange={(e) => handleChange('subject', e.target.value)}
                  placeholder="e.g., Web Development, Data Science"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          )}

          {/* Step 2: Details */}
          {step === 2 && (
            <div className="space-y-5" data-step="2">
              <h3 className="text-lg font-medium">Room Details</h3>

              <div>
                <label className="block text-sm font-medium mb-1">Technologies (comma separated)</label>
                <input
                  type="text"
                  value={formData.technologies}
                  onChange={(e) => handleChange('technologies', e.target.value)}
                  placeholder="React, TypeScript, Node.js, PostgreSQL"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Skill Level</label>
                  <select
                    value={formData.skill_level}
                    onChange={(e) => handleChange('skill_level', e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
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
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Tags (comma separated)</label>
                <input
                  type="text"
                  value={formData.tags}
                  onChange={(e) => handleChange('tags', e.target.value)}
                  placeholder="beginner-friendly, weekly, project-based, certified"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Room Rules (optional)</label>
                <textarea
                  value={formData.rules}
                  onChange={(e) => handleChange('rules', e.target.value)}
                  rows={3}
                  placeholder="e.g., Be respectful, no spam, stay on topic..."
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          )}

          {/* Step 3: Settings */}
          {step === 3 && (
            <div className="space-y-5" data-step="3">
              <h3 className="text-lg font-medium">Privacy & Access</h3>

              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
                  <div>
                    <p className="font-medium">Private Room (Requires Approval)</p>
                    <p className="text-sm text-gray-500">Members must be approved by moderators before joining</p>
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

                <div className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
                  <div>
                    <p className="font-medium">NSFW Content</p>
                    <p className="text-sm text-gray-500">Mark this room as not safe for work</p>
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
              </div>

              <div className="pt-4 border-t">
                <h3 className="text-lg font-medium mb-4">Review & Create</h3>
                <div className="bg-gray-50 rounded-lg p-4 space-y-2 text-sm">
                  <div><span className="font-medium">Name:</span> <span className="ml-2">{formData.name}</span></div>
                  <div><span className="font-medium">Type:</span> <span className="ml-2">{ROOM_TYPE_ICONS[formData.room_type]} {ROOM_TYPE_LABELS[formData.room_type]}</span></div>
                  <div><span className="font-medium">Subject:</span> <span className="ml-2">{formData.subject || '—'}</span></div>
                  <div><span className="font-medium">Max Members:</span> <span className="ml-2">{formData.max_members}</span></div>
                  <div><span className="font-medium">Private:</span> <span className="ml-2">{formData.requires_approval ? 'Yes' : 'No'}</span></div>
                  <div><span className="font-medium">NSFW:</span> <span className="ml-2">{formData.is_nsfw ? 'Yes' : 'No'}</span></div>
                </div>
              </div>
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="flex items-center justify-between pt-4 border-t">
            <button
              type="button"
              onClick={prevStep}
              disabled={step === 1}
              className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              ← Back
            </button>

            {step < 3 ? (
              <button
                type="button"
                onClick={nextStep}
                className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
              >
                Next →
              </button>
            ) : (
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50"
              >
                {loading ? 'Creating...' : 'Create Room'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}