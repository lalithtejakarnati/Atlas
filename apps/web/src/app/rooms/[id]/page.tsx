/**
 * Phase 15: Learning Rooms - Room Detail Page
 * Individual room view with chat, members, sessions, settings
 */

'use client';

import React from 'react';

import { RoomDetail } from '@/components/rooms';

export default function RoomDetailPage() {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <RoomDetail />
    </div>
  );
}