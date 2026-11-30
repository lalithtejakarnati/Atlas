/**
 * Phase 12: AI Streaming Response API
 * POST /api/ai/stream - Stream AI responses for real-time teaching interactions
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createAIService, buildEnhancedContextPackage } from '@/lib/ai/service';
import {
  TeachingActivityType,
  TeachingSessionType,
  VisualArtifactType,
  VisualRenderFormat,
} from '@/lib/ai/types';
import { createServerClient } from '@/lib/server/supabase-server';

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const {
      // Core request
      message,
      interactionType, // 'hint' | 'explanation' | 'debug' | 'recommendation' | 'conversation' | 'teaching_action'

      // Context
      contextType, // 'lesson' | 'exercise' | 'project' | 'general'
      contextId,

      // Teaching session context (optional but recommended)
      sessionId,
      sessionType,
      currentConcept,
      learningObjective,
      conceptsCovered,

      // For specific interaction types
      code,
      error: errorMessage,
      expected,
      concept,
      level,
      language,

      // Options
      stream = true,
      temperature = 0.7,
      maxTokens = 2000,
    } = body;

    // Validate required fields
    if (!message || typeof message !== 'string') {
      return NextResponse.json({ error: 'message is required' }, { status: 400 });
    }

    if (!interactionType) {
      return NextResponse.json({ error: 'interactionType is required' }, { status: 400 });
    }

    if (!contextType || !['lesson', 'exercise', 'project', 'general'].includes(contextType)) {
      return NextResponse.json({ error: 'Invalid contextType' }, { status: 400 });
    }

    if (!contextId) {
      return NextResponse.json({ error: 'contextId is required' }, { status: 400 });
    }

    // Verify user has access to this context
    const hasAccess = await verifyContextAccess(supabase, user.id, contextType, contextId);
    if (!hasAccess) {
      return NextResponse.json({ error: 'Access denied to this context' }, { status: 403 });
    }

    // Create or get teaching session if provided
    let teachingSessionId = sessionId;
    if (sessionType && !teachingSessionId) {
      // Check if there's an active session for this context
      const { data: existingSession } = await supabase
        .from('teaching_sessions')
        .select('id')
        .eq('user_id', user.id)
        .eq('session_type', sessionType)
        .eq('status', 'active')
        .order('last_activity_at', { ascending: false })
        .limit(1)
        .single();

      if (existingSession) {
        teachingSessionId = existingSession.id;
      } else {
        // Create new teaching session with AI conversation
        // First, get or create AI conversation
        const { data: conversation } = await supabase
          .from('ai_conversations')
          .select('id')
          .eq('user_id', user.id)
          .eq('context_type', contextType)
          .eq('context_id', contextId)
          .order('updated_at', { ascending: false })
          .limit(1)
          .single();

        let conversationId = conversation?.id;

        if (!conversationId) {
          const { data: newConv } = await supabase
            .from('ai_conversations')
            .insert({
              user_id: user.id,
              context_type: contextType,
              context_id: contextId,
              title: `${contextId} - AI Teacher`,
            })
            .select()
            .single();
          conversationId = newConv?.id ?? null;
        }

        if (conversationId) {
          const { data: newSession } = await supabase
            .from('teaching_sessions')
            .insert({
              user_id: user.id,
              conversation_id: conversationId,
              session_type: sessionType,
              status: 'active',
              lesson_id: contextType === 'lesson' ? contextId : null,
              exercise_id: contextType === 'exercise' ? contextId : null,
              project_id: contextType === 'project' ? contextId : null,
              learning_objective: learningObjective ?? `Master ${contextId}`,
              current_concept: currentConcept ?? contextId,
              concepts_covered: conceptsCovered ?? [],
            })
            .select()
            .single();

          if (newSession) {
            teachingSessionId = newSession.id;
          }
        }
      }
    }

    const service = await createAIService(user.id);

    // Build enhanced context if teaching session exists
    let enhancedContext: import('@/lib/ai/service').EnhancedContextPackage | undefined;
    if (teachingSessionId) {
      // Build enhanced context package (includes teacher identity and learner memory)
      enhancedContext = await buildEnhancedContextPackage(
        user.id,
        contextType,
        contextId,
        teachingSessionId
      );
    }

    // Handle streaming response
    if (stream) {
      const encoder = new TextEncoder();
      let accumulatedContent = '';
      let activityRecorded = false;

      const stream = new ReadableStream({
        async start(controller) {
          try {
            let responseStream;

            switch (interactionType) {
              case 'hint': {
                responseStream = service.streamHint({
                  question: message,
                  code,
                  contextType,
                  contextId,
                  enhancedContext,
                });
                break;
              }
              case 'explanation': {
                responseStream = service.streamExplanation({
                  concept: concept ?? message,
                  contextType,
                  contextId,
                  level,
                  language,
                  enhancedContext,
                });
                break;
              }
              case 'debug': {
                responseStream = service.streamDebugHelp({
                  code: code ?? '',
                  error: errorMessage ?? '',
                  expected: expected ?? '',
                  contextType,
                  contextId,
                  enhancedContext,
                });
                break;
              }
              case 'recommendation': {
                responseStream = service.streamRecommendation({
                  contextType,
                  contextId,
                  enhancedContext,
                });
                break;
              }
              case 'conversation': {
                responseStream = service.streamConversation({
                  message,
                  contextType,
                  contextId,
                  enhancedContext,
                });
                break;
              }
              case 'teaching_action': {
                // Use teaching engine for structured teaching actions
                responseStream = service.streamTeachingAction({
                  message,
                  sessionId: teachingSessionId,
                  sessionType: sessionType as TeachingSessionType,
                  currentConcept,
                  learningObjective,
                  conceptsCovered: conceptsCovered ?? [],
                  contextType,
                  contextId,
                  enhancedContext,
                });
                break;
              }
              default:
                throw new Error(`Unknown interactionType: ${interactionType}`);
            }

            for await (const chunk of responseStream) {
              accumulatedContent += chunk.content ?? '';

              const data = JSON.stringify({
                content: chunk.content,
                isComplete: chunk.isComplete,
                usage: chunk.usage,
                sessionId: teachingSessionId,
              });
              controller.enqueue(encoder.encode(`data: ${data}\n\n`));

              // Record teaching activity on completion (streaming)
              if (chunk.isComplete && teachingSessionId && interactionType !== 'conversation' && !activityRecorded) {
                activityRecorded = true;
                try {
                  await service.recordTeachingActivity({
                    sessionId: teachingSessionId,
                    activityType: mapInteractionToActivityType(interactionType),
                    concept: currentConcept,
                    explanation: accumulatedContent,
                    questionAsked: message,
                    metadata: { interactionType, streaming: true },
                  });

                  // Update session with current concept and concepts covered
                  if (currentConcept) {
                    const covered = conceptsCovered ?? [];
                    if (currentConcept && !covered.includes(currentConcept)) {
                      covered.push(currentConcept);
                    }
                    await supabase
                      .from('teaching_sessions')
                      .update({
                        current_concept: currentConcept,
                        concepts_covered: covered,
                        last_activity_at: new Date().toISOString(),
                      })
                      .eq('id', teachingSessionId);
                  }
                } catch (activityError) {
                  console.error('[AI Stream] Failed to record activity:', activityError);
                }
              }
            }

            controller.close();
          } catch (error) {
            console.error('[AI Stream] Error:', error);
            const errorData = JSON.stringify({
              error: error instanceof Error ? error.message : 'Stream error',
              isComplete: true,
            });
            controller.enqueue(encoder.encode(`data: ${errorData}\n\n`));
            controller.close();
          }
        },
      });

      return new NextResponse(stream, {
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive',
        },
      });
    } else {
      // Non-streaming response
      let response;

      switch (interactionType) {
        case 'hint':
          response = await service.getHint({
            question: message,
            code,
            contextType,
            contextId,
          });
          break;
        case 'explanation':
          response = await service.getExplanation({
            concept: concept ?? message,
            contextType,
            contextId,
            level,
            language,
          });
          break;
        case 'debug':
          response = await service.getDebugHelp({
            code: code ?? '',
            error: errorMessage ?? '',
            expected: expected ?? '',
            contextType,
            contextId,
          });
          break;
        case 'recommendation':
          response = await service.getRecommendations({
            contextType,
            contextId,
          });
          break;
        case 'conversation':
          response = await service.continueConversation({
            message,
            contextType,
            contextId,
          });
          break;
        case 'teaching_action':
          response = await service.getTeachingAction({
            message,
            sessionId: teachingSessionId,
            sessionType: sessionType as TeachingSessionType,
            currentConcept,
            learningObjective,
            conceptsCovered: conceptsCovered ?? [],
            contextType,
            contextId,
          });
          break;
        default:
          return NextResponse.json({ error: `Unknown interactionType: ${interactionType}` }, { status: 400 });
      }

      // Record activity if teaching session exists
      if (teachingSessionId && interactionType !== 'conversation') {
        await service.recordTeachingActivity({
          sessionId: teachingSessionId,
          activityType: mapInteractionToActivityType(interactionType),
          concept: currentConcept,
          explanation: response.content,
          questionAsked: message,
          metadata: { interactionType },
        });

        // Update session with current concept and concepts covered
        if (currentConcept) {
          const covered = conceptsCovered ?? [];
          if (currentConcept && !covered.includes(currentConcept)) {
            covered.push(currentConcept);
          }
          await supabase
            .from('teaching_sessions')
            .update({
              current_concept: currentConcept,
              concepts_covered: covered,
              last_activity_at: new Date().toISOString(),
            })
            .eq('id', teachingSessionId);
        }
      }

      return NextResponse.json({
        content: response.content,
        usage: response.usage,
        sessionId: teachingSessionId,
      });
    }
  } catch (error) {
    console.error('[AI Stream] Unexpected error:', error);
    if (error instanceof Error && error.message.includes('assessment')) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

async function verifyContextAccess(
  supabase: any,
  userId: string,
  contextType: string,
  contextId: string
): Promise<boolean> {
  switch (contextType) {
    case 'lesson': {
      const { data } = await supabase
        .from('lessons')
        .select('id')
        .eq('id', contextId)
        .single();
      return !!data;
    }
    case 'exercise': {
      const { data } = await supabase
        .from('challenges')
        .select('id')
        .eq('id', contextId)
        .single();
      return !!data;
    }
    case 'project': {
      const { data } = await supabase
        .from('projects')
        .select('id')
        .eq('id', contextId)
        .eq('is_published', true)
        .single();
      return !!data;
    }
    case 'general':
      return true;
    default:
      return false;
  }
}

function mapInteractionToActivityType(interactionType: string): TeachingActivityType {
  const map: Record<string, TeachingActivityType> = {
    hint: 'give_hint',
    explanation: 'explain_fundamentals',
    debug: 'guide_debugging',
    recommendation: 'guide_project',
    conversation: 'handle_doubt',
    teaching_action: 'explain_fundamentals',
  };
  return map[interactionType] ?? 'explain_fundamentals';
}