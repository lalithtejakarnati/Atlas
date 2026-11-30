/**
 * Phase 15: Learning Rooms API
 * GET /api/rooms - List rooms with filters
 * POST /api/rooms - Create a new room
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import {
  createRoom,
  getRooms,
  type RoomFilters,
  type CreateRoomInput
} from '@/lib/rooms/room-service';
import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    // Get current user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Parse query parameters
    const { searchParams } = new URL(request.url);

    const filters: RoomFilters = {
      room_type: searchParams.get('room_type') as RoomFilters['room_type'],
      subject: searchParams.get('subject') || undefined,
      technologies: searchParams.get('technologies')?.split(',').filter(Boolean),
      skill_level: searchParams.get('skill_level') || undefined,
      search: searchParams.get('search') || undefined,
      tags: searchParams.get('tags')?.split(',').filter(Boolean),
      is_active: searchParams.get('is_active') === 'false' ? false : true,
      owner_id: searchParams.get('owner_id') || undefined,
      member_id: searchParams.get('member_id') || user.id, // Default to current user's rooms
      limit: parseInt(searchParams.get('limit') || '20'),
      offset: parseInt(searchParams.get('offset') || '0'),
      sort_by: (searchParams.get('sort_by') as RoomFilters['sort_by']) || 'last_activity_at',
      sort_order: (searchParams.get('sort_order') as RoomFilters['sort_order']) || 'desc',
    };

    // Remove undefined values
    Object.keys(filters).forEach(key => {
      if (filters[key as keyof RoomFilters] === undefined) {
        delete filters[key as keyof RoomFilters];
      }
    });

    const rooms = await getRooms(supabase, filters);

    return NextResponse.json({
      rooms,
      limit: filters.limit,
      offset: filters.offset,
    });
  } catch (error) {
    console.error('Rooms GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    // Get current user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();

    const input: CreateRoomInput = {
      name: body.name,
      description: body.description,
      room_type: body.room_type,
      subject: body.subject,
      technologies: body.technologies,
      skill_level: body.skill_level,
      max_members: body.max_members,
      is_nsfw: body.is_nsfw,
      requires_approval: body.requires_approval,
      avatar_url: body.avatar_url,
      cover_url: body.cover_url,
      rules: body.rules,
      tags: body.tags,
      settings: body.settings,
    };

    if (!input.name) {
      return NextResponse.json({ error: 'Room name is required' }, { status: 400 });
    }

    const room = await createRoom(supabase, input, user.id);

    return NextResponse.json({ room }, { status: 201 });
  } catch (error) {
    console.error('Rooms POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}