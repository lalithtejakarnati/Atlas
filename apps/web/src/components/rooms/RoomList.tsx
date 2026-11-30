/**
 * Phase 15: Learning Rooms - Room List Component
 * Displays a list of rooms with filtering and search
 */

'use client';

import Link from 'next/link';
import React, { useState, useEffect, useCallback } from 'react';

import {
  LearningRoom,
  RoomType,
  RoomFilters,
  ActiveLearningRoom
} from '@/lib/rooms/types';

export interface RoomListProps {
  initialRooms?: LearningRoom[];
  initialFilters?: RoomFilters;
  showUserRooms?: boolean;
  onRoomClick?: (room: LearningRoom) => void;
  className?: string;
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

const ROOM_TYPE_ICONS: Record<RoomType, string> = {
  study_group: '📚',
  project_team: '🚀',
  coding_session: '💻',
  workshop: '🛠️',
  office_hours: '👨‍🏫',
  community: '👥',
  private_tutoring: '🎓',
};

const SKILL_LEVEL_COLORS = {
  beginner: 'bg-green-100 text-green-800',
  intermediate: 'bg-blue-100 text-blue-800',
  advanced: 'bg-purple-100 text-purple-800',
  mixed: 'bg-gray-100 text-gray-800',
};

export function RoomList({
  initialRooms = [],
  initialFilters = {},
  showUserRooms = false,
  onRoomClick,
  className = '',
}: RoomListProps) {
  const [rooms, setRooms] = useState<LearningRoom[]>(initialRooms);
  const [filters, setFilters] = useState<RoomFilters>(initialFilters);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(true);

  // Debounced search
  const [searchQuery, setSearchQuery] = useState(filters.search || '');

  const fetchRooms = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          if (Array.isArray(value)) {
            params.set(key, value.join(','));
          } else {
            params.set(key, String(value));
          }
        }
      });

      const response = await fetch(`/api/rooms?${params.toString()}`);
      if (response.ok) {
        const data = await response.json();
        setRooms(data.rooms || []);
        setTotal(data.total || 0);
        setHasMore((data.rooms?.length || 0) === (filters.limit || 20));
      }
    } catch (error) {
      console.error('Failed to fetch rooms:', error);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    setFilters(prev => ({ ...prev, search: query || undefined, offset: 0 }));
  };

  const handleFilterChange = (key: keyof RoomFilters, value: any) => {
    setFilters(prev => ({ ...prev, [key]: value, offset: 0 }));
  };

  const loadMore = () => {
    setFilters(prev => ({ ...prev, offset: (prev.offset || 0) + (prev.limit || 20) }));
  };

  const getSkillLevelBadge = (level: string) => (
    <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${SKILL_LEVEL_COLORS[level as keyof typeof SKILL_LEVEL_COLORS] || SKILL_LEVEL_COLORS.mixed}`}>
      {level.charAt(0).toUpperCase() + level.slice(1)}
    </span>
  );

  return (
    <div className={`room-list ${className}`}>
      {/* Filters */}
      <div className="room-filters mb-6 p-4 bg-gray-50 rounded-lg">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1">
            <label htmlFor="room-search" className="sr-only">Search rooms</label>
            <input
              id="room-search"
              type="search"
              placeholder="Search rooms..."
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <select
            value={filters.room_type || ''}
            onChange={(e) => handleFilterChange('room_type', e.target.value || undefined)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="">All Types</option>
            {Object.entries(ROOM_TYPE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{ROOM_TYPE_ICONS[value as RoomType]} {label}</option>
            ))}
          </select>

          <select
            value={filters.skill_level || ''}
            onChange={(e) => handleFilterChange('skill_level', e.target.value || undefined)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="">All Levels</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
            <option value="mixed">Mixed</option>
          </select>

          <select
            value={filters.sort_by || 'last_activity_at'}
            onChange={(e) => handleFilterChange('sort_by', e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="last_activity_at">Recent Activity</option>
            <option value="member_count">Most Members</option>
            <option value="created_at">Newest</option>
            <option value="name">Name</option>
          </select>
        </div>

        {/* Technology filter chips */}
        <div className="mt-4 flex flex-wrap gap-2">
          {['React', 'TypeScript', 'Python', 'Node.js', 'PostgreSQL', 'AI/ML', 'DevOps', 'Mobile'].map(tech => (
            <button
              key={tech}
              onClick={() => handleFilterChange('technologies',
                filters.technologies?.includes(tech)
                  ? filters.technologies.filter(t => t !== tech)
                  : [...(filters.technologies || []), tech]
              )}
              className={`px-3 py-1 text-sm rounded-full border transition-colors ${
                filters.technologies?.includes(tech)
                  ? 'bg-blue-500 text-white border-blue-500'
                  : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
              }`}
            >
              {tech}
            </button>
          ))}
        </div>
      </div>

      {/* Room Grid */}
      {loading && rooms.length === 0 ? (
        <div className="room-loading grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className="bg-white rounded-lg border p-5 animate-pulse">
              <div className="h-6 bg-gray-200 rounded w-3/4 mb-3"></div>
              <div className="h-4 bg-gray-200 rounded w-1/2 mb-2"></div>
              <div className="h-4 bg-gray-200 rounded w-1/3"></div>
            </div>
          ))}
        </div>
      ) : rooms.length === 0 ? (
        <div className="text-center py-12">
          <div className="text-6xl mb-4">🏠</div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">No rooms found</h3>
          <p className="text-gray-500 mb-6">Try adjusting your filters or create a new room</p>
          <button
            onClick={() => setFilters({})}
            className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {rooms.map(room => (
              <RoomCard
                key={room.id}
                room={room}
                onClick={() => onRoomClick?.(room)}
              />
            ))}
          </div>

          {hasMore && (
            <div className="text-center mt-6">
              <button
                onClick={loadMore}
                disabled={loading}
                className="px-6 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 disabled:opacity-50"
              >
                {loading ? 'Loading...' : 'Load More'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

interface RoomCardProps {
  room: LearningRoom;
  onClick?: () => void;
}

function RoomCard({ room, onClick }: RoomCardProps) {
  const isMember = ('is_member' in room && room.is_member) as boolean;
  const unreadCount = 'unread_count' in room ? (room.unread_count as number) : 0;

  return (
    <article
      className={`room-card bg-white rounded-xl border hover:shadow-lg transition-shadow cursor-pointer ${
        onClick ? '' : 'cursor-default'
      }`}
      onClick={onClick}
      role="button"
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); }} : undefined}
    >
      <div className="p-5">
        {/* Header */}
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-2xl" aria-hidden="true">
              {ROOM_TYPE_ICONS[room.room_type]}
            </span>
            <h3 className="font-semibold text-gray-900 truncate">{room.name}</h3>
            {room.requires_approval && (
              <span className="px-1.5 py-0.5 text-xs font-medium bg-yellow-100 text-yellow-800 rounded">
                🔒 Private
              </span>
            )}
          </div>
          {isMember && (
            <span className="px-2 py-0.5 text-xs font-medium bg-green-100 text-green-800 rounded">
              ✓ Member
            </span>
          )}
        </div>

        {/* Description */}
        {room.description && (
          <p className="text-gray-600 text-sm mb-3 line-clamp-2">{room.description}</p>
        )}

        {/* Meta */}
        <div className="flex flex-wrap items-center gap-3 text-sm text-gray-500 mb-3">
          {room.subject && (
            <span className="flex items-center gap-1">
              📖 {room.subject}
            </span>
          )}
          <span className="flex items-center gap-1">
            👥 {room.member_count}/{room.max_members}
          </span>
        </div>

        {/* Tags & Skills */}
        <div className="flex flex-wrap gap-2 mb-3">
          {room.skill_level && getSkillLevelBadge(room.skill_level)}
          {room.technologies.slice(0, 3).map(tech => (
            <span key={tech} className="px-2 py-0.5 text-xs bg-gray-100 text-gray-700 rounded">
              {tech}
            </span>
          ))}
          {room.technologies.length > 3 && (
            <span className="px-2 py-0.5 text-xs bg-gray-100 text-gray-500 rounded">
              +{room.technologies.length - 3} more
            </span>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-3 border-t">
          <span className="text-xs text-gray-400">
            Updated {new Date(room.last_activity_at).toLocaleDateString()}
          </span>
          {unreadCount > 0 && (
            <span className="px-2 py-0.5 text-xs font-medium bg-blue-500 text-white rounded-full">
              {unreadCount} new
            </span>
          )}
        </div>
      </div>
    </article>
  );
}

// Re-export skill badge helper
function getSkillLevelBadge(level: string) {
  return (
    <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${SKILL_LEVEL_COLORS[level as keyof typeof SKILL_LEVEL_COLORS] || SKILL_LEVEL_COLORS.mixed}`}>
      {level.charAt(0).toUpperCase() + level.slice(1)}
    </span>
  );
}