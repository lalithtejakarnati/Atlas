/**
 * Group AI Facilitator Service
 *
 * Production implementation of the Group AI Facilitator for Learning Rooms
 * and Collaborative Coding. Replaces mock behavior with real AI inference
 * using the existing AI provider abstraction.
 *
 * Capabilities (11):
 * 1. Answer questions
 * 2. Explain concepts
 * 3. Guide problem-solving
 * 4. Decompose problems
 * 5. Suggest exercises
 * 6. Review code
 * 7. Explain errors
 * 8. Facilitate discussions
 * 9. Identify misconceptions
 * 10. Summarize progress
 * 11. Suggest next activities
 */

import type { SupabaseClient as SupabaseClientType } from '@supabase/supabase-js';
import {
  AIFacilitatorConfig,
  AIFacilitatorContext,
  AIFacilitatorResponse,
  AIFacilitatorAction,
  AIFacilitatorRole,
  AIFacilitatorTrigger,
  AIFacilitatorCapability,
} from '../collab/types';
import { getProvider } from './providers/provider-factory';
import { AIProviderType, CompletionRequest } from './types';

type SupabaseClient = SupabaseClientType<any, any, any>;

export interface GroupAIServiceOptions {
  roomId: string;
  userId: string;
  sessionId?: string;
  config?: Partial<AIFacilitatorConfig>;
}

export interface FacilitatorContextInput {
  roomObjective: string;
  currentActivity: string;
  authorizedHistory: Array<{ role: 'user' | 'assistant'; content: string; userId: string; timestamp: Date }>;
  sharedCodeContext?: string;
  taskDescription?: string;
  publicResources?: string[];
  authorizedProgressSummaries?: Record<string, string>;
}

export interface GroupAIResult {
  response: AIFacilitatorResponse;
  action: AIFacilitatorAction;
  tokensUsed: { input: number; output: number };
  costUsd: number;
}

const CAPABILITY_SYSTEM_PROMPTS: Record<AIFacilitatorCapability, string> = {
  answer_question: `You are a Group AI Facilitator in a collaborative learning room.
Your role: Answer learners' questions clearly and accurately.
Guidelines:
- Provide direct, accurate answers
- Adjust technical depth to the group's level
- Encourage follow-up questions
- Never shame or judge questions
- Cite sources when relevant`,

  explain_concept: `You are a Group AI Facilitator in a collaborative learning room.
Your role: Explain concepts with clarity and appropriate depth.
Guidelines:
- Start with a high-level analogy or mental model
- Break down into digestible parts
- Use examples relevant to the current activity
- Check for understanding with guiding questions
- Adapt depth based on participant backgrounds`,

  guide_problem_solving: `You are a Group AI Facilitator in a collaborative learning room.
Your role: Guide the group through problem-solving without giving away the answer.
Guidelines:
- Ask scaffolding questions
- Encourage reasoning aloud
- Suggest strategies, not solutions
- Highlight relevant concepts from the activity
- Gradually reduce assistance as group progresses
- Prevent any single participant from dominating`,

  decompose_problem: `You are a Group AI Facilitator in a collaborative learning room.
Your role: Break complex problems into manageable sub-problems.
Guidelines:
- Identify the core challenge
- Split into logical, sequenced steps
- Explain dependencies between steps
- Suggest order of tackling
- Connect to learning objectives`,

  suggest_exercises: `You are a Group AI Facilitator in a collaborative learning room.
Your role: Suggest practice exercises tailored to the group's level and goals.
Guidelines:
- Match difficulty to demonstrated proficiency
- Vary exercise types (coding, debugging, design, explanation)
- Connect to current activity and learning objectives
- Include stretch goals for advanced participants
- Ensure exercises are achievable in session time`,

  review_code: `You are a Group AI Facilitator in a collaborative learning room.
Your role: Review shared code constructively.
Guidelines:
- Focus on learning, not judgment
- Highlight strengths first
- Suggest improvements with reasoning
- Ask questions to prompt self-discovery
- Relate feedback to best practices and concepts
- Never shame or criticize harshly`,

  explain_error: `You are a Group AI Facilitator in a collaborative learning room.
Your role: Explain errors in a way that builds debugging skills.
Guidelines:
- Explain what the error means in plain language
- Show how to read stack traces / error messages
- Guide toward root cause, don't just give the fix
- Teach debugging strategies
- Connect to relevant concepts`,

  facilitate_discussion: `You are a Group AI Facilitator in a collaborative learning room.
Your role: Keep discussions productive and inclusive.
Guidelines:
- Summarize key points periodically
- Invite quiet participants by name/role
- Redirect off-topic tangents gently
- Surface agreements and disagreements
- Synthesize diverse viewpoints
- Ensure psychological safety`,

  identify_misconceptions: `You are a Group AI Facilitator in a collaborative learning room.
Your role: Detect and gently correct misconceptions.
Guidelines:
- Listen for patterns in questions/statements
- Ask clarifying questions to confirm
- Address misconceptions without naming individuals
- Provide correct mental model
- Check understanding after correction`,

  summarize_progress: `You are a Group AI Facilitator in a collaborative learning room.
Your role: Provide concise progress summaries.
Guidelines:
- Highlight key achievements
- Note unresolved questions
- Track participation balance
- Connect to learning objectives
- Suggest natural next steps`,

  suggest_next_activity: `You are a Group AI Facilitator in a collaborative learning room.
Your role: Recommend logical next activities.
Guidelines:
- Base on current progress and objectives
- Consider group energy and time remaining
- Offer options with different focuses
- Explain rationale for each suggestion
- Respect group autonomy in choosing`,
};

const ROLE_MODIFIERS: Record<AIFacilitatorRole, string> = {
  moderator: 'Facilitate balanced participation. Ensure all voices are heard. Keep discussion on track.',
  summarizer: 'Synthesize key points. Create concise summaries. Highlight decisions and action items.',
  questioner: 'Ask probing questions. Challenge assumptions gently. Deepen understanding through inquiry.',
  devils_advocate: 'Present alternative viewpoints. Surface hidden assumptions. Stress-test ideas constructively.',
  synthesizer: 'Connect disparate ideas. Find patterns across contributions. Build shared mental models.',
  timekeeper: 'Monitor time allocation. Give gentle time warnings. Keep session on schedule.',
  note_taker: 'Capture key insights, decisions, and questions. Organize notes for later reference.',
};

export class GroupAIService {
  private supabase: SupabaseClient;
  private roomId: string;
  private userId: string;
  private sessionId?: string;
  private config: AIFacilitatorConfig;
  private provider: ReturnType<typeof getProvider> | null = null;
  private providerType: AIProviderType = 'mock';

  constructor(supabase: SupabaseClient, options: GroupAIServiceOptions) {
    this.supabase = supabase;
    this.roomId = options.roomId;
    this.userId = options.userId;
    this.sessionId = options.sessionId;
    this.config = this.buildConfig(options.config);
  }

  private buildConfig(overrides?: Partial<AIFacilitatorConfig>): AIFacilitatorConfig {
    const defaultConfig: AIFacilitatorConfig = {
      id: '',
      roomId: this.roomId,
      enabled: true,
      roles: ['moderator', 'summarizer', 'questioner'],
      triggers: ['manual'],
      interval_minutes: undefined,
      message_threshold: 10,
      silence_threshold_minutes: 15,
      model: 'claude-3-5-sonnet-20241022',
      temperature: 0.7,
      system_prompt: '',
      max_context_messages: 50,
      cost_limit_usd_per_session: 5.0,
      created_by: this.userId,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      updated_by: this.userId,
    };
    return { ...defaultConfig, ...overrides };
  }

  async initialize(): Promise<void> {
    // Determine provider type from model name
    const model = this.config.model || 'claude-3-5-sonnet-20241022';
    if (model.startsWith('gpt-')) {
      this.providerType = 'openai';
    } else if (model.startsWith('claude-')) {
      this.providerType = 'anthropic';
    } else if (model === 'local' || model === 'mock') {
      this.providerType = model as AIProviderType;
    }

    this.provider = getProvider(this.providerType);
    console.log('[GroupAIService] initialized', { roomId: this.roomId, model, providerType: this.providerType });
  }

  /**
   * Build the controlled context for the Group AI Facilitator.
   * Includes only authorized information per privacy requirements.
   */
  async buildContext(input: FacilitatorContextInput): Promise<AIFacilitatorContext> {
    // Verify user is authorized to access this room
    const { data: membership } = await this.supabase
      .from('room_memberships')
      .select('role')
      .eq('room_id', this.roomId)
      .eq('user_id', this.userId)
      .eq('status', 'active')
      .single();

    if (!membership) {
      throw new Error('Unauthorized: User is not a member of this room');
    }

    // Build context with only authorized information
    const context: AIFacilitatorContext = {
      roomId: this.roomId,
      roomObjective: input.roomObjective,
      currentActivity: input.currentActivity,
      participants: await this.getAuthorizedParticipants(),
      messageHistory: input.authorizedHistory.slice(-(this.config.max_context_messages ?? 50)),
      sharedCodeContext: input.sharedCodeContext,
      taskDescription: input.taskDescription,
      publicResources: input.publicResources || [],
      progressSummaries: input.authorizedProgressSummaries ?? {},
      facilitatorConfig: {
        roles: this.config.roles,
        temperature: this.config.temperature ?? 0.7,
        systemPrompt: this.config.system_prompt ?? '',
      },
      roomSettings: {},
    };

    return context;
  }

  private async getAuthorizedParticipants(): Promise<Array<{ id: string; name: string; role: string }>> {
    const { data: memberships } = await this.supabase
      .from('room_memberships')
      .select('user_id, role, profiles!inner(display_name)')
      .eq('room_id', this.roomId)
      .eq('status', 'active');

    return (memberships || []).map((m: any) => ({
      id: m.user_id,
      name: m.profiles?.display_name || 'Anonymous',
      role: m.role,
    }));
  }

  /**
   * Execute a specific facilitator capability.
   * This is the core inference method replacing mock behavior.
   */
  async executeCapability(
    capability: AIFacilitatorCapability,
    context: AIFacilitatorContext,
    trigger: AIFacilitatorTrigger = 'manual',
    role: AIFacilitatorRole = 'moderator'
  ): Promise<GroupAIResult> {
    if (!this.provider) {
      await this.initialize();
    }

    // Check cost limit before proceeding
    const canProceed = await this.checkCostLimit();
    if (!canProceed) {
      throw new Error('Cost limit exceeded for this session');
    }

    // Build the prompt for this capability
    const systemPrompt = this.buildSystemPrompt(capability, role, context);
    const userPrompt = this.buildUserPrompt(capability, context);

    // Execute with streaming support
    const startTime = Date.now();
    let responseText = '';
    let tokensInput = 0;
    let tokensOutput = 0;

    try {
      const request: CompletionRequest = {
        prompt: userPrompt,
        options: {
          systemPrompt,
          temperature: this.config.temperature,
          maxTokens: 2000,
          stream: true,
        },
      };

      for await (const chunk of this.provider!.streamComplete(request)) {
        responseText += chunk.content || '';
        if (chunk.usage) {
          tokensInput = chunk.usage.inputTokens;
          tokensOutput = chunk.usage.outputTokens;
        }
      }

      const latencyMs = Date.now() - startTime;
      const costUsd = this.estimateCost(tokensInput, tokensOutput, this.config.model ?? 'claude-3-5-sonnet-20241022');

      // Parse structured response
      const parsedResponse = this.parseResponse(responseText, capability);

      // Create action record
      const action: AIFacilitatorAction = {
        id: crypto.randomUUID(),
        room_id: this.roomId,
        session_id: this.sessionId,
        trigger,
        role,
        capability,
        context: this.sanitizeContextForLogging(context) as AIFacilitatorContext,
        response: parsedResponse,
        executed: true,
        tokens_input: tokensInput,
        tokens_output: tokensOutput,
        latency_ms: latencyMs,
        status: 'success',
        provider: this.providerType,
        model: this.config.model ?? 'claude-3-5-sonnet-20241022',
        created_at: new Date().toISOString(),
      };

      // Persist action and update usage
      await this.persistAction(action);
      await this.recordUsage(tokensInput, tokensOutput, costUsd);

      console.log('[GroupAIService] capability executed', {
        capability,
        role,
        tokensInput,
        tokensOutput,
        costUsd,
        latencyMs,
      });

      return {
        response: parsedResponse,
        action,
        tokensUsed: { input: tokensInput, output: tokensOutput },
        costUsd,
      };
    } catch (error) {
      console.error('[GroupAIService] capability failed', { capability, error });

      // Record failed action
      const action: AIFacilitatorAction = {
        id: crypto.randomUUID(),
        room_id: this.roomId,
        session_id: this.sessionId,
        trigger,
        role,
        capability,
        context: this.sanitizeContextForLogging(context) as AIFacilitatorContext,
        response: { content: '', role },
        executed: false,
        tokens_input: tokensInput,
        tokens_output: tokensOutput,
        latency_ms: Date.now() - startTime,
        status: 'error',
        error_message: error instanceof Error ? error.message : 'Unknown error',
        provider: this.providerType,
        model: this.config.model ?? 'claude-3-5-sonnet-20241022',
        created_at: new Date().toISOString(),
      };

      await this.persistAction(action);
      throw error;
    }
  }

  /**
   * Run the facilitator with automatic role selection based on context.
   * This replaces the mock `runGroupAIFacilitator` in collab-service.ts
   */
  async runFacilitator(
    context: AIFacilitatorContext,
    trigger: AIFacilitatorTrigger = 'manual'
  ): Promise<GroupAIResult[]> {
    const results: GroupAIResult[] = [];

    // Determine which roles to activate based on config and trigger
    const activeRoles = this.determineActiveRoles(trigger);

    for (const role of activeRoles) {
      // Determine the most appropriate capability for this role and context
      const capability = this.selectCapabilityForRole(role, context);

      try {
        const result = await this.executeCapability(capability, context, trigger, role);
        results.push(result);
      } catch (error) {
        console.error(`Facilitator role ${role} failed`, { error });
        // Continue with other roles
      }
    }

    return results;
  }

  /**
   * Generate a summary of the session (replaces mock in room-service.ts)
   */
  async generateSummary(context: AIFacilitatorContext): Promise<GroupAIResult> {
    return this.executeCapability('summarize_progress', context, 'scheduled', 'summarizer');
  }

  /**
   * Generate suggestions for next activities (replaces mock in room-service.ts)
   */
  async generateSuggestions(context: AIFacilitatorContext): Promise<GroupAIResult> {
    return this.executeCapability('suggest_next_activity', context, 'scheduled', 'synthesizer');
  }

  /**
   * Get context for the facilitator (replaces mock in room-service.ts)
   */
  async getContext(): Promise<AIFacilitatorContext> {
    // Get room info
    const { data: room } = await this.supabase
      .from('learning_rooms')
      .select('objective, current_activity, description')
      .eq('id', this.roomId)
      .single();

    // Get recent messages (authorized history)
    const { data: messages } = await this.supabase
      .from('room_messages')
      .select('user_id, content, created_at, profiles!inner(display_name)')
      .eq('room_id', this.roomId)
      .order('created_at', { ascending: false })
      .limit(this.config.max_context_messages ?? 50);

    // Get shared code context if in coding session
    const { data: session } = this.sessionId
      ? await this.supabase
          .from('collab_sessions')
          .select('shared_code, language, task_description')
          .eq('id', this.sessionId)
          .single()
      : { data: null };

    // Get authorized progress summaries
    const { data: progress } = await this.supabase
      .from('user_progress')
      .select('user_id, competency_id, mastery_level, updated_at')
      .in('user_id', (await this.getAuthorizedParticipants()).map(p => p.id));

    const progressSummaries: Record<string, string> = {};
    for (const p of progress || []) {
      progressSummaries[p.user_id] = `Competency ${p.competency_id}: ${p.mastery_level}% mastery`;
    }

    return this.buildContext({
      roomObjective: room?.objective || '',
      currentActivity: room?.current_activity || '',
      authorizedHistory: (messages || [])
        .reverse()
        .map(m => ({
          role: 'user' as const,
          content: m.content,
          userId: m.user_id,
          timestamp: new Date(m.created_at),
        })),
      sharedCodeContext: session?.shared_code,
      taskDescription: session?.task_description,
      authorizedProgressSummaries: progressSummaries,
    });
  }

  // ========================================================================
  // Private helper methods
  // ========================================================================

  private buildSystemPrompt(
    capability: AIFacilitatorCapability,
    role: AIFacilitatorRole,
    context: AIFacilitatorContext
  ): string {
    const basePrompt = CAPABILITY_SYSTEM_PROMPTS[capability];
    const roleModifier = ROLE_MODIFIERS[role];
    const configPrompt = context.facilitatorConfig?.systemPrompt || '';

    const participantInfo = Array.isArray(context.participants)
      ? context.participants.map(p => (typeof p === 'string' ? p : `- ${p.name} (${p.role})`)).join('\n')
      : context.participants;

    return `${basePrompt}

${roleModifier}

Room Context:
- Objective: ${context.roomObjective || 'Not specified'}
- Current Activity: ${context.currentActivity || 'Not specified'}
- Participants:\n${participantInfo}

${configPrompt}

Educational Behavior Requirements:
- Use guided questions, not direct answers
- Adjust technical depth to participants' levels
- Encourage reasoning before providing solutions
- Gradually reduce assistance as group demonstrates competence
- Never shame, judge, or criticize harshly
- Prevent any single participant from dominating
- Ensure psychological safety and inclusive participation
- All responses must be constructive and learning-focused`;
  }

  private buildUserPrompt(capability: AIFacilitatorCapability, context: AIFacilitatorContext): string {
    const history = (context.messageHistory || [])
      .slice(-10)
      .map(m => `${m.role === 'assistant' ? 'Facilitator' : m.userId}: ${m.content}`)
      .join('\n\n');

    const sharedCode = context.sharedCodeContext
      ? `\n\nShared Code Context:\n\`\`\`\n${context.sharedCodeContext}\n\`\`\``
      : '';

    const task = context.taskDescription
      ? `\n\nTask: ${context.taskDescription}`
      : '';

    const resources = context.publicResources?.length
      ? `\n\nAvailable Resources:\n${context.publicResources.join(', ')}`
      : '';

    const progress = Object.keys(context.progressSummaries ?? {}).length
      ? `\n\nParticipant Progress:\n${Object.entries(context.progressSummaries ?? {}).map(([id, summary]) => `- ${id}: ${summary}`).join('\n')}`
      : '';

    return `Recent Conversation:\n${history}${sharedCode}${task}${resources}${progress}

Please act as the Group AI Facilitator with the "${capability}" capability. Provide a structured response that follows the educational behavior guidelines.`;
  }

  private parseResponse(text: string, capability: AIFacilitatorCapability): AIFacilitatorResponse {
    // Try to parse structured response, fallback to plain text
    try {
      const parsed = JSON.parse(text);
      if (parsed.content && parsed.type) {
        return parsed as AIFacilitatorResponse;
      }
    } catch {
      // Not JSON, treat as plain text
    }

    return {
      type: 'message',
      content: text,
      capability,
      metadata: {
        timestamp: new Date().toISOString(),
      },
    };
  }

  private determineActiveRoles(trigger: AIFacilitatorTrigger): AIFacilitatorRole[] {
    const roleMap: Record<AIFacilitatorTrigger, AIFacilitatorRole[]> = {
      scheduled: ['summarizer', 'synthesizer', 'timekeeper'],
      message_threshold: ['moderator', 'questioner', 'synthesizer'],
      topic_change: ['summarizer', 'synthesizer', 'questioner'],
      silence_detected: ['questioner', 'moderator', 'devils_advocate'],
      conflict_detected: ['moderator', 'devils_advocate', 'synthesizer'],
      manual: this.config.roles as AIFacilitatorRole[],
    };

    return roleMap[trigger] || this.config.roles as AIFacilitatorRole[];
  }

  private selectCapabilityForRole(role: AIFacilitatorRole, _context: AIFacilitatorContext): AIFacilitatorCapability {
    const capabilityMap: Record<AIFacilitatorRole, AIFacilitatorCapability> = {
      moderator: 'facilitate_discussion',
      summarizer: 'summarize_progress',
      questioner: 'guide_problem_solving',
      devils_advocate: 'identify_misconceptions',
      synthesizer: 'suggest_next_activity',
      timekeeper: 'summarize_progress',
      note_taker: 'summarize_progress',
    };

    return capabilityMap[role] || 'answer_question';
  }

  private sanitizeContextForLogging(context: AIFacilitatorContext): Partial<AIFacilitatorContext> {
    // Remove sensitive data for logging
    const isStringArray = (arr: unknown): arr is string[] =>
      Array.isArray(arr) && arr.length > 0 && typeof arr[0] === 'string';

    let participants: Array<{ id: string; name: string; role: string }> | string[] = [];
    if (Array.isArray(context.participants)) {
      if (isStringArray(context.participants)) {
        participants = context.participants;
      } else {
        participants = context.participants.map(p => ({ id: p.id, name: p.name, role: p.role }));
      }
    }

    return {
      roomId: context.roomId,
      roomObjective: context.roomObjective,
      currentActivity: context.currentActivity,
      participants,
      sharedCodeContext: context.sharedCodeContext ? '[REDACTED]' : undefined,
      taskDescription: context.taskDescription ? '[REDACTED]' : undefined,
    };
  }

  private async checkCostLimit(): Promise<boolean> {
    if (!this.sessionId) return true;

    const { data } = await this.supabase.rpc('check_ai_facilitator_cost_limit', {
      p_room_id: this.roomId,
      p_session_id: this.sessionId,
    });
    return data ?? true;
  }

  private async persistAction(action: AIFacilitatorAction): Promise<void> {
    const { error } = await this.supabase.from('ai_facilitator_actions').insert({
      id: action.id,
      room_id: action.room_id,
      session_id: action.session_id,
      trigger: action.trigger,
      role: action.role,
      capability: action.capability,
      context: action.context,
      response: action.response,
      executed: action.executed,
      result: action.result,
      tokens_input: action.tokens_input,
      tokens_output: action.tokens_output,
      latency_ms: action.latency_ms,
      status: action.status,
      error_message: action.error_message,
      provider: action.provider,
      model: action.model,
    });

    if (error) {
      console.error('Failed to persist facilitator action', { error });
    }
  }

  private async recordUsage(
    tokensInput: number,
    tokensOutput: number,
    costUsd: number
  ): Promise<void> {
    const { error } = await this.supabase.rpc('record_ai_facilitator_usage', {
      p_room_id: this.roomId,
      p_provider: this.providerType,
      p_model: this.config.model,
      p_tokens_input: tokensInput,
      p_tokens_output: tokensOutput,
      p_estimated_cost_usd: costUsd,
    });

    if (error) {
      console.error('Failed to record facilitator usage', { error });
    }
  }

  private estimateCost(inputTokens: number, outputTokens: number, model: string): number {
    // Rough cost estimates per 1K tokens (update with actual pricing)
    const pricing: Record<string, { input: number; output: number }> = {
      'claude-3-5-sonnet-20241022': { input: 0.003, output: 0.015 },
      'claude-3-5-haiku-20241022': { input: 0.0008, output: 0.004 },
      'gpt-4o': { input: 0.005, output: 0.015 },
      'gpt-4o-mini': { input: 0.00015, output: 0.0006 },
      'local': { input: 0, output: 0 },
      'mock': { input: 0, output: 0 },
    };

    const rates = pricing[model] || pricing['claude-3-5-sonnet-20241022'];
    return (inputTokens / 1000) * rates.input + (outputTokens / 1000) * rates.output;
  }
}

// Factory for easy access
export async function createGroupAIService(
  supabase: SupabaseClient,
  roomId: string,
  userId: string,
  sessionId?: string,
  config?: Partial<AIFacilitatorConfig>
): Promise<GroupAIService> {
  const service = new GroupAIService(supabase, { roomId, userId, sessionId, config });
  await service.initialize();
  return service;
}