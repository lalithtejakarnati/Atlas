/**
 * Phase 9: AI Settings Panel
 * User preferences for AI assistance
 */

'use client';

import { createBrowserClient } from '@supabase/ssr';
import { useState, useEffect } from 'react';

interface AISettings {
  aiOptIn: boolean;
  aiAssistanceLevel: 'minimal' | 'balanced' | 'full';
  preferredModel?: string;
  dailyTokenLimit?: number;
  monthlyCostLimit?: number;
}

export function AISettings() {
  const [settings, setSettings] = useState<AISettings>({
    aiOptIn: true,
    aiAssistanceLevel: 'balanced',
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  useEffect(() => {
    loadSettings();
  }, []);

  async function loadSettings() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: prefs } = await supabase
        .from('learning_preferences')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (prefs) {
        setSettings({
          aiOptIn: prefs.ai_opt_in ?? true,
          aiAssistanceLevel: prefs.ai_assistance_level ?? 'balanced',
        });
      }
    } catch (error) {
      console.error('Failed to load settings:', error);
    } finally {
      setIsLoading(false);
    }
  }

  async function saveSettings() {
    setIsSaving(true);
    setMessage(null);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { error } = await supabase
        .from('learning_preferences')
        .upsert({
          user_id: user.id,
          ai_opt_in: settings.aiOptIn,
          ai_assistance_level: settings.aiAssistanceLevel,
        });

      if (error) throw error;

      setMessage({ type: 'success', text: 'Settings saved successfully' });
    } catch (error) {
      setMessage({ type: 'error', text: error instanceof Error ? error.message : 'Failed to save settings' });
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) {
    return (
      <div className="animate-pulse space-y-6">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-12 bg-gray-200 dark:bg-gray-700 rounded-lg" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">AI Assistance Settings</h2>
        <p className="text-gray-500 dark:text-gray-400 mt-1">
          Control how AI assists you throughout your learning journey
        </p>
      </div>

      {message && (
        <div className={`p-4 rounded-lg ${
          message.type === 'success'
            ? 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300'
            : 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300'
        }`}>
          {message.text}
        </div>
      )}

      {/* AI Opt-In */}
      <div className="border border-gray-200 dark:border-gray-700 rounded-xl p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <h3 className="font-medium text-gray-900 dark:text-white">Enable AI Assistance</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Allow AI to provide hints, explanations, debugging help, and personalized recommendations
            </p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={settings.aiOptIn}
              onChange={e => setSettings(prev => ({ ...prev, aiOptIn: e.target.checked }))}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/30 dark:peer-focus:ring-primary/50 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary"></div>
          </label>
        </div>
      </div>

      {/* Assistance Level */}
      <div className="border border-gray-200 dark:border-gray-700 rounded-xl p-6">
        <h3 className="font-medium text-gray-900 dark:text-white">Assistance Level</h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 mb-4">
          Choose how much guidance the AI provides
        </p>
        <div className="grid grid-cols-3 gap-3">
          {[
            { value: 'minimal', label: 'Minimal', desc: 'Only when explicitly asked' },
            { value: 'balanced', label: 'Balanced', desc: 'Proactive hints & suggestions' },
            { value: 'full', label: 'Full', desc: 'Comprehensive guidance & explanations' },
          ].map(option => (
            <button
              key={option.value}
              onClick={() => setSettings(prev => ({ ...prev, aiAssistanceLevel: option.value as any }))}
              className={`p-4 rounded-lg border-2 text-left transition-all ${
                settings.aiAssistanceLevel === option.value
                  ? 'border-primary bg-primary/5'
                  : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
              }`}
            >
              <div className="font-medium text-gray-900 dark:text-white">{option.label}</div>
              <div className="text-sm text-gray-500 dark:text-gray-400 mt-1">{option.desc}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Usage Limits (Read-only for now) */}
      <div className="border border-gray-200 dark:border-gray-700 rounded-xl p-6">
        <h3 className="font-medium text-gray-900 dark:text-white">Usage Limits</h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 mb-4">
          Your current AI usage limits (configured by administrators)
        </p>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-3">
            <div className="text-gray-500 dark:text-gray-400">Daily Token Limit</div>
            <div className="font-medium text-gray-900 dark:text-white">50,000 tokens</div>
          </div>
          <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-3">
            <div className="text-gray-500 dark:text-gray-400">Monthly Cost Limit</div>
            <div className="font-medium text-gray-900 dark:text-white">$50.00</div>
          </div>
          <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-3">
            <div className="text-gray-500 dark:text-gray-400">Requests/Minute</div>
            <div className="font-medium text-gray-900 dark:text-white">30</div>
          </div>
          <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-3">
            <div className="text-gray-500 dark:text-gray-400">Requests/Day</div>
            <div className="font-medium text-gray-900 dark:text-white">1,000</div>
          </div>
        </div>
      </div>

      {/* Privacy Notice */}
      <div className="border border-gray-200 dark:border-gray-700 rounded-xl p-6 bg-gray-50 dark:bg-gray-800/50">
        <h3 className="font-medium text-gray-900 dark:text-white flex items-center gap-2">
          <svg className="w-5 h-5 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          Privacy & Data
        </h3>
        <ul className="text-sm text-gray-600 dark:text-gray-400 mt-3 space-y-2 list-disc list-inside">
          <li>Your code and questions are sent to AI providers for processing</li>
          <li>No personal data is stored beyond what&apos;s needed for the conversation</li>
          <li>Conversation history is stored in your account for continuity</li>
          <li>You can delete conversations at any time</li>
          <li>Usage data is aggregated for platform improvements</li>
        </ul>
      </div>

      {/* Save Button */}
      <div className="flex justify-end pt-4 border-t border-gray-200 dark:border-gray-700">
        <button
          onClick={saveSettings}
          disabled={isSaving}
          className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          {isSaving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>
    </div>
  );
}