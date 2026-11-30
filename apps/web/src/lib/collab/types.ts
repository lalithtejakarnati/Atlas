/**
 * Phase 16: Collaborative Coding Types
 * Types for Yjs + Monaco, WebRTC, Excalidraw, and Group AI Facilitator
 */

// ============================================================================
// YJS DOCUMENT TYPES
// ============================================================================

export type CollabDocumentType = 'code' | 'markdown' | 'whiteboard' | 'diagram';

export interface CollabDocument {
  id: string;
  room_id: string;
  session_id?: string;
  type: CollabDocumentType;
  title: string;
  content: string; // Yjs encoded state or initial content
  language?: string; // For code documents
  created_by: string;
  created_at: string;
  updated_at: string;
  yjs_state?: Uint8Array; // Serialized Yjs document state
  version: number;
}

export interface CreateCollabDocumentInput {
  room_id: string;
  session_id?: string;
  type: CollabDocumentType;
  title: string;
  content?: string;
  language?: string;
}

export interface UpdateCollabDocumentInput {
  title?: string;
  content?: string;
  yjs_state?: Uint8Array;
  version?: number;
}

// ============================================================================
// WEBRTC SIGNALING TYPES
// ============================================================================

export type WebRTCSignalType = 'offer' | 'answer' | 'ice-candidate' | 'join' | 'leave' | 'renegotiate';

export interface WebRTCSignal {
  id: string;
  room_id: string;
  session_id?: string;
  sender_id: string;
  target_id?: string; // undefined = broadcast to all
  type: WebRTCSignalType;
  payload: Record<string, unknown>;
  created_at: string;
}

export interface WebRTCOfferPayload {
  sdp: string;
  type: 'offer';
}

export interface WebRTCAnswerPayload {
  sdp: string;
  type: 'answer';
}

export interface WebRTCIceCandidatePayload {
  candidate: string;
  sdpMid: string;
  sdpMLineIndex: number;
}

export interface WebRTCJoinPayload {
  userId: string;
  userName: string;
  userAvatar?: string;
}

export interface WebRTCLeavePayload {
  userId: string;
}

export interface CreateWebRTCSignalInput {
  room_id: string;
  session_id?: string;
  target_id?: string;
  type: WebRTCSignalType;
  payload: Record<string, unknown>;
}

// ============================================================================
// COLLABORATIVE PRESENCE TYPES
// ============================================================================

export interface CollabPresence {
  id: string;
  room_id: string;
  session_id?: string;
  document_id?: string;
  user_id: string;
  user_name: string;
  user_avatar?: string;
  cursor_position?: { x: number; y: number };
  selection?: { anchor: number; head: number };
  color: string;
  last_active: string;
  status: 'active' | 'idle' | 'away';
  metadata?: Record<string, unknown>;
}

export interface PresenceUpdate {
  cursor_position?: { x: number; y: number };
  selection?: { anchor: number; head: number };
  status?: 'active' | 'idle' | 'away';
  metadata?: Record<string, unknown>;
}

// ============================================================================
// EXCALIDRAW WHITEBOARD TYPES
// ============================================================================

export interface ExcalidrawElement {
  id: string;
  type: 'rectangle' | 'ellipse' | 'diamond' | 'arrow' | 'line' | 'freedraw' | 'text' | 'image' | 'selection';
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
  strokeColor: string;
  backgroundColor: string;
  fillStyle: 'solid' | 'hachure' | 'cross-hatch';
  strokeWidth: number;
  strokeStyle: 'solid' | 'dashed' | 'dotted';
  roughness: number;
  opacity: number;
  groupIds: string[];
  frameId?: string;
  roundness?: { type: number };
  seed?: number;
  version?: number;
  versionNonce?: number;
  isDeleted?: boolean;
  boundElements?: { id: string; type: string }[];
  updated?: number;
  link?: string | null;
  locked?: boolean;
  points?: number[][];
  pressureSimulation?: number;
  simulatePressure?: boolean;
  text?: string;
  fontSize?: number;
  fontFamily?: number;
  textAlign?: 'left' | 'center' | 'right';
  verticalAlign?: 'top' | 'middle' | 'bottom';
  baseline?: number;
  containerId?: string;
  originalText?: string;
  autoResize?: boolean;
  lineType?: 'straight' | 'curved' | 'step' | 'curvedStep';
  startArrowhead?: 'arrow' | 'dot' | 'none';
  endArrowhead?: 'arrow' | 'dot' | 'none';
  startBinding?: { elementId: string; focus: number; gap: number };
  endBinding?: { elementId: string; focus: number; gap: number };
  lastCommittedPoint?: { x: number; y: number; penColor: string } | null;
  startPoint?: { x: number; y: number } | null;
  fileId?: string;
  scale?: number[];
  crop?: { x: number; y: number; width: number; height: number };
}

export interface ExcalidrawState {
  elements: ExcalidrawElement[];
  appState: {
    viewBackgroundColor: string;
    currentItemStrokeColor: string;
    currentItemBackgroundColor: string;
    currentItemFillStyle: string;
    currentItemStrokeWidth: number;
    currentItemStrokeStyle: string;
    currentItemRoughness: number;
    currentItemOpacity: number;
    currentItemFontFamily: number;
    currentItemFontSize: number;
    currentItemTextAlign: string;
    currentItemStartArrowhead: string;
    currentItemEndArrowhead: string;
    currentItemLineType: string;
    gridSize: number;
    gridColor: string;
    zoom: { value: number };
    scrollX: number;
    scrollY: number;
    theme: 'light' | 'dark';
  };
  files: Record<string, { dataURL: string; mimeType: string; id: string; name: string; size: number }>;
}

export interface WhiteboardSnapshot {
  id: string;
  room_id: string;
  session_id?: string;
  document_id: string;
  state: ExcalidrawState;
  created_by: string;
  created_at: string;
  version: number;
}

// ============================================================================
// GROUP AI FACILITATOR TYPES
// ============================================================================

export type AIFacilitatorRole = 'moderator' | 'summarizer' | 'questioner' | 'devils_advocate' | 'synthesizer' | 'timekeeper' | 'note_taker';

export type AIFacilitatorTrigger = 'scheduled' | 'message_threshold' | 'topic_change' | 'silence_detected' | 'conflict_detected' | 'manual';

export type AIFacilitatorCapability =
  | 'answer_question'
  | 'explain_concept'
  | 'guide_problem_solving'
  | 'decompose_problem'
  | 'suggest_exercises'
  | 'review_code'
  | 'explain_error'
  | 'facilitate_discussion'
  | 'identify_misconceptions'
  | 'summarize_progress'
  | 'suggest_next_activity';

export interface AIFacilitatorConfig {
  id?: string;
  roomId: string;
  enabled: boolean;
  roles: AIFacilitatorRole[];
  triggers: AIFacilitatorTrigger[];
  interval_minutes?: number;
  message_threshold?: number;
  silence_threshold_minutes?: number;
  model?: string;
  temperature?: number;
  system_prompt?: string;
  max_context_messages?: number;
  cost_limit_usd_per_session?: number;
  created_by?: string;
  created_at?: string;
  updated_at?: string;
  updated_by?: string;
}

export interface AIFacilitatorContext {
  roomId: string;
  sessionId?: string;
  documentId?: string;
  topic?: string;
  roomObjective?: string;
  currentActivity?: string;
  participants: Array<{ id: string; name: string; role: string }> | string[];
  messageHistory?: Array<{
    role: 'user' | 'assistant';
    content: string;
    userId: string;
    timestamp: Date;
  }>;
  recentMessages?: Array<{
    user_id: string;
    user_name: string;
    content: string;
    created_at: string;
  }>;
  roomSettings: any;
  sessionSettings?: any;
  documentContent?: string;
  sharedCodeContext?: string;
  taskDescription?: string;
  publicResources?: string[];
  progressSummaries?: Record<string, string>;
  facilitatorConfig?: {
    roles: AIFacilitatorRole[];
    temperature: number;
    systemPrompt: string;
  };
}

export interface AIFacilitatorResponse {
  type?: 'message' | 'summary' | 'question' | 'suggestion' | 'exercise' | 'code_review' | 'error_explanation';
  role?: AIFacilitatorRole;
  content: string;
  capability?: AIFacilitatorCapability;
  action?: 'send_message' | 'create_summary' | 'ask_question' | 'create_poll' | 'suggest_break' | 'flag_issue';
  metadata?: Record<string, unknown>;
}

export interface AIFacilitatorAction {
  id: string;
  room_id: string;
  session_id?: string;
  trigger: AIFacilitatorTrigger;
  role: AIFacilitatorRole;
  capability?: AIFacilitatorCapability;
  context: AIFacilitatorContext;
  response: AIFacilitatorResponse;
  created_at: string;
  executed: boolean;
  result?: Record<string, unknown>;
  tokens_input?: number;
  tokens_output?: number;
  latency_ms?: number;
  status?: 'success' | 'error' | 'rate_limited' | 'blocked';
  error_message?: string;
  provider?: string;
  model?: string;
}

// ============================================================================
// COLLABORATIVE SESSION TYPES
// ============================================================================

export interface CollabSession {
  id: string;
  room_id: string;
  title: string;
  description?: string;
  session_type: 'coding' | 'whiteboard' | 'hybrid';
  status: 'scheduled' | 'active' | 'paused' | 'ended';
  host_id: string;
  started_at?: string;
  ended_at?: string;
  max_participants: number;
  settings: {
    allow_voice: boolean;
    allow_video: boolean;
    allow_screen_share: boolean;
    recording_enabled: boolean;
    ai_facilitator: AIFacilitatorConfig;
  };
  created_at: string;
  updated_at: string;
}

export interface CreateCollabSessionInput {
  room_id: string;
  title: string;
  description?: string;
  session_type: 'coding' | 'whiteboard' | 'hybrid';
  scheduled_at?: string;
  max_participants?: number;
  settings?: Partial<CollabSession['settings']>;
}

// ============================================================================
// REALTIME CHANNEL TYPES
// ============================================================================

export interface CollabChannelConfig {
  room_id: string;
  session_id?: string;
  document_id?: string;
  user_id: string;
  user_name: string;
  user_avatar?: string;
  user_color: string;
}

export type CollabEventType =
  | 'document_change'
  | 'presence_update'
  | 'cursor_update'
  | 'selection_update'
  | 'webrtc_signal'
  | 'whiteboard_change'
  | 'ai_facilitator_action'
  | 'user_join'
  | 'user_leave'
  | 'sync_request'
  | 'sync_response';

export interface CollabEvent<T = unknown> {
  type: CollabEventType;
  payload: T;
  sender_id: string;
  timestamp: string;
  document_id?: string;
  session_id?: string;
}