/**
 * Phase 13: Practice Instance Detail API
 * GET /api/ai/practice/[id] - Get a specific practice instance
 * POST /api/ai/practice/[id] - Submit and validate a practice response
 */

import { SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createServerClient } from '@/lib/server/supabase-server';

async function getPracticeAndVerify(supabase: SupabaseClient, userId: string, practiceId: string) {
  const { data, error } = await supabase
    .from('practice_instances')
    .select('*')
    .eq('id', practiceId)
    .eq('user_id', userId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    throw new Error(`Failed to fetch practice instance: ${error.message}`);
  }
  return data;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const practice = await getPracticeAndVerify(supabase, user.id, id);

    if (!practice) {
      return NextResponse.json({ error: 'Practice instance not found' }, { status: 404 });
    }

    // Also fetch template info for rendering
    const { data: template } = await supabase
      .from('practice_templates')
      .select('*')
      .eq('id', practice.template_id)
      .single();

    return NextResponse.json({ practice, template });
  } catch (error) {
    console.error('[Practice Detail API] Error fetching:', error);
    return NextResponse.json({ error: 'Failed to fetch practice instance' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const { studentResponse } = body;

    if (studentResponse === undefined || studentResponse === null) {
      return NextResponse.json({ error: 'studentResponse is required' }, { status: 400 });
    }

    // Verify ownership first
    const existing = await getPracticeAndVerify(supabase, user.id, id);
    if (!existing) {
      return NextResponse.json({ error: 'Practice instance not found' }, { status: 404 });
    }

    // Check if already completed
    if (existing.status === 'completed' || existing.status === 'submitted') {
      return NextResponse.json({ error: 'Practice already submitted' }, { status: 400 });
    }

    // Get template for validation
    const { data: template } = await supabase
      .from('practice_templates')
      .select('*')
      .eq('id', existing.template_id)
      .single();

    // Validate practice response based on template validation spec
    let validationResult: { passed: boolean; score: number; feedback: string; details: Record<string, unknown> } = {
      passed: false,
      score: 0,
      feedback: '',
      details: {},
    };

    if (template) {
      const validationSpec = template.validation_spec as Record<string, unknown>;
      validationResult = validatePracticeResponse(studentResponse, existing, template, validationSpec);
    } else {
      // Fallback validation
      validationResult = {
        passed: true,
        score: 100,
        feedback: 'Practice submitted successfully',
        details: {},
      };
    }

    // Update practice instance with response and validation result
    const { data: updatedPractice, error } = await supabase
      .from('practice_instances')
      .update({
        student_response: studentResponse,
        status: validationResult.passed ? 'completed' : 'submitted',
        validation_result: validationResult.details,
        score: validationResult.score,
        feedback: validationResult.feedback,
        completed_at: validationResult.passed ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .eq('user_id', user.id)
      .select()
      .single();

    if (error) {
      console.error('[Practice Detail API] Error updating:', error);
      return NextResponse.json({ error: 'Failed to update practice instance' }, { status: 500 });
    }

    return NextResponse.json({
      practice: updatedPractice,
      validationResult,
    });
  } catch (error) {
    console.error('[Practice Detail API] Error validating:', error);
    if (error instanceof Error && error.message.includes('Invalid')) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: 'Failed to validate practice' }, { status: 500 });
  }
}

function validatePracticeResponse(
  studentResponse: string,
  practice: any,
  template: any,
  validationSpec: Record<string, unknown>
): { passed: boolean; score: number; feedback: string; details: Record<string, unknown> } {
  const practiceType = template.practice_type;
  const expectedSolution = practice.expected_solution || '';

  // Basic validation based on practice type
  switch (practiceType) {
    case 'code_completion':
    case 'guided_exercise':
    case 'debugging':
    case 'sql_query':
    case 'mini_project': {
      // For code-based exercises, check if response contains key elements
      const keyElements = validationSpec.keyElements as string[] || [];
      const foundElements = keyElements.filter(el =>
        studentResponse.toLowerCase().includes(el.toLowerCase())
      ).length;
      const elementScore = keyElements.length > 0 ? (foundElements / keyElements.length) * 100 : 50;

      // Also check for expected solution similarity (basic check)
      const solutionScore = expectedSolution && studentResponse.length > 0
        ? Math.min(100, (studentResponse.length / Math.max(expectedSolution.length, 1)) * 80 + 20)
        : elementScore;

      const score = Math.round((elementScore + solutionScore) / 2);
      const passed = score >= 70;

      return {
        passed,
        score,
        feedback: passed
          ? 'Good job! Your solution covers the key concepts.'
          : 'Your solution needs improvement. Review the key elements and try again.',
        details: {
          keyElementsFound: foundElements,
          keyElementsTotal: keyElements.length,
          elementScore,
          solutionScore,
        },
      };
    }

    case 'concept_check': {
      // For concept checks, look for key terms
      const keyTerms = validationSpec.keyTerms as string[] || [];
      const foundTerms = keyTerms.filter(term =>
        studentResponse.toLowerCase().includes(term.toLowerCase())
      ).length;
      const termScore = keyTerms.length > 0 ? (foundTerms / keyTerms.length) * 100 : 50;
      const passedConcept = termScore >= 60;

      return {
        passed: passedConcept,
        score: Math.round(termScore),
        feedback: passedConcept
          ? 'Correct! You understand the concept well.'
          : 'You missed some key terms. Review the concept and try again.',
        details: {
          keyTermsFound: foundTerms,
          keyTermsTotal: keyTerms.length,
        },
      };
    }

    default:
      return {
        passed: true,
        score: 100,
        feedback: 'Practice submitted successfully',
        details: {},
      };
  }
}