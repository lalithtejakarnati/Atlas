import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createSupabaseServerClientForHandler } from '@/lib/server/supabase-server';

// Check if user has completed all prerequisites for a lesson
async function checkPrerequisites(supabase: any, userId: string, lessonId: string): Promise<{ allowed: boolean; missingPrerequisites: string[] }> {
  // Get prerequisite lesson IDs
  const { data: prerequisites } = await supabase
    .from('lesson_prerequisites')
    .select('prerequisite_lesson_id')
    .eq('lesson_id', lessonId);

  if (!prerequisites || prerequisites.length === 0) {
    return { allowed: true, missingPrerequisites: [] };
  }

  const prerequisiteIds = prerequisites.map((p: { prerequisite_lesson_id: string }) => p.prerequisite_lesson_id);

  // Check which prerequisites are completed
  const { data: userProgress } = await supabase
    .from('lesson_progress')
    .select('lesson_id')
    .eq('user_id', userId)
    .eq('completed', true)
    .in('lesson_id', prerequisiteIds);

  const completedIds = new Set((userProgress || []).map((p: { lesson_id: string }) => p.lesson_id));
  const missingPrerequisites = prerequisiteIds.filter((id: string) => !completedIds.has(id));

  return { allowed: missingPrerequisites.length === 0, missingPrerequisites };
}

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createSupabaseServerClientForHandler(cookieStore);

    if (!supabase) {
      return NextResponse.json({ error: 'Supabase not configured' }, { status: 500 });
    }

    // Get authenticated user
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { lesson_id, completed = true, time_spent = 0 } = body;

    if (!lesson_id) {
      return NextResponse.json({ error: 'lesson_id is required' }, { status: 400 });
    }

    // Verify lesson exists
    const { data: lesson, error: lessonError } = await supabase
      .from('lessons')
      .select('id')
      .eq('id', lesson_id)
      .single();

    if (lessonError || !lesson) {
      return NextResponse.json({ error: 'Lesson not found' }, { status: 404 });
    }

    // Enforce prerequisites: user cannot complete a lesson whose prerequisites are not met
    if (completed) {
      const { allowed, missingPrerequisites } = await checkPrerequisites(supabase, user.id, lesson_id);
      if (!allowed) {
        // Get titles of missing prerequisite lessons for better error message
        const { data: missingLessons } = await supabase
          .from('lessons')
          .select('title, slug')
          .in('id', missingPrerequisites);

        const missingTitles = (missingLessons || []).map((l: { title: string; slug: string }) => l.title).join(', ');

        return NextResponse.json(
          {
            error: 'Prerequisites not met',
            message: `Cannot complete lesson. Complete these prerequisite lessons first: ${missingTitles}`,
            missingPrerequisites: missingLessons || [],
          },
          { status: 403 }
        );
      }
    }

    // Upsert lesson progress
    const now = new Date().toISOString();
    const { data: progress, error: progressError } = await supabase
      .from('lesson_progress')
      .upsert({
        user_id: user.id,
        lesson_id: lesson_id,
        completed,
        start_time: completed ? now : null,
        end_time: completed ? now : null,
        time_spent,
        updated_at: now,
      }, {
        onConflict: 'user_id,lesson_id',
      })
      .select()
      .single();

    if (progressError) {
      console.error('Progress upsert error:', progressError);
      return NextResponse.json({ error: 'Failed to update progress' }, { status: 500 });
    }

    // Update course progress if lesson completed
    if (completed) {
      await updateCourseProgress(supabase, user.id, lesson_id);
    }

    return NextResponse.json({ success: true, progress });
  } catch (error) {
    console.error('Progress API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

async function updateCourseProgress(supabase: any, userId: string, lessonId: string) {
  try {
    // Get the course ID for this lesson
    const { data: lesson } = await supabase
      .from('lessons')
      .select('module_id')
      .eq('id', lessonId)
      .single();

    if (!lesson) return;

    const { data: module } = await supabase
      .from('modules')
      .select('course_id')
      .eq('id', lesson.module_id)
      .single();

    if (!module) return;

    const courseId = module.course_id;

    // Get all lessons in this course
    const { data: courseLessons } = await supabase
      .from('lessons')
      .select('id')
      .eq('module.course_id', courseId);

    if (!courseLessons) return;

    const lessonIds = courseLessons.map((l: { id: string }) => l.id);

    // Get user's progress for all lessons in this course
    const { data: userProgress } = await supabase
      .from('lesson_progress')
      .select('lesson_id, completed')
      .eq('user_id', userId)
      .in('lesson_id', lessonIds);

    const completedCount = userProgress?.filter((p: { completed: boolean }) => p.completed).length || 0;
    const totalCount = lessonIds.length;
    const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
    const courseCompleted = completedCount === totalCount && totalCount > 0;

    // Upsert course progress
    await supabase
      .from('course_progress')
      .upsert({
        user_id: userId,
        course_id: courseId,
        completed: courseCompleted,
        lesson_ids: lessonIds,
        progress: progressPercent,
        updated_at: new Date().toISOString(),
      }, {
        onConflict: 'user_id,course_id',
      });
  } catch (error) {
    console.error('Course progress update error:', error);
  }
}

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createSupabaseServerClientForHandler(cookieStore);

    if (!supabase) {
      return NextResponse.json({ error: 'Supabase not configured' }, { status: 500 });
    }

    // Get authenticated user
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const lessonId = searchParams.get('lesson_id');
    const courseId = searchParams.get('course_id');

    if (lessonId) {
      // Get specific lesson progress
      const { data: progress, error } = await supabase
        .from('lesson_progress')
        .select('*')
        .eq('user_id', user.id)
        .eq('lesson_id', lessonId)
        .single();

      if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
        return NextResponse.json({ error: 'Failed to fetch progress' }, { status: 500 });
      }

      return NextResponse.json({ progress: progress || { completed: false } });
    }

    if (courseId) {
      // Get course progress
      const { data: progress, error } = await supabase
        .from('course_progress')
        .select('*')
        .eq('user_id', user.id)
        .eq('course_id', courseId)
        .single();

      if (error && error.code !== 'PGRST116') {
        return NextResponse.json({ error: 'Failed to fetch progress' }, { status: 500 });
      }

      return NextResponse.json({ progress: progress || { completed: false, progress: 0 } });
    }

    // Get all lesson progress for user
    const { data: allProgress, error } = await supabase
      .from('lesson_progress')
      .select('lesson_id, completed')
      .eq('user_id', user.id);

    if (error) {
      return NextResponse.json({ error: 'Failed to fetch progress' }, { status: 500 });
    }

    return NextResponse.json({ progress: allProgress || [] });
  } catch (error) {
    console.error('Progress GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}