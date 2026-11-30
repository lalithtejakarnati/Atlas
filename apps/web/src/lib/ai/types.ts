/**
 * Phase 9: AI Learning Assistance & Personalization
 * Core types for the AI provider abstraction and services
 */

export type AIProviderType = 'mock' | 'openai' | 'anthropic' | 'local';

export interface ModelInfo {
  id: string;
  name: string;
  provider: AIProviderType;
  maxTokens: number;
  supportsStreaming: boolean;
  supportsTools: boolean;
  pricing?: {
    inputPer1k: number;
    outputPer1k: number;
  };
}

export interface CompletionOptions {
  temperature?: number;
  maxTokens?: number;
  topP?: number;
  stop?: string[];
  stream?: boolean;
  systemPrompt?: string;
}

export interface CompletionRequest {
  prompt: string;
  options?: CompletionOptions;
  messages?: Array<{
    role: 'system' | 'user' | 'assistant';
    content: string;
  }>;
}

export interface CompletionResponse {
  content: string;
  usage: TokenUsage;
  model: string;
  finishReason: 'stop' | 'length' | 'error' | 'content_filter';
  provider: AIProviderType;
}

export interface StreamChunk {
  content: string;
  isComplete: boolean;
  usage?: TokenUsage;
}

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
}

export interface ProviderError extends Error {
  code: string;
  statusCode?: number;
  retryable: boolean;
  provider: AIProviderType;
}

export interface ProviderConfig {
  type: AIProviderType;
  apiKey?: string;
  baseUrl?: string;
  model: string;
  maxTokens: number;
  temperature: number;
  timeoutMs: number;
  maxRetries: number;
}

export interface AIProvider {
  type: AIProviderType;
  config: ProviderConfig;
  modelInfo: ModelInfo;
  complete(request: CompletionRequest): Promise<CompletionResponse>;
  streamComplete(request: CompletionRequest): AsyncIterable<StreamChunk>;
  countTokens(text: string): Promise<number>;
  countMessageTokens(messages: Array<{ role: string; content: string }>): Promise<number>;
  healthCheck(): Promise<boolean>;
  getModelInfo(): ModelInfo;
}

export interface AIMessage {
  id: string;
  conversationId: string;
  role: 'system' | 'user' | 'assistant';
  content: string;
  tokensUsed?: number;
  model?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface AIConversation {
  id: string;
  userId: string;
  contextType: 'lesson' | 'exercise' | 'project' | 'portfolio' | 'general';
  contextId: string | null;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface AIInteraction {
  id: string;
  userId: string;
  type: 'hint' | 'explanation' | 'debug' | 'recommendation' | 'conversation';
  contextType: 'lesson' | 'exercise' | 'project' | 'portfolio' | 'general';
  contextId: string;
  request: Record<string, unknown>;
  response: Record<string, unknown>;
  tokensInput: number;
  tokensOutput: number;
  latencyMs: number;
  status: 'success' | 'error' | 'rate_limited' | 'blocked';
  createdAt: string;
}

export interface AIRecommendation {
  id: string;
  userId: string;
  type: 'next_lesson' | 'practice' | 'weak_area' | 'project_milestone';
  title: string;
  description: string;
  reason: string;
  priority: number;
  actionUrl: string;
  payload: Record<string, unknown>;
  status: 'pending' | 'accepted' | 'dismissed';
  createdAt: string;
  expiresAt: string | null;
}

export interface AIUsageTracking {
  id: string;
  userId: string;
  date: string;
  provider: AIProviderType;
  model: string;
  tokensInput: number;
  tokensOutput: number;
  estimatedCostUsd: number;
  endpoint: string;
}

export interface AIPromptVersion {
  id: string;
  name: string;
  version: number;
  systemPrompt: string;
  template: string;
  variables: string[];
  isActive: boolean;
  createdAt: string;
}

export interface AISafetyEvent {
  id: string;
  userId: string;
  eventType: 'injection' | 'pii' | 'off_topic' | 'hallucination' | 'assessment_integrity' | 'rate_limit' | 'cost_limit';
  details: Record<string, unknown>;
  severity: 'low' | 'medium' | 'high' | 'critical';
  resolved: boolean;
  createdAt: string;
}

export interface RateLimitConfig {
  requestsPerMinute: number;
  tokensPerMinute: number;
  requestsPerHour: number;
  tokensPerHour: number;
  requestsPerDay: number;
  tokensPerDay: number;
}

export interface RateLimitStatus {
  allowed: boolean;
  remainingRequests: number;
  remainingTokens: number;
  resetAt: number;
  retryAfter?: number;
}

export interface CostLimitConfig {
  dailyUsd: number;
  monthlyUsd: number;
}

export interface CostStatus {
  dailyUsed: number;
  monthlyUsed: number;
  dailyLimit: number;
  monthlyLimit: number;
  allowed: boolean;
}

export interface SafetyCheckResult {
  allowed: boolean;
  reason?: string;
  sanitizedContent?: string;
  eventType?: AISafetyEvent['eventType'];
  severity?: AISafetyEvent['severity'];
}

export interface ContextPackage {
  lesson?: LessonContext;
  exercise?: ExerciseContext;
  project?: ProjectContext;
  competencies?: CompetencyContext;
  progress?: ProgressContext;
  preferences?: PreferenceContext;
}

export interface LessonContext {
  id: string;
  title: string;
  description: string | null;
  contentBlocks: ContentBlockContext[];
  courseTitle: string;
  moduleTitle: string;
}

export interface ContentBlockContext {
  id: string;
  type: string;
  title: string | null;
  content: string;
  metadata: Record<string, unknown>;
  position: number;
}

export interface ExerciseContext {
  id: string;
  type: string;
  difficulty: string;
  title: string;
  description: string;
  starterCode: string;
  language: string;
  validation: ExerciseValidationContext;
}

export interface ExerciseValidationContext {
  type: string;
  expectedOutput?: string;
  testCases?: Array<{
    name: string;
    input: unknown;
    expected: unknown;
    hidden: boolean;
  }>;
}

export interface ProjectContext {
  id: string;
  title: string;
  description: string;
  slug: string;
  difficulty: string;
  estimatedHours: number | null;
  learningObjectives: string[];
  requirements: string[];
  technologies: string[];
  milestones: ProjectMilestoneContext[];
  files: ProjectFileContext[];
}

export interface ProjectMilestoneContext {
  id: string;
  title: string;
  description: string;
  requirements: string[];
  position: number;
  required: boolean;
  completed: boolean;
}

export interface ProjectFileContext {
  path: string;
  content: string;
  language: string;
}

export interface CompetencyContext {
  competencies: Array<{
    id: string;
    code: string;
    name: string;
    description: string | null;
    level: string;
    status: string;
    score: number;
    evidenceCount: number;
  }>;
}

export interface ProgressContext {
  lessonProgress: Array<{
    lessonId: string;
    completed: boolean;
    timeSpent: number;
  }>;
  courseProgress: Array<{
    courseId: string;
    progress: number;
    completed: boolean;
  }>;
}

export interface PreferenceContext {
  preferredFormat: string;
  sessionLength: number;
  learningPace: string;
  difficulty: string;
  aiAssistanceLevel: string;
  aiOptIn: boolean;
}

// ============================================================================
// PHASE 12: TEACHER CORE & PERSISTENCE TYPES
// ============================================================================

// Teacher Identity
export interface TeacherIdentity {
  id: string;
  userId: string;
  name: string;
  teachingPhilosophy: string;
  communicationStyle: string;
  explanationPreferences: TeacherExplanationPreferences;
  teachingBehavior: TeacherTeachingBehavior;
  supportedModalities: string[];
  subjectDomains: string[];
  personalization: TeacherPersonalization;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface TeacherExplanationPreferences {
  useAnalogies: boolean;
  codeFirst: boolean;
  visualAids: boolean;
  stepByStep: boolean;
  checkUnderstanding: boolean;
}

export interface TeacherTeachingBehavior {
  proactiveHints: boolean;
  celebrateProgress: boolean;
  normalizeMistakes: boolean;
  encourageExploration: boolean;
  adaptDifficulty: boolean;
}

export interface TeacherPersonalization {
  preferredPace: 'slow' | 'normal' | 'fast';
  preferredDepth: 'overview' | 'balanced' | 'deep';
  voiceEnabled: boolean;
  cameraEnabled: boolean;
  hintFrequency: 'minimal' | 'balanced' | 'frequent';
  explanationLength: 'short' | 'medium' | 'long';
  language: string;
}

// Learner Memory
export type MemoryType = 'observed_fact' | 'student_preference' | 'assessment_evidence' | 'inferred_pattern' | 'conversational_context';
export type MemoryConfidence = 'low' | 'medium' | 'high' | 'verified';

export interface LearnerMemory {
  id: string;
  userId: string;
  memoryType: MemoryType;
  confidence: MemoryConfidence;
  category: string;
  key: string;
  value: Record<string, unknown>;
  source: string;
  sourceId?: string;
  verifiedByStudent: boolean;
  contradictedBy?: string;
  expiresAt?: string;
  supersededBy?: string;
  createdAt: string;
  updatedAt: string;
}

// Enhanced Conversation
export interface TeachingContext {
  currentLessonId?: string;
  currentObjective?: string;
  activeDoubt?: string;
  teachingMode: 'teaching' | 'doubt' | 'practice' | 'review';
  sessionId?: string;
}

// Teaching Sessions
export type TeachingSessionType = 'lesson_teaching' | 'doubt_resolution' | 'practice_guidance' | 'concept_explanation' | 'review_session' | 'project_guidance' | 'exercise_help';
export type TeachingSessionStatus = 'active' | 'paused' | 'completed' | 'abandoned';

export interface TeachingSession {
  id: string;
  userId: string;
  conversationId: string;
  sessionType: TeachingSessionType;
  status: TeachingSessionStatus;
  lessonId?: string;
  exerciseId?: string;
  projectId?: string;
  learningObjective?: string;
  currentConcept?: string;
  conceptsCovered: string[];
  startedAt: string;
  lastActivityAt: string;
  completedAt?: string;
  difficultyAdjustment: number;
  paceAdjustment: 'slower' | 'normal' | 'faster';
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

// Teaching Activities
export type TeachingActivityType =
  | 'introduce_concept'
  | 'explain_fundamentals'
  | 'break_down_topic'
  | 'give_example'
  | 'use_analogy'
  | 'demonstrate_code'
  | 'ask_question'
  | 'check_understanding'
  | 'give_hint'
  | 'explain_mistake'
  | 'guide_debugging'
  | 'provide_exercise'
  | 'guide_project'
  | 'revisit_prerequisite'
  | 'summarize'
  | 'transition'
  | 'handle_doubt'
  | 'adapt_approach';

export interface TeachingActivity {
  id: string;
  sessionId: string;
  userId: string;
  activityType: TeachingActivityType;
  concept?: string;
  explanation?: string;
  visualArtifactId?: string;
  exerciseId?: string;
  codeDemonstrated?: string;
  questionAsked?: string;
  studentResponse?: string;
  understood?: boolean;
  studentFeedback?: 'helpful' | 'confusing' | 'too_fast' | 'too_slow' | 'just_right';
  adaptationTriggered: boolean;
  adaptationType?: 'slowed_down' | 'added_example' | 'changed_analogy' | 'simplified' | 'deepened';
  startedAt: string;
  completedAt?: string;
  durationMs?: number;
  metadata: Record<string, unknown>;
  createdAt: string;
}

// Visual Learning Artifacts
export type VisualArtifactType =
  | 'flowchart'
  | 'architecture_diagram'
  | 'data_structure'
  | 'algorithm_visualization'
  | 'process_diagram'
  | 'network_diagram'
  | 'database_relationship'
  | 'execution_flow'
  | 'state_transition'
  | 'interactive_simulation'
  | 'code_execution_animation'
  | 'animated_demo';

export type VisualRenderFormat = 'mermaid' | 'svg' | 'react_flow' | 'katex' | 'monaco' | 'pyodide' | 'pglite' | 'custom_js';

export interface VisualLearningArtifact {
  id: string;
  userId: string;
  sessionId?: string;
  activityId?: string;
  artifactType: VisualArtifactType;
  renderFormat: VisualRenderFormat;
  title: string;
  description?: string;
  sourceCode: string;
  validated: boolean;
  validationErrors?: Record<string, unknown>;
  config: Record<string, unknown>;
  viewCount: number;
  lastViewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

// Teaching Strategies
export interface TeachingStrategy {
  id: string;
  name: string;
  description: string;
  category: string;
  requiredModalities: string[];
  applicableModes: string[];
  defaultParameters: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

// Teaching Adaptations
export type ExplanationDepth = 'overview' | 'balanced' | 'deep';
export type VocabularyLevel = 'beginner' | 'intermediate' | 'advanced';
export type PreferredPace = 'slower' | 'normal' | 'faster';
export type StepGranularity = 'fine' | 'medium' | 'coarse';
export type ExampleTypePreference = 'code' | 'analogy' | 'visual' | 'mixed' | 'real_world';
export type PracticeDifficulty = 'easier' | 'adaptive' | 'harder';
export type PracticeTypePreference = 'guided' | 'independent' | 'debugging' | 'completion' | 'mixed';
export type HintFrequency = 'minimal' | 'balanced' | 'frequent';
export type VisualPreference = 'disabled' | 'enabled' | 'interactive_only';
export type DiagramComplexity = 'simple' | 'medium' | 'complex';
export type GuidanceStyle = 'directive' | 'socratic' | 'coaching' | 'discovery';
export type CheckUnderstandingFrequency = 'rare' | 'regular' | 'frequent';

export interface TeachingAdaptation {
  id: string;
  userId: string;
  conceptKey: string;
  subjectDomain: string;
  explanationDepth: ExplanationDepth;
  vocabularyLevel: VocabularyLevel;
  preferredPace: PreferredPace;
  stepGranularity: StepGranularity;
  exampleTypePreference: ExampleTypePreference;
  exampleCount: number;
  practiceDifficulty: PracticeDifficulty;
  practiceTypePreference: PracticeTypePreference;
  hintFrequency: HintFrequency;
  visualPreference: VisualPreference;
  diagramComplexity: DiagramComplexity;
  guidanceStyle: GuidanceStyle;
  checkUnderstandingFrequency: CheckUnderstandingFrequency;
  confidenceScore: number;
  evidenceCount: number;
  lastUpdated: string;
  createdAt: string;
}

// Practice Templates
export type PracticeType = 'guided_exercise' | 'debugging' | 'code_completion' | 'concept_check' | 'sql_query' | 'mini_project';
export type PracticeDifficultyLevel = 'beginner' | 'intermediate' | 'advanced';
export type PracticeStatus = 'pending' | 'in_progress' | 'submitted' | 'completed' | 'abandoned';

export interface PracticeTemplate {
  id: string;
  name: string;
  practiceType: PracticeType;
  subjectDomain: string;
  concepts: string[];
  difficulty: PracticeDifficultyLevel;
  estimatedMinutes: number;
  templateData: Record<string, unknown>;
  validationSpec: Record<string, unknown>;
  minCompetencyScore: number;
  maxCompetencyScore: number;
  prerequisiteConcepts: string[];
  isBuiltIn: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PracticeInstance {
  id: string;
  userId: string;
  templateId: string;
  teachingSessionId?: string;
  prompt: string;
  starterCode?: string;
  expectedSolution?: string;
  validationConfig: Record<string, unknown>;
  status: PracticeStatus;
  studentResponse?: string;
  validationResult?: Record<string, unknown>;
  score?: number;
  feedback?: string;
  difficultyAdjustment: number;
  adaptedFor: string[];
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

// Teaching Doubts
export type DoubtType = 'clarification' | 'confusion' | 'error' | 'curiosity' | 'extension';
export type DoubtStatus = 'open' | 'in_progress' | 'resolved' | 'deferred' | 'escalated';
export type StudentSatisfaction = 'satisfied' | 'partial' | 'unsatisfied';

export interface TeachingDoubt {
  id: string;
  userId: string;
  teachingSessionId?: string;
  doubtText: string;
  doubtType: DoubtType;
  contextConcept?: string;
  contextLessonId?: string;
  contextExerciseId?: string;
  status: DoubtStatus;
  resolutionExplanation?: string;
  resolutionActivities: string[];
  resolutionArtifacts: string[];
  studentSatisfaction?: StudentSatisfaction;
  raisedAt: string;
  resolvedAt?: string;
  timeToResolve?: string;
  createdAt: string;
  updatedAt: string;
}

// Visual Artifact Templates
export interface VisualArtifactTemplate {
  id: string;
  name: string;
  artifactType: VisualArtifactType;
  renderFormat: VisualRenderFormat;
  subjectDomains: string[];
  concepts: string[];
  sourceTemplate: string;
  defaultConfig: Record<string, unknown>;
  validationRules: Record<string, unknown>;
  isBuiltIn: boolean;
  createdAt: string;
  updatedAt: string;
}

// Session Snapshots
export type SnapshotType = 'auto' | 'manual' | 'pre_doubt' | 'post_doubt';

export interface TeachingSessionSnapshot {
  id: string;
  sessionId: string;
  userId: string;
  sessionState: Record<string, unknown>;
  activitiesState: Record<string, unknown>;
  artifactsState: Record<string, unknown>;
  practiceState: Record<string, unknown>;
  adaptationState: Record<string, unknown>;
  memoryState: Record<string, unknown>;
  snapshotType: SnapshotType;
  createdAt: string;
}

// AI Provider Capabilities
export interface AIProviderCapability {
  id: string;
  providerType: AIProviderType;
  modelId: string;
  supportsStreaming: boolean;
  supportsTools: boolean;
  supportsVision: boolean;
  supportsAudioInput: boolean;
  supportsAudioOutput: boolean;
  maxContextTokens: number;
  maxOutputTokens: number;
  reasoningQuality: number;
  codingQuality: number;
  instructionFollowing: number;
  multilingualSupport: number;
  inputCostUsd: number;
  outputCostUsd: number;
  isAvailable: boolean;
  lastHealthCheck?: string;
  healthStatus: 'healthy' | 'degraded' | 'unhealthy' | 'unknown';
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

// AI Gateway Request Log
export interface AIGatewayRequest {
  id: string;
  userId: string;
  conversationId?: string;
  sessionId?: string;
  providerType: AIProviderType;
  modelId: string;
  requestType: 'hint' | 'explanation' | 'debug' | 'recommendation' | 'conversation' | 'voice_stt' | 'voice_tts' | 'visual_generation';
  inputTokens: number;
  estimatedOutputTokens: number;
  actualOutputTokens?: number;
  latencyMs?: number;
  status: 'success' | 'error' | 'timeout' | 'rate_limited' | 'cost_limit' | 'safety_blocked';
  errorCode?: string;
  errorMessage?: string;
  safetyChecksPassed: boolean;
  safetyEvents: Record<string, unknown>[];
  estimatedCostUsd: number;
  actualCostUsd?: number;
  createdAt: string;
}

// ============================================================================
// PHASE 14: VOICE & EXPRESSION ANALYSIS TYPES
// ============================================================================

// Voice Session
export type VoiceSessionStatus = 'connecting' | 'active' | 'paused' | 'ended' | 'error';
export type VoiceProvider = 'web_speech' | 'whisper_cpp' | 'openai_whisper' | 'deepgram';
export type TTSProvider = 'web_speech' | 'piper' | 'kokoro' | 'elevenlabs' | 'playht';

export interface VoiceSession {
  id: string;
  userId: string;
  teachingSessionId?: string;
  status: VoiceSessionStatus;
  sttProvider: VoiceProvider;
  ttsProvider: TTSProvider;
  language: string;
  voiceId?: string;
  audioContext?: AudioContext;
  mediaStream?: MediaStream;
  startedAt: string;
  lastActivityAt: string;
  endedAt?: string;
  totalDurationMs: number;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface VoiceMessage {
  id: string;
  sessionId: string;
  userId: string;
  role: 'user' | 'assistant';
  content: string;
  audioBlob?: Blob;
  audioDurationMs?: number;
  sttProvider?: VoiceProvider;
  ttsProvider?: TTSProvider;
  confidence?: number;
  isInterruption?: boolean;
  interruptedMessageId?: string;
  createdAt: string;
}

// STT/TTS Options
export interface STTOptions {
  provider: VoiceProvider;
  language: string;
  continuous?: boolean;
  interimResults?: boolean;
  maxAlternatives?: number;
  model?: string;
  apiKey?: string;
  baseUrl?: string;
}

export interface TTSOptions {
  provider: TTSProvider;
  language: string;
  voiceId?: string;
  rate?: number;
  pitch?: number;
  volume?: number;
  model?: string;
  apiKey?: string;
  baseUrl?: string;
}

// Voice Conversation State
export type VoiceTurnState = 'listening' | 'processing' | 'speaking' | 'idle';
export type VoiceInterruptionMode = 'barge_in' | 'wait_for_pause' | 'manual';

export interface VoiceConversationState {
  sessionId: string;
  turnState: VoiceTurnState;
  currentUserTranscript: string;
  currentAssistantText: string;
  interruptionMode: VoiceInterruptionMode;
  isMuted: boolean;
  volume: number;
  lastUserSpeechAt?: string;
  lastAssistantSpeechAt?: string;
  pendingInterruption?: boolean;
}

// Consent & Privacy
export type ConsentType = 'voice' | 'camera' | 'expression_analysis' | 'recording' | 'ai_training';
export type ConsentStatus = 'granted' | 'denied' | 'pending' | 'revoked';

export interface UserConsent {
  id: string;
  userId: string;
  consentType: ConsentType;
  status: ConsentStatus;
  grantedAt?: string;
  revokedAt?: string;
  sessionId?: string;
  purpose: string;
  dataRetentionDays: number;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

// Facial Expression Analysis (Opt-in, Local Only)
export interface FaceConsentLog {
  id: string;
  userId: string;
  sessionId?: string;
  consentGiven: boolean;
  consentDetails: Record<string, unknown>;
  ipHash?: string;
  userAgent?: string;
  createdAt: string;
}

export interface AffectSignal {
  timestamp: number;
  sessionId: string;
  userId: string;
  // Face landmarks (468 points from MediaPipe)
  landmarks?: number[][];
  // Derived signals (ephemeral, not stored)
  attention?: number;        // 0-1: looking at screen
  engagement?: number;       // 0-1: active participation
  confusion?: number;        // 0-1: furrowed brow, etc.
  frustration?: number;      // 0-1
  satisfaction?: number;     // 0-1
  // Metadata
  quality?: number;          // 0-1: detection confidence
  source: 'mediapipe' | 'face_api' | 'custom' | 'mock';
}

// Expression Analysis Config
export interface ExpressionAnalysisConfig {
  enabled: boolean;
  model: 'mediapipe_face_mesh' | 'face_api' | 'custom_onnx';
  sampleRateHz: number;
  landmarksToTrack: number[];  // Specific landmark indices
  derivedSignals: ('attention' | 'engagement' | 'confusion' | 'frustration' | 'satisfaction')[];
  privacyMode: 'strict' | 'standard';  // strict = no raw landmarks ever leave component
  consentRequired: boolean;
  dataRetentionMs: number;  // Very short for ephemeral signals
}

// Voice UI State
export interface VoiceUIState {
  isRecording: boolean;
  isPlaying: boolean;
  transcript: string;
  interimTranscript: string;
  error?: string;
  micLevel: number;  // 0-1 for waveform visualization
  permissionState: 'granted' | 'denied' | 'prompt';
}

// Web Speech API Types (for TypeScript)
// These extend the built-in DOM types
// Ensure lib.dom.d.ts is included in tsconfig.json for full support