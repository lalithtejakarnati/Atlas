/**
 * Phase 15: Learning Rooms API - Search/Discover Rooms
 * GET /api/rooms/search - Discover public rooms with filters
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { getRooms, type RoomFilters } from '@/lib/rooms/room-service';
import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    // Get current user (optional for public discovery)
    const {
      data: { user },
    } = await supabase.auth.getUser();

    // Parse query parameters
    const { searchParams } = new URL(request.url);

    const filters: RoomFilters = {
      room_type: searchParams.get('room_type') as RoomFilters['room_type'],
      subject: searchParams.get('subject') || undefined,
      technologies: searchParams.get('technologies')?.split(',').filter(Boolean),
      skill_level: searchParams.get('skill_level') || undefined,
      search: searchParams.get('search') || undefined,
      tags: searchParams.get('tags')?.split(',').filter(Boolean),
      is_active: true, // Only show active rooms
      limit: parseInt(searchParams.get('limit') || '20'),
      offset: parseInt(searchParams.get('offset') || '0'),
      sort_by: (searchParams.get('sort_by') as RoomFilters['sort_by']) || 'member_count',
      sort_order: (searchParams.get('sort_order') as RoomFilters['sort_order']) || 'desc',
    };

    // Remove undefined values
    Object.keys(filters).forEach(key => {
      if (filters[key as keyof RoomFilters] === undefined) {
        delete filters[key as keyof RoomFilters];
      }
    });

    // For public discovery, only show rooms that don't require approval or are public
    // The RLS policy will handle this, but we can add a filter
    // Note: rooms with requires_approval=true can still be discovered but need approval to join

    const rooms = await getRooms(supabase, filters);

    // Add membership status for current user if authenticated
    let roomsWithMembership = rooms;
    if (user) {
      const roomIds = rooms.map(r => r.id);
      if (roomIds.length > 0) {
        const { data: memberships } = await supabase
          .from('room_memberships')
          .select('room_id, role, status')
          .eq('user_id', user.id)
          .in('room_id', roomIds);

        const membershipMap = new Map(
          memberships?.map((m: { room_id: string; role: string; status: string }) => [m.room_id, { role: m.role, status: m.status }]) || []
        );

        roomsWithMembership = rooms.map(room => ({
          ...room,
          user_membership: membershipMap.get(room.id) || null,
        }));
      }
    }

    return NextResponse.json({
      rooms: roomsWithMembership,
      limit: filters.limit,
      offset: filters.offset,
    });
  } catch (error) {
    console.error('Room search GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}