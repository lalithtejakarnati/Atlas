/**
 * Phase 15: Learning Rooms - Rooms List Page
 * Browse and discover learning rooms
 */

'use client';

import Link from 'next/link';
import React, { useState, useEffect } from 'react';

import { CreateRoomModal, RoomList } from '@/components/rooms';
import { LearningRoom, RoomFilters } from '@/lib/rooms/types';

export default function RoomsPage() {
  const [rooms, setRooms] = useState<LearningRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [filters, setFilters] = useState<RoomFilters>({
    is_active: true,
    sort_by: 'last_activity_at',
    sort_order: 'desc',
    limit: 20,
  });

  const fetchRooms = async () => {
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

      const response = await fetch(`/api/rooms/search?${params.toString()}`);
      if (!response.ok) throw new Error('Failed to fetch rooms');

      const data = await response.json();
      setRooms(data.rooms || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load rooms');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRooms();
  }, [filters]);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Learning Rooms</h1>
              <p className="text-gray-500 text-sm">Discover and join collaborative learning spaces</p>
            </div>
            <button
              onClick={() => setShowCreateModal(true)}
              className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 font-medium"
            >
              + Create Room
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 flex items-center justify-between">
            <span>{error}</span>
            <button onClick={fetchRooms} className="text-red-500 hover:text-red-700 text-sm">Retry</button>
          </div>
        )}

        <RoomList
          initialRooms={rooms}
          initialFilters={filters}
          onRoomClick={(room) => window.location.href = `/rooms/${room.id}`}
        />
      </main>

      {/* Create Room Modal */}
      {showCreateModal && (
        <CreateRoomModal
          isOpen={showCreateModal}
          onClose={() => setShowCreateModal(false)}
          onSuccess={() => { setShowCreateModal(false); fetchRooms(); }}
        />
      )}
    </div>
  );
}