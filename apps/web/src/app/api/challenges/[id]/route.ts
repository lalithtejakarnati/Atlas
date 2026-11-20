// Challenge API route for Phase 4
// This file will be called by:
// - apps/web/src/components/coding-exercise/CodingExercise.tsx (fetchConfig function, line ~70)
// No existing file serves this purpose - new Phase 4 API route
// Data schemas: reads challenges table, challenge_tests table, writes ExerciseConfig JSON response
// User instruction: "Fetch exercise data from challenges table (linked to lesson)"

import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';

import { createSupabaseServerClientForHandler } from '@/lib/server/supabase-server';

export type SupportedLanguage = 'python' | 'sql' | 'javascript' | 'typescript' | 'html';

export function resolveChallengeLanguage(challenge: {
  domain_slug?: string | null;
  type?: string | null;
  exercise_type?: string | null;
  title?: string | null;
  starter_code?: string | null;
}): SupportedLanguage | null {
  if (!challenge) return null;

  // 1. SQL detection
  if (
    challenge.domain_slug === 'database' ||
    challenge.type === 'sql' ||
    challenge.exercise_type === 'sql'
  ) {
    return 'sql';
  }

  // 2. HTML detection
  if (
    challenge.title?.toLowerCase().includes('html') ||
    challenge.starter_code?.includes('<!DOCTYPE') ||
    challenge.starter_code?.includes('<html>')
  ) {
    return 'html';
  }

  // 3. TypeScript detection
  if (
    challenge.title?.toLowerCase().includes('typescript') ||
    challenge.starter_code?.includes(': string') ||
    challenge.starter_code?.includes('<T>')
  ) {
    return 'typescript';
  }

  // 4. Python detection
  if (
    challenge.title?.toLowerCase().includes('python') ||
    challenge.starter_code?.includes('def ') ||
    (challenge.domain_slug === 'backend' && challenge.type === 'coding')
  ) {
    return 'python';
  }

  // 5. JavaScript detection
  if (
    challenge.title?.toLowerCase().includes('javascript') ||
    challenge.title?.toLowerCase().includes('react') ||
    challenge.title?.toLowerCase().includes('array') ||
    challenge.starter_code?.includes('function') ||
    challenge.starter_code?.includes('const ') ||
    (challenge.domain_slug === 'frontend' && challenge.type === 'coding')
  ) {
    return 'javascript';
  }

  return null;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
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

    // Fetch challenge
    const { data: challenge, error: challengeError } = await supabase
      .from('challenges')
      .select('*')
      .eq('id', id)
      .single();

    if (challengeError || !challenge) {
      return NextResponse.json({ error: 'Challenge not found' }, { status: 404 });
    }

    // Fetch challenge tests
    const { data: tests, error: testsError } = await supabase
      .from('challenge_tests')
      .select('*')
      .eq('challenge_id', id);

    if (testsError) {
      console.error('Challenge tests fetch error:', testsError);
    }

    // Parse expected output for SQL (it's stored as JSON string in challenge_tests but Supabase may auto-parse JSONB)
    function parseExpectedForSQL(expected: any): any[][] {
      // If it's already an array (Supabase auto-parsed JSONB)
      if (Array.isArray(expected)) {
        // Convert objects to arrays of values
        return expected.map((row: any) => Object.values(row));
      }
      // If it's a string, try to parse it
      if (typeof expected === 'string') {
        try {
          const parsed = JSON.parse(expected);
          if (Array.isArray(parsed)) {
            return parsed.map((row: any) => Object.values(row));
          }
          return parsed;
        } catch {
          return [];
        }
      }
      return [];
    }

    // Build exercise config
    // Determine language explicitly using resolveChallengeLanguage
    const language = resolveChallengeLanguage(challenge);
    if (!language) {
      return NextResponse.json(
        { error: 'Unsupported or missing language for challenge' },
        { status: 400 }
      );
    }
    const isSql = language === 'sql';

    const config = {
      id: challenge.id,
      title: challenge.title,
      description: challenge.description || '',
      language,
      starterCode: challenge.starter_code || '',
      solution: challenge.solution,
      validation: {
        type: isSql ? 'sql_result' : 'output',
        expectedOutput: tests?.length ? tests[0].expected : challenge.solution,
        testCases: tests?.map((test) => ({
          name: test.description || 'Test case',
          input: test.input,
          expected: test.expected,
        })),
        // For SQL, parse the expected output from JSON string to actual row data
        expectedRows: isSql && tests?.length ? tests.flatMap((t) => parseExpectedForSQL(t.expected)) : undefined,
      },
    };

    return NextResponse.json(config);
  } catch (error) {
    console.error('Challenge API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}