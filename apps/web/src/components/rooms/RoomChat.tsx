/**
 * Phase 15: Learning Rooms - Room Chat Component
 * Real-time chat with Supabase Realtime subscriptions
 */

'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';

import { RoomMessage, RoomMembership, LearningRoom, MessageType } from '@/lib/rooms/types';
import { supabase } from '@/lib/supabase';

interface RoomChatProps {
  roomId: string;
  room: LearningRoom;
  membership: RoomMembership | null;
}

export function RoomChat({ roomId, room, membership }: RoomChatProps) {
  const [messages, setMessages] = useState<RoomMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [beforeCursor, setBeforeCursor] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const channelRef = useRef<any>(null);

  // Fetch initial messages
  const fetchMessages = useCallback(async (before?: string, append = false) => {
    try {
      const params = new URLSearchParams({ limit: '50' });
      if (before) params.set('before', before);

      const response = await fetch(`/api/rooms/${roomId}/messages?${params.toString()}`);
      if (!response.ok) throw new Error('Failed to fetch messages');

      const data = await response.json();
      const newMessages = data.messages || [];

      if (append) {
        setMessages(prev => [...newMessages, ...prev]);
      } else {
        setMessages(newMessages);
      }

      setBeforeCursor(newMessages[0]?.created_at || null);
      setHasMore(newMessages.length === 50);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load messages');
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  // Send message
  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || sending) return;

    const content = newMessage.trim();
    setNewMessage('');
    setSending(true);

    try {
      const response = await fetch(`/api/rooms/${roomId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, message_type: 'text' }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to send message');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message');
      setNewMessage(content); // Restore on error
    } finally {
      setSending(false);
    }
  };

  // Load more messages on scroll
  const handleScroll = useCallback(() => {
    const container = messagesContainerRef.current;
    if (container && container.scrollTop === 0 && hasMore && !loading && beforeCursor) {
      fetchMessages(beforeCursor, true);
    }
  }, [fetchMessages, hasMore, loading, beforeCursor]);

  // Setup realtime subscription
  useEffect(() => {
    fetchMessages();

    if (!supabase) return;

    // Subscribe to new messages
    channelRef.current = supabase
      .channel(`room_messages:${roomId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'room_messages',
          filter: `room_id=eq.${roomId}`,
        },
        (payload: any) => {
          const message = payload.new as RoomMessage;
          // Don't add duplicate if we already have it (optimistic update)
          setMessages(prev => {
            if (prev.some(m => m.id === message.id)) return prev;
            return [...prev, message];
          });
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'room_messages',
          filter: `room_id=eq.${roomId}`,
        },
        (payload: any) => {
          const message = payload.new as RoomMessage;
          setMessages(prev => prev.map(m => m.id === message.id ? message : m));
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'room_messages',
          filter: `room_id=eq.${roomId}`,
        },
        (payload: any) => {
          const message = payload.old as RoomMessage;
          setMessages(prev => prev.filter(m => m.id !== message.id));
        }
      )
      .subscribe();

    return () => {
      channelRef.current?.unsubscribe();
    };
  }, [roomId, fetchMessages]);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Mark as read when viewing
  useEffect(() => {
    if (membership) {
      fetch(`/api/rooms/${roomId}/members`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markRead: true }),
      }).catch(console.error);
    }
  }, [roomId, membership]);

  if (!membership) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 text-center">
        <div className="text-6xl mb-4">💬</div>
        <h3 className="text-lg font-medium text-gray-900 mb-2">Join the conversation</h3>
        <p className="text-gray-500 mb-6">Become a member to participate in chat</p>
      </div>
    );
  }

  const canSend = membership.status === 'active' &&
    (!membership.muted_until || new Date(membership.muted_until) < new Date());

  return (
    <div className="room-chat flex-1 flex flex-col h-full bg-gray-50">
      {/* Messages List */}
      <div
        ref={messagesContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto p-4 space-y-4"
        role="log"
        aria-live="polite"
        aria-label="Chat messages"
      >
        {loading && messages.length === 0 ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
          </div>
        ) : (
          <>
            {hasMore && beforeCursor && (
              <div className="text-center text-sm text-gray-500 py-2">
                Scroll up to load more messages
              </div>
            )}
            {messages.map(message => (
              <MessageBubble
                key={message.id}
                message={message}
                isOwn={message.user_id === membership?.user_id}
                room={room}
              />
            ))}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Error Banner */}
      {error && (
        <div className="px-4 py-2 bg-red-50 border-t border-red-200">
          <div className="max-w-7xl mx-auto flex items-center justify-between text-sm">
            <span className="text-red-700">{error}</span>
            <button
              onClick={() => setError(null)}
              className="text-red-500 hover:text-red-700"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Message Input */}
      <form onSubmit={handleSend} className="p-4 bg-white border-t">
        <div className="max-w-7xl mx-auto flex items-end gap-3">
          <div className="flex-1 relative">
            <textarea
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder={canSend ? 'Type a message...' : 'You are muted in this room'}
              disabled={!canSend || sending}
              rows={1}
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none max-h-32"
              style={{ height: 'auto' }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend(e);
                }
              }}
            />
          </div>
          <button
            type="submit"
            disabled={!newMessage.trim() || !canSend || sending}
            className="px-6 py-3 bg-blue-500 text-white rounded-xl hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            aria-label="Send message"
          >
            {sending ? 'Sending...' : 'Send'}
          </button>
        </div>
        {!canSend && membership.muted_until && (
          <p className="text-xs text-gray-500 mt-2 text-center">
            Muted until {new Date(membership.muted_until).toLocaleString()}
          </p>
        )}
      </form>
    </div>
  );
}

interface MessageBubbleProps {
  message: RoomMessage;
  isOwn: boolean;
  room: LearningRoom;
}

function MessageBubble({ message, isOwn, room }: MessageBubbleProps) {
  const [showReactions, setShowReactions] = useState(false);
  const [reactions, setReactions] = useState<Record<string, string[]>>({});

  // Format timestamp
  const time = new Date(message.created_at).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit'
  });

  // Message type icons
  const typeIcons: Record<MessageType, string> = {
    text: '',
    code: '💻',
    file: '📎',
    voice: '🎤',
    system: '⚙️',
    ai_response: '🤖',
  };

  return (
    <div
      className={`message-bubble flex gap-3 ${isOwn ? 'flex-row-reverse' : ''}`}
      role="article"
      aria-label={`${isOwn ? 'Your' : message.user?.full_name || 'Someone'} message at ${time}`}
    >
      {!isOwn && (
        <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-sm font-medium text-blue-700 flex-shrink-0">
          {message.user?.full_name?.charAt(0).toUpperCase() || '?'}
        </div>
      )}

      <div className={`max-w-[70%] ${isOwn ? 'text-right' : ''}`}>
        {!isOwn && (
          <div className="flex items-center gap-2 mb-1">
            <span className="text-sm font-medium text-gray-900">
              {message.user?.full_name || 'Unknown'}
            </span>
            {message.is_edited && (
              <span className="text-xs text-gray-400">(edited)</span>
            )}
            <span className="text-xs text-gray-400">{time}</span>
          </div>
        )}

        <div
          className={`inline-block px-4 py-2 rounded-2xl ${
            isOwn
              ? 'bg-blue-500 text-white rounded-tr-sm'
              : 'bg-white text-gray-900 rounded-tl-sm shadow-sm'
          }`}
        >
          {message.message_type === 'code' ? (
            <pre className="text-sm whitespace-pre-wrap font-mono">{message.content}</pre>
          ) : message.message_type === 'system' ? (
            <p className="text-sm text-gray-500 italic">{message.content}</p>
          ) : message.message_type === 'ai_response' ? (
            <div className="text-sm prose prose-sm max-w-none">{message.content}</div>
          ) : (
            <p className="text-sm whitespace-pre-wrap">{message.content}</p>
          )}

          {message.message_type === 'file' && message.metadata && (
            <div className="mt-2 p-2 bg-gray-100 rounded-lg">
              <a href={message.metadata.url as string} target="_blank" rel="noopener noreferrer" className="text-sm font-medium">
                📎 {message.metadata.name as string}
              </a>
            </div>
          )}
        </div>

        {isOwn && (
          <div className="flex items-center justify-end gap-2 mt-1">
            <span className="text-xs text-gray-400">{time}</span>
            {message.is_edited && <span className="text-xs text-gray-400">(edited)</span>}
          </div>
        )}

        {/* Reactions */}
        <div className="mt-1 flex items-center gap-2">
          <button
            onClick={() => setShowReactions(!showReactions)}
            className="p-1 text-gray-400 hover:text-gray-600"
            aria-label="Reactions"
          >
            😊
          </button>
          {showReactions && (
            <ReactionPicker
              messageId={message.id}
              reactions={reactions}
              onAdd={(emoji) => addReaction(message.id, emoji)}
            />
          )}
        </div>
      </div>

      {isOwn && (
        <div className="w-8 flex-shrink-0" />
      )}
    </div>
  );
}

function ReactionPicker({ messageId, reactions, onAdd }: { messageId: string; reactions: Record<string, string[]>; onAdd: (emoji: string) => void }) {
  const emojis = ['👍', '❤️', '😂', '😮', '😢', '😡', '🎉', '👏'];

  return (
    <div className="absolute bottom-full left-0 mb-2 flex gap-1 p-2 bg-white rounded-lg shadow-lg border">
      {emojis.map(emoji => (
        <button
          key={emoji}
          onClick={() => onAdd(emoji)}
          className="p-1.5 text-lg hover:bg-gray-100 rounded"
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}

function addReaction(messageId: string, emoji: string) {
  // TODO: Implement reaction API
  console.log('Add reaction', messageId, emoji);
}