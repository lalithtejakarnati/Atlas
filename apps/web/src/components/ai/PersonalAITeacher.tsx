/**
 * Phase 13: Personal AI Teacher Component
 * Adaptive multimodal teaching with PracticeGenerator, VisualArtifactRenderer, session snapshots
 */

'use client';

import { createBrowserClient } from '@supabase/ssr';
import { Brain, BookOpen, CheckCircle, ChevronDown, Code, Image, Layers, Lightbulb, Loader2, MessageSquare, Pause, Play, RotateCcw, Save, Settings, Sparkles, Square, Target, Trash2, X, Zap, Bot, Camera, HelpCircle } from 'lucide-react';
import { useState, useRef, useEffect, useCallback } from 'react';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  type?: string;
  visualArtifact?: VisualArtifactData;
  practiceExercise?: PracticeExerciseData;
  adaptedParams?: AdaptedParametersData;
}

interface VisualArtifactData {
  id: string;
  artifactType: string;
  renderFormat: string;
  content: string;
  metadata?: Record<string, unknown>;
}

interface PracticeExerciseData {
  id: string;
  practiceType: string;
  title: string;
  description: string;
  instructions: string;
  starterCode?: string;
  solution?: string;
  validationCriteria?: string[];
  difficulty: string;
  estimatedTimeMinutes: number;
  metadata?: Record<string, unknown>;
}

interface AdaptedParametersData {
  explanationDepth: string;
  vocabularyLevel: string;
  preferredPace: string;
  stepGranularity: string;
  exampleTypePreference: string;
  exampleCount: number;
  visualPreference: string;
  guidanceStyle: string;
  checkUnderstandingFrequency: string;
}

interface TeacherIdentity {
  id: string;
  name: string;
  teachingPhilosophy: string;
  communicationStyle: string;
}

interface TeachingSession {
  id: string;
  sessionType: 'lesson_teaching' | 'doubt_resolution' | 'practice_guidance' | 'concept_explanation' | 'review_session' | 'project_guidance';
  status: 'active' | 'paused' | 'completed' | 'abandoned';
  currentConcept: string | null;
  learningObjective: string | null;
}

interface SessionSnapshot {
  id: string;
  label?: string;
  createdAt: string;
  sessionData: Record<string, unknown>;
}

interface PersonalAITeacherProps {
  lessonId: string;
  lessonTitle: string;
  lessonSlug: string;
  journey: string;
  courseSlug: string;
  userId: string;
  user?: any;
  initialMode?: 'teaching' | 'doubt' | 'practice';
  initialConcept?: string;
  initialLearningObjective?: string;
}

type TeachingMode = 'teaching' | 'doubt' | 'practice';

const MODE_LABELS: Record<TeachingMode, { label: string; icon: any; description: string; color: string }> = {
  teaching: { label: 'Teaching', icon: BookOpen, description: 'Learn new concepts step by step with adaptive explanations', color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' },
  doubt: { label: 'Doubt Resolution', icon: HelpCircle, description: 'Get targeted help resolving specific confusions', color: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' },
  practice: { label: 'Practice Guidance', icon: Target, description: 'Guided exercises with real-time validation and feedback', color: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' },
};

const STREAM_ENDPOINT = '/api/ai/stream';

// Helper components for dynamic icon rendering
function CurrentModeIcon({ currentMode, className }: { currentMode: TeachingMode; className?: string }) {
  const Icon = MODE_LABELS[currentMode].icon;
  return <Icon className={className} />;
}

function ModeIcon({ icon: Icon, className }: { icon: React.ComponentType<any>; className?: string }) {
  return <Icon className={className} />;
}

// Visual Artifact Renderer (simplified for Phase 13)
const VisualArtifactRenderer = ({ artifact }: { artifact: VisualArtifactData }) => {
  const { renderFormat, content, artifactType } = artifact;

  switch (renderFormat) {
    case 'mermaid':
      return (
        <div className="bg-white dark:bg-gray-900 p-4 rounded-lg border">
          <pre className="whitespace-pre-wrap text-sm overflow-x-auto">{content}</pre>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">Mermaid diagram (render with mermaid.js)</p>
        </div>
      );
    case 'svg':
      return (
        <div className="bg-white dark:bg-gray-900 p-4 rounded-lg border" dangerouslySetInnerHTML={{ __html: content }} />
      );
    case 'react_flow':
      return (
        <div className="bg-white dark:bg-gray-900 p-4 rounded-lg border">
          <pre className="whitespace-pre-wrap text-sm overflow-x-auto">{content}</pre>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">React Flow diagram (JSON)</p>
        </div>
      );
    case 'katex':
      return (
        <div className="bg-white dark:bg-gray-900 p-4 rounded-lg border">
          <div className="font-serif text-lg" dangerouslySetInnerHTML={{ __html: content }} />
        </div>
      );
    case 'monaco':
      return (
        <div className="bg-gray-900 text-gray-100 p-4 rounded-lg font-mono text-sm overflow-x-auto">
          <pre>{content}</pre>
        </div>
      );
    default:
      return (
        <div className="bg-gray-100 dark:bg-gray-800 p-4 rounded-lg border">
          <pre className="whitespace-pre-wrap text-sm overflow-x-auto">{content}</pre>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">Format: {renderFormat} | Type: {artifactType}</p>
        </div>
      );
  }
};

// Practice Panel Component - moved outside to avoid hooks rules violation
interface PracticePanelProps {
  exercise: PracticeExerciseData;
  onClose: () => void;
  onValidate: (exerciseId: string, answer: string) => void;
  isValidating: boolean;
}

function PracticePanel({ exercise, onClose, onValidate, isValidating }: PracticePanelProps) {
  const [studentAnswer, setStudentAnswer] = useState('');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white dark:bg-gray-900 rounded-xl shadow-xl max-w-2xl w-full max-h-[80vh] overflow-y-auto">
        <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
          <h3 className="font-semibold text-lg">{exercise.title}</h3>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-4 space-y-4">
          <div>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">{exercise.description}</p>
            <div className="bg-gray-50 dark:bg-gray-800 p-3 rounded-lg text-sm">
              <p className="font-medium mb-1">Instructions:</p>
              <p className="whitespace-pre-wrap">{exercise.instructions}</p>
            </div>
          </div>

          {exercise.starterCode && (
            <div>
              <p className="text-sm font-medium mb-1">Starter Code:</p>
              <pre className="bg-gray-900 text-gray-100 p-3 rounded-lg text-sm overflow-x-auto"><code>{exercise.starterCode}</code></pre>
            </div>
          )}

          <div>
            <p className="text-sm font-medium mb-1">Your Solution:</p>
            <textarea
              value={studentAnswer}
              onChange={e => setStudentAnswer(e.target.value)}
              rows={10}
              className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              placeholder="Write your solution here..."
            />
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => onValidate(exercise.id, studentAnswer)}
              disabled={isValidating || !studentAnswer.trim()}
              className="flex-1 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 transition-colors"
            >
              {isValidating ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : 'Validate Solution'}
            </button>
            <button
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PersonalAITeacher({
  lessonId,
  lessonTitle,
  lessonSlug,
  journey,
  courseSlug,
  userId,
  user,
  initialMode = 'teaching',
  initialConcept,
  initialLearningObjective,
}: PersonalAITeacherProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [currentMode, setCurrentMode] = useState<TeachingMode>(initialMode);
  const [teacherIdentity, setTeacherIdentity] = useState<TeacherIdentity | null>(null);
  const [teachingSession, setTeachingSession] = useState<TeachingSession | null>(null);
  const [showModeSelector, setShowModeSelector] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showSnapshots, setShowSnapshots] = useState(false);
  const [sessionInitialized, setSessionInitialized] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [snapshots, setSnapshots] = useState<SessionSnapshot[]>([]);
  const [activeVisualArtifact, setActiveVisualArtifact] = useState<VisualArtifactData | null>(null);
  const [activePracticeExercise, setActivePracticeExercise] = useState<PracticeExerciseData | null>(null);
  const [showArtifactViewer, setShowArtifactViewer] = useState(false);
  const [showPracticePanel, setShowPracticePanel] = useState(false);
  const [validatingPractice, setValidatingPractice] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  // Scroll to bottom
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // Load snapshots when session changes
  useEffect(() => {
    if (teachingSession?.id) {
      loadSnapshots();
    }
  }, [teachingSession?.id]);

  // Initialize teacher identity and session on mount
  useEffect(() => {
    if (isOpen && !sessionInitialized) {
      initializeTeacher();
    }
  }, [isOpen, sessionInitialized]);

  const initializeTeacher = async () => {
    try {
      setError(null);

      // Fetch teacher identity
      const { data: identity } = await supabase
        .from('teacher_identities')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (identity) {
        setTeacherIdentity({
          id: identity.id,
          name: identity.name,
          teachingPhilosophy: identity.teaching_philosophy,
          communicationStyle: identity.communication_style,
        });
      }

      // Get or create active teaching session
      const { data: session } = await supabase
        .from('teaching_sessions')
        .select('*')
        .eq('user_id', userId)
        .eq('status', 'active')
        .order('last_activity_at', { ascending: false })
        .limit(1)
        .single();

      if (session) {
        setTeachingSession({
          id: session.id,
          sessionType: session.session_type,
          status: session.status,
          currentConcept: session.current_concept,
          learningObjective: session.learning_objective,
        });
      }

      setSessionInitialized(true);
    } catch (err) {
      console.error('Failed to initialize teacher:', err);
      setError('Failed to load teacher. Some features may be limited.');
    }
  };

  const loadSnapshots = async () => {
    if (!teachingSession?.id) return;
    try {
      const { data } = await supabase
        .from('teaching_session_snapshots')
        .select('id, label, created_at, snapshot_data')
        .eq('session_id', teachingSession.id)
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(10);
      setSnapshots((data ?? []).map(s => ({
        id: s.id,
        label: s.label,
        createdAt: s.created_at,
        sessionData: s.snapshot_data as Record<string, unknown>,
      })));
    } catch (err) {
      console.error('Failed to load snapshots:', err);
    }
  };

  const ensureTeachingSession = async (): Promise<string | null> => {
    if (teachingSession?.id) return teachingSession.id;

    try {
      // Get or create AI conversation
      const { data: conversation } = await supabase
        .from('ai_conversations')
        .select('id')
        .eq('user_id', userId)
        .eq('context_type', 'lesson')
        .eq('context_id', lessonId)
        .order('updated_at', { ascending: false })
        .limit(1)
        .single();

      let conversationId = conversation?.id;

      if (!conversationId) {
        const { data: newConv } = await supabase
          .from('ai_conversations')
          .insert({
            user_id: userId,
            context_type: 'lesson',
            context_id: lessonId,
            title: `${lessonTitle} - AI Teacher`,
          })
          .select()
          .single();
        conversationId = newConv?.id ?? null;
      }

      if (!conversationId) return null;

      // Create teaching session
      const sessionType = currentMode === 'teaching' ? 'lesson_teaching' :
                          currentMode === 'doubt' ? 'doubt_resolution' : 'practice_guidance';

      const { data: newSession } = await supabase
        .from('teaching_sessions')
        .insert({
          user_id: userId,
          conversation_id: conversationId,
          session_type: sessionType,
          status: 'active',
          lesson_id: lessonId,
          learning_objective: initialLearningObjective ?? `Master ${lessonTitle}`,
          current_concept: initialConcept ?? lessonTitle,
          concepts_covered: [],
        })
        .select()
        .single();

      if (newSession) {
        setTeachingSession({
          id: newSession.id,
          sessionType: newSession.session_type,
          status: newSession.status,
          currentConcept: newSession.current_concept,
          learningObjective: newSession.learning_objective,
        });
        return newSession.id;
      }
    } catch (err) {
      console.error('Failed to create teaching session:', err);
    }
    return null;
  };

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      id: `msg_${Date.now()}`,
      role: 'user',
      content: input.trim(),
      timestamp: new Date(),
      type: currentMode === 'teaching' ? 'teaching_action' :
            currentMode === 'doubt' ? 'conversation' : 'hint',
    };

    setMessages(prev => [...prev, userMessage]);
    const userInput = input;
    setInput('');
    setIsLoading(true);
    setError(null);

    try {
      const sessionId = await ensureTeachingSession();
      if (!sessionId) throw new Error('Failed to create teaching session');

      // Call streaming endpoint with Phase 13 enhancements
      const response = await fetch(STREAM_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userInput,
          interactionType: currentMode === 'teaching' ? 'teaching_action' :
                           currentMode === 'doubt' ? 'conversation' : 'hint',
          contextType: 'lesson',
          contextId: lessonId,
          sessionId,
          sessionType: currentMode === 'teaching' ? 'lesson_teaching' :
                        currentMode === 'doubt' ? 'doubt_resolution' : 'practice_guidance',
          currentConcept: teachingSession?.currentConcept,
          learningObjective: teachingSession?.learningObjective,
          stream: true,
          // Phase 13: Request adaptive parameters and visual artifacts
          requestAdaptation: true,
          requestVisualArtifact: true,
        }),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({ error: 'Request failed' }));
        throw new Error(err.error || 'Failed to get response');
      }

      // Handle streaming response
      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let fullContent = '';
      const assistantMessageId = `msg_${Date.now()}`;
      let isFirstChunk = true;
      let receivedArtifact: VisualArtifactData | null = null;
      let receivedPractice: PracticeExerciseData | null = null;
      let receivedAdaptedParams: AdaptedParametersData | null = null;

      const assistantMessage: Message = {
        id: assistantMessageId,
        role: 'assistant',
        content: '',
        timestamp: new Date(),
        type: currentMode === 'teaching' ? 'teaching_action' :
              currentMode === 'doubt' ? 'conversation' : 'hint',
      };

      setMessages(prev => [...prev, assistantMessage]);

      if (reader) {
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value, { stream: true });
            const lines = chunk.split('\n').filter(line => line.trim());

            for (const line of lines) {
              if (line.startsWith('data: ')) {
                const dataStr = line.slice(6);
                if (dataStr === '[DONE]') continue;

                try {
                  const data = JSON.parse(dataStr);
                  if (data.error) {
                    throw new Error(data.error);
                  }
                  if (data.content) {
                    fullContent += data.content;
                    setMessages(prev => prev.map(m =>
                      m.id === assistantMessageId ? { ...m, content: fullContent } : m
                    ));
                    if (isFirstChunk) {
                      isFirstChunk = false;
                    }
                  }
                  // Phase 13: Handle visual artifacts in stream
                  if (data.visualArtifact) {
                    receivedArtifact = data.visualArtifact;
                    setActiveVisualArtifact(data.visualArtifact);
                    setShowArtifactViewer(true);
                  }
                  // Phase 13: Handle practice exercises in stream
                  if (data.practiceExercise) {
                    receivedPractice = data.practiceExercise;
                    setActivePracticeExercise(data.practiceExercise);
                    setShowPracticePanel(true);
                  }
                  // Phase 13: Handle adapted parameters in stream
                  if (data.adaptedParams) {
                    receivedAdaptedParams = data.adaptedParams;
                  }
                } catch (parseErr) {
                  // Ignore parse errors for incomplete chunks
                }
              }
            }
          }
        } finally {
          reader.releaseLock();
        }
      }

      // Update the final message with Phase 13 data
      if (receivedArtifact || receivedPractice || receivedAdaptedParams) {
        setMessages(prev => prev.map(m =>
          m.id === assistantMessageId
            ? { ...m, content: fullContent, visualArtifact: receivedArtifact ?? undefined, practiceExercise: receivedPractice ?? undefined, adaptedParams: receivedAdaptedParams ?? undefined }
            : m
        ));
      }

      // Record teaching activity
      await supabase.from('teaching_activities').insert({
        session_id: sessionId,
        user_id: userId,
        activity_type: currentMode === 'teaching' ? 'explain_fundamentals' :
                        currentMode === 'doubt' ? 'handle_doubt' : 'give_hint',
        concept: teachingSession?.currentConcept,
        explanation: fullContent,
        question_asked: userInput,
        visual_artifact_id: receivedArtifact?.id,
        metadata: { interactionType: currentMode, adaptedParams: receivedAdaptedParams },
      });

    } catch (err) {
      console.error('Failed to send message:', err);
      setError(err instanceof Error ? err.message : 'An error occurred');

      const errorMessage: Message = {
        id: `msg_${Date.now()}`,
        role: 'assistant',
        content: 'Sorry, I encountered an error. Please try again.',
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const switchMode = async (mode: TeachingMode) => {
    if (mode === currentMode) return;

    setCurrentMode(mode);
    setShowModeSelector(false);
    setActiveVisualArtifact(null);
    setActivePracticeExercise(null);
    setShowArtifactViewer(false);
    setShowPracticePanel(false);

    // Complete current session
    if (teachingSession) {
      await supabase
        .from('teaching_sessions')
        .update({ status: 'completed', completed_at: new Date().toISOString() })
        .eq('id', teachingSession.id);
    }

    setTeachingSession(null);
    setMessages([]);
    setSessionInitialized(false);

    // Re-initialize with new mode
    await initializeTeacher();
  };

  const createSnapshot = async () => {
    if (!teachingSession?.id) return;
    try {
      setIsLoading(true);
      const response = await fetch('/api/ai/snapshots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: teachingSession.id,
          label: `Snapshot ${new Date().toLocaleTimeString()}`,
        }),
      });
      if (response.ok) {
        await loadSnapshots();
      }
    } catch (err) {
      console.error('Failed to create snapshot:', err);
      setError('Failed to create snapshot');
    } finally {
      setIsLoading(false);
    }
  };

  const restoreSnapshot = async (snapshotId: string) => {
    try {
      setIsLoading(true);
      const response = await fetch(`/api/ai/snapshots/${snapshotId}`, {
        method: 'POST',
      });
      if (response.ok) {
        const result = await response.json();
        // Reload session data
        await initializeTeacher();
        setShowSnapshots(false);
        setMessages([]);
        setError(null);
      }
    } catch (err) {
      console.error('Failed to restore snapshot:', err);
      setError('Failed to restore snapshot');
    } finally {
      setIsLoading(false);
    }
  };

  const generatePractice = async (practiceType: string) => {
    if (!teachingSession?.id || !teachingSession.currentConcept) return;
    try {
      setIsLoading(true);
      const response = await fetch('/api/ai/practice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: teachingSession.id,
          practiceType,
          concept: teachingSession.currentConcept,
          subjectDomain: 'frontend',
          difficulty: 'adaptive',
          learningObjective: teachingSession.learningObjective ?? undefined,
        }),
      });
      if (response.ok) {
        const data = await response.json();
        if (data.practiceExercise) {
          setActivePracticeExercise(data.practiceExercise);
          setShowPracticePanel(true);
        }
      }
    } catch (err) {
      console.error('Failed to generate practice:', err);
      setError('Failed to generate practice exercise');
    } finally {
      setIsLoading(false);
    }
  };

  const handleValidatePractice = async (practiceId: string, studentAnswer: string) => {
    if (!teachingSession?.id) return;
    try {
      setValidatingPractice(true);
      const response = await fetch(`/api/ai/practice/${practiceId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: teachingSession.id,
          studentAnswer,
        }),
      });
      if (response.ok) {
        const data = await response.json();
        // Show validation result
        setMessages(prev => [...prev, {
          id: `msg_${Date.now()}`,
          role: 'assistant',
          content: `**Practice Validation Result**\n\n${data.feedback}\n\n**Score:** ${data.score}/100\n**Correct:** ${data.correct ? 'Yes' : 'No'}\n\n${data.hints.length > 0 ? `**Hints:**\n${data.hints.map((h: string) => `- ${h}`).join('\n')}` : ''}\n${data.misconceptions.length > 0 ? `**Misconceptions detected:**\n${data.misconceptions.map((m: string) => `- ${m}`).join('\n')}` : ''}\n${data.nextSteps.length > 0 ? `**Next steps:**\n${data.nextSteps.map((s: string) => `- ${s}`).join('\n')}` : ''}`,
          timestamp: new Date(),
          type: 'practice_validation',
        }]);
        setShowPracticePanel(false);
        setActivePracticeExercise(null);
      }
    } catch (err) {
      console.error('Failed to validate practice:', err);
      setError('Failed to validate practice');
    } finally {
      setValidatingPractice(false);
    }
  };

  const handleQuickAction = (action: string) => {
    const quickPrompts: Record<string, string> = {
      explain: `Can you explain the key concepts in ${lessonTitle}?`,
      example: 'Show me a practical example of this concept.',
      practice: 'Give me a practice exercise to test my understanding.',
      debug: 'I\'m stuck on the exercise. Can you help me debug?',
    };

    setInput(quickPrompts[action] || '');
    sendMessage();
  };

  const toggleAssistant = () => {
    setIsOpen(!isOpen);
    if (!isOpen) {
      setSessionInitialized(false);
    }
  };

  return (
    <>
      {/* Floating Action Button */}
      <button
        onClick={toggleAssistant}
        className="fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full bg-primary text-primary-foreground shadow-lg flex items-center justify-center hover:scale-105 transition-transform"
        aria-label={isOpen ? 'Close AI Teacher' : 'Open AI Teacher'}
      >
        <Brain className="w-7 h-7" />
      </button>

      {/* Teacher Panel */}
      {isOpen && (
        <div className="fixed bottom-6 right-6 z-50 w-[420px] h-[600px] bg-white dark:bg-gray-900 rounded-xl shadow-xl border border-gray-200 dark:border-gray-700 flex flex-col overflow-hidden animate-slide-up">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                <Brain className="w-5 h-5 text-primary" />
              </div>
              <div className="min-w-0">
                <h3 className="font-semibold text-gray-900 dark:text-white truncate">
                  {teacherIdentity?.name || 'Personal AI Teacher'}
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                  {MODE_LABELS[currentMode].label} • {lessonTitle}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {/* Snapshots Button */}
              <button
                onClick={() => { setShowSnapshots(!showSnapshots); if (!showSnapshots) loadSnapshots(); }}
                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                aria-label="Session snapshots"
              >
                <Save className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              </button>

              {/* Mode Selector */}
              <div className="relative">
                <button
                  onClick={() => setShowModeSelector(!showModeSelector)}
                  className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors flex items-center gap-1"
                  aria-label="Change teaching mode"
                >
                  <CurrentModeIcon currentMode={currentMode} className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                  <span className="text-xs font-medium text-gray-700 dark:text-gray-300 hidden sm:inline">
                    {MODE_LABELS[currentMode].label}
                  </span>
                  <ChevronDown className="w-3 h-3 text-gray-500" />
                </button>
                {showModeSelector && (
                  <div className="absolute bottom-full right-0 mb-2 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 py-1 min-w-[180px] animate-slide-down">
                    {(Object.keys(MODE_LABELS) as TeachingMode[]).map(mode => (
                      <button
                        key={mode}
                        onClick={() => switchMode(mode)}
                        className={`w-full px-3 py-2 text-left text-sm transition-colors flex items-center gap-2 ${
                          mode === currentMode
                            ? 'bg-primary/10 text-primary'
                            : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                        }`}
                      >
                        <ModeIcon icon={MODE_LABELS[mode].icon} />
                        <span>{MODE_LABELS[mode].label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Settings */}
              <button
                onClick={() => setShowSettings(!showSettings)}
                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                aria-label="Settings"
              >
                <Settings className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              </button>

              {/* History */}
              <button
                onClick={() => setShowHistory(!showHistory)}
                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                aria-label="Conversation history"
              >
                <MessageSquare className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              </button>

              {/* Close */}
              <button
                onClick={toggleAssistant}
                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                aria-label="Close"
              >
                <X className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              </button>
            </div>
          </div>

          {/* Error Banner */}
          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 border-b border-red-200 dark:border-red-800 p-3 px-4 flex items-center gap-2">
              <svg className="w-4 h-4 text-red-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <span className="text-sm text-red-700 dark:text-red-400 flex-1">{error}</span>
              <button onClick={() => setError(null)} className="text-red-500 hover:text-red-700">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Settings Panel */}
          {showSettings && (
            <div className="p-4 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 animate-slide-down">
              <h4 className="font-medium text-sm mb-3">Teacher Settings</h4>
              <div className="space-y-3">
                {teacherIdentity && (
                  <div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Teacher Identity</p>
                    <p className="text-sm font-medium">{teacherIdentity.name}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{teacherIdentity.teachingPhilosophy.slice(0, 100)}...</p>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="streaming"
                    defaultChecked={true}
                    className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary"
                  />
                  <label htmlFor="streaming" className="text-sm text-gray-700 dark:text-gray-300">Streaming responses</label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="visual-artifacts"
                    defaultChecked={true}
                    className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary"
                  />
                  <label htmlFor="visual-artifacts" className="text-sm text-gray-700 dark:text-gray-300">Show visual artifacts</label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="memory-context"
                    defaultChecked={true}
                    className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary"
                  />
                  <label htmlFor="memory-context" className="text-sm text-gray-700 dark:text-gray-300">Use learner memory</label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="adaptive-teaching"
                    defaultChecked={true}
                    className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary"
                  />
                  <label htmlFor="adaptive-teaching" className="text-sm text-gray-700 dark:text-gray-300">Adaptive teaching (Phase 13)</label>
                </div>
              </div>
            </div>
          )}

          {/* Snapshots Panel */}
          {showSnapshots && (
            <div className="p-4 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 animate-slide-down">
              <div className="flex items-center justify-between mb-3">
                <h4 className="font-medium text-sm">Session Snapshots</h4>
                <button onClick={createSnapshot} disabled={isLoading} className="px-2 py-1 text-xs bg-primary text-primary-foreground rounded hover:bg-primary/90 disabled:opacity-50 flex items-center gap-1">
                  <Save className="w-3 h-3" />
                  Save Snapshot
                </button>
              </div>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {snapshots.length === 0 ? (
                  <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-4">No snapshots yet</p>
                ) : (
                  snapshots.map(snapshot => (
                    <div key={snapshot.id} className="flex items-center justify-between p-2 bg-white dark:bg-gray-700 rounded-lg border border-gray-200 dark:border-gray-600">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{snapshot.label ?? 'Unnamed snapshot'}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">{new Date(snapshot.createdAt).toLocaleString()}</p>
                      </div>
                      <button
                        onClick={() => restoreSnapshot(snapshot.id)}
                        disabled={isLoading}
                        className="px-2 py-1 text-xs bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 rounded hover:bg-green-200 dark:hover:bg-green-900/50 disabled:opacity-50"
                      >
                        Restore
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* History Sidebar */}
          {showHistory && (
            <div className="w-64 border-r border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 flex flex-col">
              <div className="p-3 border-b border-gray-200 dark:border-gray-700">
                <h4 className="font-medium text-sm">Recent Sessions</h4>
              </div>
              <div className="flex-1 overflow-y-auto p-2 space-y-1">
                <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-4">
                  History view coming soon
                </p>
              </div>
            </div>
          )}

          {/* Visual Artifact Viewer Modal */}
          {showArtifactViewer && activeVisualArtifact && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
              <div className="bg-white dark:bg-gray-900 rounded-xl shadow-xl max-w-3xl w-full max-h-[80vh] overflow-y-auto">
                <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
                  <h3 className="font-semibold text-lg">Visual Artifact: {activeVisualArtifact.artifactType}</h3>
                  <button onClick={() => { setShowArtifactViewer(false); setActiveVisualArtifact(null); }} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="p-4">
                  <VisualArtifactRenderer artifact={activeVisualArtifact} />
                </div>
              </div>
            </div>
          )}

          {/* Practice Panel Modal */}
          {showPracticePanel && activePracticeExercise && (
            <PracticePanel
              exercise={activePracticeExercise}
              onClose={() => { setShowPracticePanel(false); setActivePracticeExercise(null); }}
              onValidate={handleValidatePractice}
              isValidating={validatingPractice}
            />
          )}

          {/* Messages Area */}
          <div className={`flex-1 overflow-y-auto p-4 space-y-4 ${showHistory ? 'w-[calc(100%-16rem)]' : ''}`}>
            {messages.length === 0 && !showHistory ? (
              <div className="flex flex-col items-center justify-center h-[calc(100%-80px)] text-center text-gray-500 dark:text-gray-400">
                <Brain className="w-16 h-16 mb-4 opacity-50" />
                <p className="text-lg font-medium">Hi! I'm your Personal AI Teacher</p>
                <p className="text-sm mt-1 text-gray-500 dark:text-gray-400 max-w-xs mx-auto">
                  I'm here to help you master <strong>{lessonTitle}</strong>. Choose a mode above and ask me anything!
                </p>
                <div className="mt-4 flex flex-wrap gap-2 justify-center">
                  {(Object.keys(MODE_LABELS) as TeachingMode[]).map(mode => (
                    <button
                      key={mode}
                      onClick={() => switchMode(mode)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors flex items-center gap-1.5 ${
                        mode === currentMode
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
                      }`}
                    >
                      <ModeIcon icon={MODE_LABELS[mode].icon} className="w-3 h-3" />
                      {MODE_LABELS[mode].label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {messages.map(message => (
                  <div
                    key={message.id}
                    className={`flex gap-3 ${message.role === 'user' ? 'flex-row-reverse' : ''}`}
                  >
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                        message.role === 'user'
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400'
                      }`}
                    >
                      {message.role === 'user' ? (
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                      ) : (
                        <Brain className="w-4 h-4" />
                      )}
                    </div>
                    <div
                      className={`max-w-[75%] ${
                        message.role === 'user' ? 'text-right' : ''
                      }`}
                    >
                      <div
                        className={`inline-block px-4 py-2 rounded-2xl ${
                          message.role === 'user'
                            ? 'bg-primary text-primary-foreground rounded-tr-sm'
                            : 'bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-tl-sm'
                        }`}
                      >
                        <p className="whitespace-pre-wrap">{message.content}</p>
                      </div>

                      {/* Phase 13: Display adapted parameters badge */}
                      {message.adaptedParams && message.role === 'assistant' && (
                        <div className="mt-2 p-2 bg-primary/10 dark:bg-primary/20 rounded-lg border border-primary/20">
                          <p className="text-xs font-medium text-primary mb-1">Adaptive Parameters Applied</p>
                          <div className="grid grid-cols-2 gap-1 text-xs text-gray-600 dark:text-gray-400">
                            <span>Depth: {message.adaptedParams.explanationDepth}</span>
                            <span>Pace: {message.adaptedParams.preferredPace}</span>
                            <span>Vocabulary: {message.adaptedParams.vocabularyLevel}</span>
                            <span>Steps: {message.adaptedParams.stepGranularity}</span>
                            <span>Examples: {message.adaptedParams.exampleTypePreference} ({message.adaptedParams.exampleCount})</span>
                            <span>Visual: {message.adaptedParams.visualPreference}</span>
                            <span>Guidance: {message.adaptedParams.guidanceStyle}</span>
                            <span>Checks: {message.adaptedParams.checkUnderstandingFrequency}</span>
                          </div>
                        </div>
                      )}

                      {/* Phase 13: Display visual artifact inline if small */}
                      {message.visualArtifact && message.role === 'assistant' && (
                        <div className="mt-2">
                          <button
                            onClick={() => { setActiveVisualArtifact(message.visualArtifact!); setShowArtifactViewer(true); }}
                            className="w-full text-left p-2 bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                          >
                            <div className="flex items-center gap-2 text-sm">
                              <Image className="w-4 h-4 text-primary" />
                              <span className="font-medium">Visual Artifact: {message.visualArtifact.artifactType}</span>
                              <span className="text-xs text-gray-500 dark:text-gray-400">({message.visualArtifact.renderFormat})</span>
                              <span className="ml-auto text-xs">View →</span>
                            </div>
                          </button>
                        </div>
                      )}

                      {/* Phase 13: Display practice exercise inline */}
                      {message.practiceExercise && message.role === 'assistant' && (
                        <div className="mt-2">
                          <button
                            onClick={() => { setActivePracticeExercise(message.practiceExercise!); setShowPracticePanel(true); }}
                            className="w-full text-left p-2 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800 hover:bg-green-100 dark:hover:bg-green-900/30 transition-colors"
                          >
                            <div className="flex items-center gap-2 text-sm">
                              <Target className="w-4 h-4 text-green-600 dark:text-green-400" />
                              <span className="font-medium">Practice: {message.practiceExercise.title}</span>
                              <span className="text-xs text-gray-500 dark:text-gray-400">({message.practiceExercise.practiceType})</span>
                              <span className="ml-auto text-xs">Start →</span>
                            </div>
                          </button>
                        </div>
                      )}

                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 px-1">
                        {message.timestamp.toLocaleTimeString()}
                        {message.type && (
                          <span className="ml-2 px-1.5 py-0.5 rounded text-[10px] bg-gray-200 dark:bg-gray-700">
                            {message.type}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </>
            )}
          </div>

          {/* Quick Actions - Context-aware per mode */}
          {messages.length > 0 && !showHistory && (
            <div className="px-4 py-2 border-t border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50">
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">Quick actions:</p>
              <div className="flex flex-wrap gap-2">
                {currentMode === 'teaching' && [
                  { key: 'explain', label: 'Explain Concept', icon: BookOpen },
                  { key: 'example', label: 'Show Example', icon: Lightbulb },
                  { key: 'visual', label: 'Visual Diagram', icon: Image },
                  { key: 'analogy', label: 'Use an Analogy', icon: Sparkles },
                ].map(action => (
                  <button
                    key={action.key}
                    onClick={() => handleQuickAction(action.key)}
                    disabled={isLoading}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50 transition-colors flex items-center gap-1.5"
                  >
                    <action.icon className="w-3 h-3" />
                    {action.label}
                  </button>
                ))}
                {currentMode === 'doubt' && [
                  { key: 'debug', label: 'Help Debug', icon: Zap },
                  { key: 'clarify', label: 'Clarify Concept', icon: HelpCircle },
                  { key: 'visual', label: 'Show Diagram', icon: Image },
                  { key: 'step', label: 'Step by Step', icon: Layers },
                ].map(action => (
                  <button
                    key={action.key}
                    onClick={() => handleQuickAction(action.key)}
                    disabled={isLoading}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50 transition-colors flex items-center gap-1.5"
                  >
                    <action.icon className="w-3 h-3" />
                    {action.label}
                  </button>
                ))}
                {currentMode === 'practice' && [
                  { key: 'guided', label: 'Guided Exercise', icon: Target },
                  { key: 'debug_practice', label: 'Debugging Practice', icon: Zap },
                  { key: 'completion', label: 'Code Completion', icon: Code },
                  { key: 'concept_check', label: 'Concept Check', icon: CheckCircle },
                ].map(action => (
                  <button
                    key={action.key}
                    onClick={() => generatePractice(action.key)}
                    disabled={isLoading}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50 transition-colors flex items-center gap-1.5"
                  >
                    <action.icon className="w-3 h-3" />
                    {action.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Input Area */}
          <div className="p-4 border-t border-gray-200 dark:border-gray-700">
            <form onSubmit={e => { e.preventDefault(); sendMessage(); }} className="flex gap-2">
              <input
                type="text"
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={`Ask your ${MODE_LABELS[currentMode].label.toLowerCase()} question...`}
                disabled={isLoading}
                className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
              />
              <button
                type="submit"
                disabled={!input.trim() || isLoading}
                className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {isLoading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                  </svg>
                )}
              </button>
            </form>
            <p className="text-xs text-gray-500 dark:text-gray-400 text-center mt-2">
              Press Enter to send, Shift+Enter for new line
            </p>
          </div>
        </div>
      )}

      {/* Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/20"
          onClick={toggleAssistant}
          aria-hidden="true"
        />
      )}
    </>
  );
}