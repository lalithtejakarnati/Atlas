'use client';

import { Send, Loader2, Zap, Brain, MessageSquare, X, Copy, Check, AlertCircle, RefreshCw } from 'lucide-react';
import { useState, useRef, useEffect, useCallback } from 'react';

import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/card';
import { Input } from '@/components/input';
import { Label } from '@/components/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/select';
import { Textarea } from '@/components/textarea';

interface AITeacherMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  interactionType?: string;
  metadata?: Record<string, unknown>;
}

interface AITeacherPanelProps {
  projectId: string;
  learnerProjectId: string;
  projectTitle: string;
  projectDescription: string;
  currentFile?: { path: string; content: string; language: string } | null;
  openTabs?: Array<{ path: string; content: string; language: string }>;
  milestones?: Array<{ id: string; title: string; description: string; requirements: string[]; completed: boolean }>;
}

const INTERACTION_TYPES = [
  { value: 'conversation', label: 'General Chat', description: 'Open-ended conversation about the project' },
  { value: 'hint', label: 'Get a Hint', description: 'Receive a gentle nudge without giving away the answer' },
  { value: 'explanation', label: 'Explain Concept', description: 'Get a detailed explanation of a concept' },
  { value: 'debug', label: 'Debug Help', description: 'Help with debugging code errors' },
  { value: 'recommendation', label: 'Next Steps', description: 'Get recommendations on what to do next' },
  { value: 'code_review', label: 'Code Review', description: 'Get feedback on your current code' },
] as const;

export default function AITeacherPanel({
  projectId,
  learnerProjectId,
  projectTitle,
  projectDescription,
  currentFile,
  openTabs = [],
  milestones = [],
}: AITeacherPanelProps) {
  const [messages, setMessages] = useState<AITeacherMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [interactionType, setInteractionType] = useState<'conversation' | 'hint' | 'explanation' | 'debug' | 'recommendation' | 'code_review'>('conversation');
  const [error, setError] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Focus textarea on mount
  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  // Create or get conversation
  const ensureConversation = useCallback(async () => {
    if (conversationId) return conversationId;

    try {
      const response = await fetch('/api/ai/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          context_type: 'project',
          context_id: projectId,
          title: `Workspace: ${projectTitle}`,
        }),
      });

      if (!response.ok) throw new Error('Failed to create conversation');
      const data = await response.json();
      setConversationId(data.conversation.id);
      return data.conversation.id;
    } catch (err) {
      console.error('Failed to create conversation:', err);
      setError('Failed to initialize AI Teacher');
      return null;
    }
  }, [conversationId, projectId, projectTitle]);

  // Build context for the AI
  const buildContext = useCallback(() => {
    const contextParts: string[] = [
      `Project: ${projectTitle}`,
      `Description: ${projectDescription}`,
    ];

    if (milestones.length > 0) {
      contextParts.push('\nMilestones:');
      milestones.forEach((m, i) => {
        const status = m.completed ? '✓' : '○';
        contextParts.push(`${i + 1}. [${status}] ${m.title}: ${m.description}`);
        if (m.requirements.length > 0) {
          contextParts.push(`   Requirements: ${m.requirements.join(', ')}`);
        }
      });
    }

    if (currentFile) {
      contextParts.push(`\nCurrent File: ${currentFile.path}`);
      contextParts.push(`Language: ${currentFile.language}`);
      contextParts.push(`Content:\n\`\`\`${currentFile.language}\n${currentFile.content}\n\`\`\``);
    }

    if (openTabs.length > 1) {
      contextParts.push('\nOther Open Files:');
      openTabs
        .filter(t => t.path !== currentFile?.path)
        .slice(0, 5)
        .forEach(t => {
          contextParts.push(`- ${t.path} (${t.language}, ${t.content.length} chars)`);
        });
    }

    return contextParts.join('\n');
  }, [projectTitle, projectDescription, milestones, currentFile, openTabs]);

  // Send message to AI
  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputValue.trim() || isStreaming) return;

    const userMessage: AITeacherMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: inputValue,
      timestamp: new Date().toISOString(),
      interactionType,
    };

    setMessages(prev => [...prev, userMessage]);
    const userInput = inputValue;
    setInputValue('');
    setIsStreaming(true);
    setError(null);

    try {
      const convId = await ensureConversation();
      if (!convId) return;

      const context = buildContext();

      const response = await fetch('/api/ai/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userInput,
          interactionType,
          contextType: 'project',
          contextId: projectId,
          sessionId: convId,
          code: currentFile?.content,
          language: currentFile?.language,
          stream: true,
          temperature: 0.7,
          maxTokens: 2000,
          // Additional context for the AI
          learningObjective: projectDescription,
          currentConcept: interactionType,
        }),
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'Failed to get AI response');
      }

      // Handle streaming response
      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let assistantContent = '';
      const assistantMessageId = crypto.randomUUID();

      // Add placeholder assistant message
      setMessages(prev => [...prev, {
        id: assistantMessageId,
        role: 'assistant',
        content: '',
        timestamp: new Date().toISOString(),
        interactionType,
      }]);

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          assistantContent += chunk;

          setMessages(prev => prev.map(msg =>
            msg.id === assistantMessageId ? { ...msg, content: assistantContent } : msg
          ));
        }
      }

      // Update final message
      setMessages(prev => prev.map(msg =>
        msg.id === assistantMessageId ? { ...msg, content: assistantContent } : msg
      ));
    } catch (err) {
      console.error('AI Teacher error:', err);
      setError(err instanceof Error ? err.message : 'Failed to get AI response');
      // Remove the empty assistant message if it exists
      setMessages(prev => prev.filter(msg => msg.content || msg.role === 'user'));
    } finally {
      setIsStreaming(false);
      textareaRef.current?.focus();
    }
  };

  // Quick action handlers
  const handleQuickAction = async (type: typeof interactionType) => {
    const prompts: Record<string, string> = {
      hint: "Give me a gentle hint on what to do next without giving away the answer.",
      explanation: "Explain the key concepts I need to understand for this project.",
      debug: currentFile ? `Help me debug this code in ${currentFile.path}.` : "Help me debug my project.",
      recommendation: "What should I work on next to make progress on this project?",
      code_review: currentFile ? `Review my code in ${currentFile.path} and suggest improvements.` : "Review my project code and suggest improvements.",
      conversation: "Tell me about this project and how to approach it.",
    };

    setInteractionType(type);
    setInputValue(prompts[type] || '');
    await handleSend();
  };

  // Copy message to clipboard
  const copyMessage = (content: string) => {
    navigator.clipboard.writeText(content);
  };

  // Clear conversation
  const handleClear = () => {
    setMessages([]);
    setConversationId(null);
  };

  return (
    <Card className="h-full flex flex-col">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500 to-blue-600 flex items-center justify-center">
              <Brain className="w-5 h-5 text-white" />
            </div>
            <div>
              <CardTitle className="text-lg">AI Teacher</CardTitle>
              <p className="text-xs text-gray-500 dark:text-gray-400">Your personal coding assistant</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={handleClear} title="Clear conversation" disabled={messages.length === 0}>
              <RefreshCw className="w-4 h-4" />
            </Button>
            <Button variant="ghost" size="icon" onClick={() => textareaRef.current?.focus()} title="Focus input">
              <MessageSquare className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col p-0">
        {/* Interaction Type Selector */}
        <div className="p-3 border-b border-gray-200 dark:border-gray-700">
          <Label htmlFor="interaction-type" className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1 block">
            Mode
          </Label>
          <Select value={interactionType} onValueChange={(v: string) => setInteractionType(v as typeof interactionType)}>
            <SelectTrigger id="interaction-type" className="text-sm">
              <SelectValue placeholder="Select mode" />
            </SelectTrigger>
            <SelectContent>
              {INTERACTION_TYPES.map(type => (
                <SelectItem key={type.value} value={type.value}>
                  <div className="flex flex-col gap-0.5">
                    <span>{type.label}</span>
                    <span className="text-xs text-gray-500 dark:text-gray-400">{type.description}</span>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Quick Actions */}
        <div className="p-3 border-b border-gray-200 dark:border-gray-700">
          <Label className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2 block">Quick Actions</Label>
          <div className="flex flex-wrap gap-1">
            {INTERACTION_TYPES.filter(t => t.value !== 'conversation').map(type => (
              <Button
                key={type.value}
                variant="outline"
                size="sm"
                onClick={() => handleQuickAction(type.value as typeof interactionType)}
                disabled={isStreaming}
                className="h-7 text-xs px-2"
                title={type.description}
              >
                {type.label}
              </Button>
            ))}
          </div>
        </div>

        {/* Error Display */}
        {error && (
          <div className="p-3 bg-red-50 dark:bg-red-900/20 border-b border-red-200 dark:border-red-800">
            <div className="flex items-center gap-2 text-red-600 dark:text-red-400 text-sm">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
              <Button variant="ghost" size="icon" onClick={() => setError(null)} className="ml-auto h-6 w-6">
                <X className="w-3 h-3" />
              </Button>
            </div>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 p-3 overflow-y-auto">
          <div className="space-y-4">
            {messages.length === 0 ? (
              <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                <Brain className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">Start a conversation with your AI Teacher</p>
                <p className="text-xs mt-1">Select a mode above or type a question below</p>
              </div>
            ) : (
              messages.map(message => (
                <div
                  key={message.id}
                  className={`flex gap-3 ${message.role === 'user' ? 'flex-row-reverse' : ''}`}
                >
                  <div
                    className={cn(
                      'w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0',
                      message.role === 'user'
                        ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400'
                        : message.role === 'assistant'
                          ? 'bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400'
                          : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400'
                    )}
                  >
                    {message.role === 'user' ? (
                      <MessageSquare className="w-4 h-4" />
                    ) : message.role === 'assistant' ? (
                      <Brain className="w-4 h-4" />
                    ) : (
                      <Zap className="w-4 h-4" />
                    )}
                  </div>
                  <div
                    className={cn(
                      'max-w-[85%] px-3 py-2 rounded-lg text-sm',
                      message.role === 'user'
                        ? 'bg-blue-50 dark:bg-blue-900/20 text-gray-900 dark:text-white rounded-br-none'
                        : message.role === 'assistant'
                          ? 'bg-purple-50 dark:bg-purple-900/20 text-gray-900 dark:text-white rounded-bl-none'
                          : 'bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300'
                    )}
                  >
                    <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap">
                      {message.content}
                    </div>
                    {message.role === 'assistant' && (
                      <div className="flex items-center gap-1 mt-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 px-1"
                          onClick={() => copyMessage(message.content)}
                          title="Copy message"
                        >
                          <Copy className="w-3 h-3" />
                        </Button>
                        {message.interactionType && (
                          <Badge variant="secondary" className="text-xs">
                            {INTERACTION_TYPES.find(t => t.value === message.interactionType)?.label || message.interactionType}
                          </Badge>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Input Area */}
        <div className="p-3 border-t border-gray-200 dark:border-gray-700">
          <form onSubmit={handleSend} className="flex gap-2">
            <Textarea
              ref={textareaRef}
              id="ai-teacher-input"
              value={inputValue}
              onChange={e => setInputValue(e.target.value)}
              placeholder="Ask your AI Teacher..."
              rows={2}
              className="flex-1 resize-none text-sm"
              disabled={isStreaming}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend(e);
                }
              }}
            />
            <Button
              type="submit"
              disabled={!inputValue.trim() || isStreaming}
              size="icon"
              className="h-10 flex-shrink-0"
            >
              {isStreaming ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </Button>
          </form>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 text-center">
            Press Enter to send, Shift+Enter for new line
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function cn(...classes: (string | boolean | undefined | null)[]) {
  return classes.filter(Boolean).join(' ');
}