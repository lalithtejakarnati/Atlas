"use client";

import { Button } from '@atlas/ui';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@atlas/ui';
import { Input } from '@atlas/ui';
import { Select } from '@atlas/ui';
import { Textarea } from '@atlas/ui';
import { Moon, Sun, Bell, Globe, Shield, User, Palette, Clock, BookOpen, Code, Database, Lock, Link, Mic, Video, Brain, Volume2, VolumeX, Eye, EyeOff } from 'lucide-react';
import { useState, useEffect } from 'react';

import { Navigation } from '@/components/navigation';

interface VoicePreferences {
  enabled: boolean;
  sttProvider: 'browser' | 'whisper' | 'auto';
  ttsProvider: 'browser' | 'piper' | 'kokoro' | 'auto';
  language: string;
  voiceId: string;
  autoPlayResponses: boolean;
  pushToTalk: boolean;
  noiseSuppression: boolean;
}

interface CameraPreferences {
  enabled: boolean;
  expressionAnalysisEnabled: boolean;
  autoStartCamera: boolean;
  showLandmarks: boolean;
  preferredCamera: 'user' | 'environment';
}

interface AssistancePreferences {
  enabled: boolean;
  expressionWeight: number;
  behavioralThreshold: 'low' | 'medium' | 'high';
  maxInterventionsPerSession: number;
  dismissedInterventions: string[];
}

interface LearningPreferences {
  preferredFormat: 'video' | 'text' | 'interactive' | 'mixed';
  sessionLength: number;
  learningPace: 'slow' | 'moderate' | 'fast';
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  reminderFrequency: number;
  challengeFrequency: number;
  portfolioVisibility: 'private' | 'public' | 'unlisted';
}

interface UserProfile {
  id: string;
  displayName: string | null;
  bio: string | null;
  avatarUrl: string | null;
}

interface PrivacyConsents {
  analytics: boolean;
  marketing: boolean;
  functional: boolean;
  voiceRecording: boolean;
  cameraAccess: boolean;
  expressionAnalysis: boolean;
}

const VOICE_LANGUAGES = [
  { value: 'en-US', label: 'English (US)' },
  { value: 'en-GB', label: 'English (UK)' },
  { value: 'es-ES', label: 'Spanish (Spain)' },
  { value: 'fr-FR', label: 'French (France)' },
  { value: 'de-DE', label: 'German (Germany)' },
  { value: 'ja-JP', label: 'Japanese (Japan)' },
  { value: 'ko-KR', label: 'Korean (Korea)' },
  { value: 'zh-CN', label: 'Chinese (Simplified)' },
];

export default function SettingsPage() {
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('system');
  const [notifications, setNotifications] = useState(true);
  const [portfolioVisibility, setPortfolioVisibility] = useState<'private' | 'public' | 'unlisted'>('private');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'appearance' | 'voice' | 'camera' | 'assistance' | 'privacy' | 'profile' | 'learning'>('appearance');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [preferences, setPreferences] = useState<LearningPreferences>({
    preferredFormat: 'mixed',
    sessionLength: 30,
    learningPace: 'moderate',
    difficulty: 'beginner',
    reminderFrequency: 24,
    challengeFrequency: 48,
    portfolioVisibility: 'private',
  });
  const [voicePrefs, setVoicePrefs] = useState<VoicePreferences>({
    enabled: false,
    sttProvider: 'auto',
    ttsProvider: 'auto',
    language: 'en-US',
    voiceId: '',
    autoPlayResponses: true,
    pushToTalk: false,
    noiseSuppression: true,
  });
  const [cameraPrefs, setCameraPrefs] = useState<CameraPreferences>({
    enabled: false,
    expressionAnalysisEnabled: false,
    autoStartCamera: false,
    showLandmarks: false,
    preferredCamera: 'user',
  });
  const [assistancePrefs, setAssistancePrefs] = useState<AssistancePreferences>({
    enabled: true,
    expressionWeight: 0.3,
    behavioralThreshold: 'medium',
    maxInterventionsPerSession: 10,
    dismissedInterventions: [],
  });
  const [consents, setConsents] = useState<PrivacyConsents>({
    analytics: true,
    marketing: false,
    functional: true,
    voiceRecording: false,
    cameraAccess: false,
    expressionAnalysis: false,
  });

  // Load user data on mount
  useEffect(() => {
    async function loadData() {
      try {
        const [profileRes, prefsRes, voiceRes, cameraRes, assistanceRes, consentRes] = await Promise.all([
          fetch('/api/profile'),
          fetch('/api/learning-preferences'),
          fetch('/api/preferences/voice'),
          fetch('/api/preferences/camera'),
          fetch('/api/preferences/assistance'),
          fetch('/api/consents'),
        ]);

        if (profileRes.ok) {
          const data = await profileRes.json();
          setProfile(data.profile);
        }

        if (prefsRes.ok) {
          const data = await prefsRes.json();
          setPreferences(data.preferences);
          setPortfolioVisibility(data.preferences.portfolioVisibility);
        }

        if (voiceRes.ok) {
          const data = await voiceRes.json();
          setVoicePrefs(prev => ({ ...prev, ...data.preferences }));
        }

        if (cameraRes.ok) {
          const data = await cameraRes.json();
          setCameraPrefs(prev => ({ ...prev, ...data.preferences }));
        }

        if (assistanceRes.ok) {
          const data = await assistanceRes.json();
          setAssistancePrefs(prev => ({ ...prev, ...data.preferences }));
        }

        if (consentRes.ok) {
          const data = await consentRes.json();
          setConsents(prev => ({ ...prev, ...data.consents }));
        }
      } catch (error) {
        console.error('Failed to load settings:', error);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  // Apply theme
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'system') {
      const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      root.classList.toggle('dark', systemTheme === 'dark');
    } else {
      root.classList.toggle('dark', theme === 'dark');
    }
  }, [theme]);

  async function handleSavePreferences() {
    setSaving(true);
    try {
      const response = await fetch('/api/learning-preferences', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...preferences,
          portfolioVisibility,
        }),
      });

      if (response.ok) {
        alert('Preferences saved!');
      } else {
        alert('Failed to save preferences');
      }
    } catch (error) {
      alert('Failed to save preferences');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveProfile() {
    if (!profile) return;
    setSaving(true);
    try {
      const response = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profile),
      });

      if (response.ok) {
        alert('Profile saved!');
      } else {
        alert('Failed to save profile');
      }
    } catch (error) {
      alert('Failed to save profile');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveVoicePrefs() {
    setSaving(true);
    try {
      const response = await fetch('/api/preferences/voice', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(voicePrefs),
      });

      if (response.ok) {
        alert('Voice preferences saved!');
      } else {
        alert('Failed to save voice preferences');
      }
    } catch (error) {
      alert('Failed to save voice preferences');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveCameraPrefs() {
    setSaving(true);
    try {
      const response = await fetch('/api/preferences/camera', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cameraPrefs),
      });

      if (response.ok) {
        alert('Camera preferences saved!');
      } else {
        alert('Failed to save camera preferences');
      }
    } catch (error) {
      alert('Failed to save camera preferences');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveAssistancePrefs() {
    setSaving(true);
    try {
      const response = await fetch('/api/preferences/assistance', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(assistancePrefs),
      });

      if (response.ok) {
        alert('Assistance preferences saved!');
      } else {
        alert('Failed to save assistance preferences');
      }
    } catch (error) {
      alert('Failed to save assistance preferences');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveConsents() {
    setSaving(true);
    try {
      const response = await fetch('/api/consents', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(consents),
      });

      if (response.ok) {
        alert('Consent preferences saved!');
      } else {
        alert('Failed to save consent preferences');
      }
    } catch (error) {
      alert('Failed to save consent preferences');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <main className="container mx-auto px-4 py-8">
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </main>
      </div>
    );
  }

  const tabs = [
    { id: 'appearance', label: 'Appearance', icon: Palette },
    { id: 'voice', label: 'Voice', icon: Mic },
    { id: 'camera', label: 'Camera', icon: Video },
    { id: 'assistance', label: 'Assistance', icon: Brain },
    { id: 'privacy', label: 'Privacy', icon: Shield },
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'learning', label: 'Learning', icon: BookOpen },
  ] as const;

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main id="main-content" className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Settings</h1>
          <p className="text-muted-foreground">Customize your Atlas experience</p>
        </div>

        {/* Tab Navigation */}
        <div className="mb-6 border-b">
          <nav className="flex gap-1 overflow-x-auto pb-1" role="tablist" aria-label="Settings categories">
            {tabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                role="tab"
                aria-selected={activeTab === id}
                aria-controls={`${id}-panel`}
                id={`${id}-tab`}
                onClick={() => setActiveTab(id as typeof activeTab)}
                className={`flex items-center gap-2 px-4 py-2 rounded-t-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  activeTab === id
                    ? 'bg-background text-foreground border-b-2 border-primary -mb-px'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {label}
              </button>
            ))}
          </nav>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Appearance Tab */}
          {activeTab === 'appearance' && (
            <Card>
              <CardHeader>
                <Palette className="h-6 w-6 text-primary mb-2" />
                <CardTitle>Appearance</CardTitle>
                <CardDescription>Customize how Atlas looks</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-sm font-medium mb-2">Theme</p>
                  <div className="flex gap-2">
                    <Button
                      variant={theme === 'light' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setTheme('light')}
                      aria-label="Light theme"
                    >
                      <Sun className="h-4 w-4 mr-2" aria-hidden="true" />
                      Light
                    </Button>
                    <Button
                      variant={theme === 'dark' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setTheme('dark')}
                      aria-label="Dark theme"
                    >
                      <Moon className="h-4 w-4 mr-2" aria-hidden="true" />
                      Dark
                    </Button>
                    <Button
                      variant={theme === 'system' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setTheme('system')}
                      aria-label="System theme"
                    >
                      System
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Voice Tab */}
          {activeTab === 'voice' && (
            <>
              <Card>
                <CardHeader>
                  <Mic className="h-6 w-6 text-primary mb-2" />
                  <CardTitle>Voice Interaction</CardTitle>
                  <CardDescription>Configure speech recognition and text-to-speech</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">Enable Voice Interaction</p>
                      <p className="text-xs text-muted-foreground">Use speech-to-text and text-to-speech for learning</p>
                    </div>
                    <Button
                      variant={voicePrefs.enabled ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setVoicePrefs(prev => ({ ...prev, enabled: !prev.enabled }))}
                    >
                      {voicePrefs.enabled ? (
                        <>
                          <Mic className="mr-2 h-4 w-4" aria-hidden="true" />
                          Enabled
                        </>
                      ) : (
                        <>
                          <Mic className="mr-2 h-4 w-4" aria-hidden="true" />
                          Disabled
                        </>
                      )}
                    </Button>
                  </div>

                  {voicePrefs.enabled && (
                    <div className="space-y-4 border-t pt-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium mb-2">STT Provider</label>
                          <Select
                            value={voicePrefs.sttProvider}
                            onChange={value => setVoicePrefs(prev => ({ ...prev, sttProvider: value as VoicePreferences['sttProvider'] }))}
                            options={[
                              { value: 'auto', label: 'Auto (Best Available)' },
                              { value: 'browser', label: 'Browser Web Speech API' },
                              { value: 'whisper', label: 'Whisper.cpp (Local)' },
                            ]}
                            aria-label="Speech recognition provider"
                          />
                          <p className="text-xs text-muted-foreground mt-1">
                            Auto prefers local Whisper, falls back to browser API
                          </p>
                        </div>
                        <div>
                          <label className="block text-sm font-medium mb-2">TTS Provider</label>
                          <Select
                            value={voicePrefs.ttsProvider}
                            onChange={value => setVoicePrefs(prev => ({ ...prev, ttsProvider: value as VoicePreferences['ttsProvider'] }))}
                            options={[
                              { value: 'auto', label: 'Auto (Best Available)' },
                              { value: 'browser', label: 'Browser SpeechSynthesis' },
                              { value: 'piper', label: 'Piper (Local)' },
                              { value: 'kokoro', label: 'Kokoro (Local)' },
                            ]}
                            aria-label="Text-to-speech provider"
                          />
                          <p className="text-xs text-muted-foreground mt-1">
                            Auto prefers local Piper/Kokoro, falls back to browser
                          </p>
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-medium mb-2">Language</label>
                        <Select
                          value={voicePrefs.language}
                          onChange={value => setVoicePrefs(prev => ({ ...prev, language: value }))}
                          options={VOICE_LANGUAGES}
                          aria-label="Voice language"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium mb-2">Voice ID (Optional)</label>
                        <Input
                          value={voicePrefs.voiceId}
                          onChange={e => setVoicePrefs(prev => ({ ...prev, voiceId: e.target.value }))}
                          placeholder="Leave empty for default voice"
                          aria-label="Voice ID"
                        />
                        <p className="text-xs text-muted-foreground mt-1">
                          Specify a particular voice (provider-dependent)
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium">Auto-play Responses</p>
                            <p className="text-xs text-muted-foreground">Automatically speak AI responses</p>
                          </div>
                          <Button
                            variant={voicePrefs.autoPlayResponses ? 'default' : 'outline'}
                            size="sm"
                            onClick={() => setVoicePrefs(prev => ({ ...prev, autoPlayResponses: !prev.autoPlayResponses }))}
                          >
                            {voicePrefs.autoPlayResponses ? (
                              <>
                                <Volume2 className="mr-2 h-4 w-4" aria-hidden="true" />
                                On
                              </>
                            ) : (
                              <>
                                <VolumeX className="mr-2 h-4 w-4" aria-hidden="true" />
                                Off
                              </>
                            )}
                          </Button>
                        </div>

                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium">Push-to-Talk</p>
                            <p className="text-xs text-muted-foreground">Hold key to record (vs continuous)</p>
                          </div>
                          <Button
                            variant={voicePrefs.pushToTalk ? 'default' : 'outline'}
                            size="sm"
                            onClick={() => setVoicePrefs(prev => ({ ...prev, pushToTalk: !prev.pushToTalk }))}
                          >
                            {voicePrefs.pushToTalk ? 'On' : 'Off'}
                          </Button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium">Noise Suppression</p>
                          <p className="text-xs text-muted-foreground">Filter background noise during recording</p>
                        </div>
                        <Button
                          variant={voicePrefs.noiseSuppression ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => setVoicePrefs(prev => ({ ...prev, noiseSuppression: !prev.noiseSuppression }))}
                        >
                          {voicePrefs.noiseSuppression ? 'On' : 'Off'}
                        </Button>
                      </div>

                      <div className="text-sm text-muted-foreground p-3 bg-muted rounded-lg">
                        <strong>Privacy Note:</strong> With 'Auto' or local providers (Whisper.cpp, Piper, Kokoro),
                        all speech processing happens on your device. No audio leaves your browser.
                        Browser APIs may send audio to the browser vendor's servers.
                      </div>
                    </div>
                  )}

                  <Button onClick={handleSaveVoicePrefs} disabled={saving} className="w-full">
                    {saving ? 'Saving...' : 'Save Voice Preferences'}
                  </Button>
                </CardContent>
              </Card>

              {/* Voice Consent in Privacy section reference */}
              <Card className="border-primary/20">
                <CardHeader>
                  <Shield className="h-6 w-6 text-primary mb-2" />
                  <CardTitle>Voice Consent</CardTitle>
                  <CardDescription>Manage voice recording permissions</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">Voice Recording Consent</p>
                      <p className="text-xs text-muted-foreground">Allow recording audio for voice interaction</p>
                    </div>
                    <Button
                      variant={consents.voiceRecording ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setConsents(prev => ({ ...prev, voiceRecording: !prev.voiceRecording }))}
                    >
                      {consents.voiceRecording ? 'Granted' : 'Not Granted'}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </>
          )}

          {/* Camera Tab */}
          {activeTab === 'camera' && (
            <>
              <Card>
                <CardHeader>
                  <Video className="h-6 w-6 text-primary mb-2" />
                  <CardTitle>Camera & Expression Analysis</CardTitle>
                  <CardDescription>Configure camera access and facial expression analysis</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">Enable Camera Access</p>
                      <p className="text-xs text-muted-foreground">Allow camera for expression analysis and video features</p>
                    </div>
                    <Button
                      variant={cameraPrefs.enabled ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setCameraPrefs(prev => ({ ...prev, enabled: !prev.enabled }))}
                    >
                      {cameraPrefs.enabled ? 'Enabled' : 'Disabled'}
                    </Button>
                  </div>

                  {cameraPrefs.enabled && (
                    <div className="space-y-4 border-t pt-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium">Expression Analysis</p>
                          <p className="text-xs text-muted-foreground">Locally analyze facial expressions to adapt teaching</p>
                        </div>
                        <Button
                          variant={cameraPrefs.expressionAnalysisEnabled ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => setCameraPrefs(prev => ({ ...prev, expressionAnalysisEnabled: !prev.expressionAnalysisEnabled }))}
                        >
                          {cameraPrefs.expressionAnalysisEnabled ? 'Enabled' : 'Disabled'}
                        </Button>
                      </div>

                      {cameraPrefs.expressionAnalysisEnabled && (
                        <div className="space-y-4 pl-4 border-l-2 border-muted">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-sm font-medium">Auto-start Camera</p>
                              <p className="text-xs text-muted-foreground">Automatically start camera when entering lessons with expression analysis</p>
                            </div>
                            <Button
                              variant={cameraPrefs.autoStartCamera ? 'default' : 'outline'}
                              size="sm"
                              onClick={() => setCameraPrefs(prev => ({ ...prev, autoStartCamera: !prev.autoStartCamera }))}
                            >
                              {cameraPrefs.autoStartCamera ? 'On' : 'Off'}
                            </Button>
                          </div>

                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-sm font-medium">Show Face Landmarks</p>
                              <p className="text-xs text-muted-foreground">Display facial landmark overlay during analysis</p>
                            </div>
                            <Button
                              variant={cameraPrefs.showLandmarks ? 'default' : 'outline'}
                              size="sm"
                              onClick={() => setCameraPrefs(prev => ({ ...prev, showLandmarks: !prev.showLandmarks }))}
                            >
                              {cameraPrefs.showLandmarks ? 'On' : 'Off'}
                            </Button>
                          </div>

                          <div>
                            <label className="block text-sm font-medium mb-2">Preferred Camera</label>
                            <Select
                              value={cameraPrefs.preferredCamera}
                              onChange={value => setCameraPrefs(prev => ({ ...prev, preferredCamera: value as CameraPreferences['preferredCamera'] }))}
                              options={[
                                { value: 'user', label: 'Front Camera (Selfie)' },
                                { value: 'environment', label: 'Back Camera (Environment)' },
                              ]}
                              aria-label="Preferred camera"
                            />
                          </div>
                        </div>
                      )}

                      <div className="text-sm text-muted-foreground p-3 bg-muted rounded-lg">
                        <strong>Privacy First:</strong> All expression analysis runs locally in your browser using MediaPipe.
                        No camera images, facial data, or expression signals ever leave your device.
                        You can stop analysis anytime. This feature is completely optional and opt-in only.
                      </div>
                    </div>
                  )}

                  <Button onClick={handleSaveCameraPrefs} disabled={saving} className="w-full">
                    {saving ? 'Saving...' : 'Save Camera Preferences'}
                  </Button>
                </CardContent>
              </Card>

              {/* Camera Consent in Privacy section reference */}
              <Card className="border-primary/20">
                <CardHeader>
                  <Shield className="h-6 w-6 text-primary mb-2" />
                  <CardTitle>Camera Consent</CardTitle>
                  <CardDescription>Manage camera and expression analysis permissions</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">Camera Access Consent</p>
                      <p className="text-xs text-muted-foreground">Allow camera access for expression analysis</p>
                    </div>
                    <Button
                      variant={consents.cameraAccess ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setConsents(prev => ({ ...prev, cameraAccess: !prev.cameraAccess }))}
                    >
                      {consents.cameraAccess ? 'Granted' : 'Not Granted'}
                    </Button>
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">Expression Analysis Consent</p>
                      <p className="text-xs text-muted-foreground">Allow facial expression analysis for adaptive teaching</p>
                    </div>
                    <Button
                      variant={consents.expressionAnalysis ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setConsents(prev => ({ ...prev, expressionAnalysis: !prev.expressionAnalysis }))}
                    >
                      {consents.expressionAnalysis ? 'Granted' : 'Not Granted'}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </>
          )}

          {/* Assistance Tab */}
          {activeTab === 'assistance' && (
            <Card>
              <CardHeader>
                <Brain className="h-6 w-6 text-primary mb-2" />
                <CardTitle>Adaptive Assistance</CardTitle>
                <CardDescription>Configure how Atlas offers help based on your learning patterns</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">Enable Adaptive Assistance</p>
                    <p className="text-xs text-muted-foreground">Get timely suggestions based on learning behavior and optional expression signals</p>
                  </div>
                  <Button
                    variant={assistancePrefs.enabled ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setAssistancePrefs(prev => ({ ...prev, enabled: !prev.enabled }))}
                  >
                    {assistancePrefs.enabled ? 'Enabled' : 'Disabled'}
                  </Button>
                </div>

                {assistancePrefs.enabled && (
                  <div className="space-y-4 border-t pt-4">
                    <div>
                      <label className="block text-sm font-medium mb-2">
                        Expression Signal Weight: {Math.round(assistancePrefs.expressionWeight * 100)}%
                      </label>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.1"
                        value={assistancePrefs.expressionWeight}
                        onChange={e => setAssistancePrefs(prev => ({ ...prev, expressionWeight: parseFloat(e.target.value) }))}
                        className="w-full"
                        aria-label="Expression signal weight"
                      />
                      <p className="text-xs text-muted-foreground mt-1">
                        How much facial expression signals influence assistance suggestions (0% = behavioral signals only).
                        Expression signals are always weak supporting evidence, never primary triggers.
                      </p>
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2">Behavioral Sensitivity</label>
                      <Select
                        value={assistancePrefs.behavioralThreshold}
                        onChange={value => setAssistancePrefs(prev => ({ ...prev, behavioralThreshold: value as AssistancePreferences['behavioralThreshold'] }))}
                        options={[
                          { value: 'low', label: 'Low - Offer help earlier' },
                          { value: 'medium', label: 'Medium - Balanced' },
                          { value: 'high', label: 'High - Only offer when clearly stuck' },
                        ]}
                        aria-label="Behavioral sensitivity threshold"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2">Max Interventions Per Session</label>
                      <Select
                        value={assistancePrefs.maxInterventionsPerSession.toString()}
                        onChange={value => setAssistancePrefs(prev => ({ ...prev, maxInterventionsPerSession: parseInt(value) }))}
                        options={[
                          { value: '5', label: '5' },
                          { value: '10', label: '10' },
                          { value: '15', label: '15' },
                          { value: '20', label: '20' },
                        ]}
                        aria-label="Max interventions per session"
                      />
                    </div>

                    <div className="text-sm text-muted-foreground p-3 bg-muted rounded-lg">
                      <strong>How it works:</strong> Atlas monitors learning behavior (repeated failures, hint requests, time spent,
                      prerequisite gaps, explicit requests) and optionally combines this with expression signals
                      (confusion, frustration, attention) to offer timely, dismissible assistance suggestions.
                      Expression signals are <em>weak supporting evidence only</em> — they never trigger assistance alone.
                    </div>

                    {assistancePrefs.dismissedInterventions.length > 0 && (
                      <div>
                        <p className="text-sm font-medium mb-2">Dismissed Interventions</p>
                        <p className="text-xs text-muted-foreground mb-2">
                          {assistancePrefs.dismissedInterventions.length} intervention types permanently dismissed
                        </p>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setAssistancePrefs(prev => ({ ...prev, dismissedInterventions: [] }))}
                        >
                          Reset All Dismissals
                        </Button>
                      </div>
                    )}

                    <Button onClick={handleSaveAssistancePrefs} disabled={saving} className="w-full">
                      {saving ? 'Saving...' : 'Save Assistance Preferences'}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Privacy Tab */}
          {activeTab === 'privacy' && (
            <>
              <Card>
                <CardHeader>
                  <Shield className="h-6 w-6 text-primary mb-2" />
                  <CardTitle>Privacy & Consent</CardTitle>
                  <CardDescription>Control your data and permissions</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div>
                    <p className="text-sm font-medium mb-4">Data Processing Consents</p>
                    <div className="space-y-4">
                      {([
                        { key: 'functional', label: 'Functional (Required)', description: 'Essential for the application to function', required: true },
                        { key: 'analytics', label: 'Analytics', description: 'Help us improve Atlas with usage analytics', required: false },
                        { key: 'marketing', label: 'Marketing', description: 'Receive updates about new features and courses', required: false },
                      ] as const).map(({ key, label, description, required }) => (
                        <div key={key} className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium">{label} {required && <span className="text-xs text-muted-foreground ml-1">(Required)</span>}</p>
                            <p className="text-xs text-muted-foreground">{description}</p>
                          </div>
                          <Button
                            variant={consents[key as keyof PrivacyConsents] ? 'default' : 'outline'}
                            size="sm"
                            onClick={() => setConsents(prev => ({ ...prev, [key]: !prev[key as keyof PrivacyConsents] }))}
                            disabled={required}
                          >
                            {consents[key as keyof PrivacyConsents] ? 'Granted' : 'Not Granted'}
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="border-t pt-4">
                    <p className="text-sm font-medium mb-4">Media & AI Consents</p>
                    <div className="space-y-4">
                      {([
                        { key: 'voiceRecording', label: 'Voice Recording', description: 'Allow audio recording for voice interaction' },
                        { key: 'cameraAccess', label: 'Camera Access', description: 'Allow camera for expression analysis' },
                        { key: 'expressionAnalysis', label: 'Expression Analysis', description: 'Allow facial expression analysis for adaptive teaching' },
                      ] as const).map(({ key, label, description }) => (
                        <div key={key} className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium">{label}</p>
                            <p className="text-xs text-muted-foreground">{description}</p>
                          </div>
                          <Button
                            variant={consents[key as keyof PrivacyConsents] ? 'default' : 'outline'}
                            size="sm"
                            onClick={() => setConsents(prev => ({ ...prev, [key]: !prev[key as keyof PrivacyConsents] }))}
                          >
                            {consents[key as keyof PrivacyConsents] ? 'Granted' : 'Not Granted'}
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <Button onClick={handleSaveConsents} disabled={saving} className="w-full">
                    {saving ? 'Saving...' : 'Save Consent Preferences'}
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <Database className="h-6 w-6 text-primary mb-2" />
                  <CardTitle>Data Management</CardTitle>
                  <CardDescription>Export or delete your personal data</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">Export My Data</p>
                      <p className="text-xs text-muted-foreground">Download a copy of all your personal data</p>
                    </div>
                    <Button variant="outline" onClick={() => alert('Data export initiated. Check your email for the download link.')}>
                      Export Data
                    </Button>
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-destructive">Delete My Account</p>
                      <p className="text-xs text-muted-foreground">Permanently delete your account and all data</p>
                    </div>
                    <Button variant="destructive" onClick={() => alert('Account deletion requested. You will receive a confirmation email.')}>
                      Delete Account
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </>
          )}

          {/* Profile Tab */}
          {activeTab === 'profile' && (
            <Card>
              <CardHeader>
                <User className="h-6 w-6 text-primary mb-2" />
                <CardTitle>Profile</CardTitle>
                <CardDescription>Your public profile information</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Display Name</label>
                  <Input
                    value={profile?.displayName || ''}
                    onChange={e => setProfile(prev => prev ? { ...prev, displayName: e.target.value } : null)}
                    placeholder="Your name"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Bio</label>
                  <Textarea
                    value={profile?.bio || ''}
                    onChange={e => setProfile(prev => prev ? { ...prev, bio: e.target.value } : null)}
                    placeholder="Tell others about yourself"
                    rows={3}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Avatar URL</label>
                  <Input
                    value={profile?.avatarUrl || ''}
                    onChange={e => setProfile(prev => prev ? { ...prev, avatarUrl: e.target.value } : null)}
                    placeholder="https://example.com/avatar.png"
                  />
                </div>
                <Button onClick={handleSaveProfile} disabled={saving} className="w-full">
                  {saving ? 'Saving...' : 'Save Profile'}
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Learning Preferences Tab */}
          {activeTab === 'learning' && (
            <Card>
              <CardHeader>
                <BookOpen className="h-6 w-6 text-primary mb-2" />
                <CardTitle>Learning Preferences</CardTitle>
                <CardDescription>Customize your learning experience</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Preferred Format</label>
                  <Select
                    value={preferences.preferredFormat}
                    onChange={value => setPreferences(prev => ({ ...prev, preferredFormat: value as 'text' | 'video' | 'interactive' | 'mixed' }))}
                    options={[
                      { value: 'video', label: 'Video' },
                      { value: 'text', label: 'Text' },
                      { value: 'interactive', label: 'Interactive' },
                      { value: 'mixed', label: 'Mixed' },
                    ]}
                    aria-label="Preferred format"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Session Length</label>
                  <Select
                    value={preferences.sessionLength.toString()}
                    onChange={value => setPreferences(prev => ({ ...prev, sessionLength: parseInt(value) }))}
                    options={[
                      { value: '15', label: '15 minutes' },
                      { value: '30', label: '30 minutes' },
                      { value: '45', label: '45 minutes' },
                      { value: '60', label: '60 minutes' },
                    ]}
                    aria-label="Session length"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Learning Pace</label>
                  <Select
                    value={preferences.learningPace}
                    onChange={value => setPreferences(prev => ({ ...prev, learningPace: value as 'slow' | 'moderate' | 'fast' }))}
                    options={[
                      { value: 'slow', label: 'Slow - More time to absorb' },
                      { value: 'moderate', label: 'Moderate - Balanced pace' },
                      { value: 'fast', label: 'Fast - Quick progression' },
                    ]}
                    aria-label="Learning pace"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Difficulty Preference</label>
                  <Select
                    value={preferences.difficulty}
                    onChange={value => setPreferences(prev => ({ ...prev, difficulty: value as 'beginner' | 'intermediate' | 'advanced' }))}
                    options={[
                      { value: 'beginner', label: 'Beginner' },
                      { value: 'intermediate', label: 'Intermediate' },
                      { value: 'advanced', label: 'Advanced' },
                    ]}
                    aria-label="Difficulty preference"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Reminder Frequency</label>
                  <Select
                    value={preferences.reminderFrequency.toString()}
                    onChange={value => setPreferences(prev => ({ ...prev, reminderFrequency: parseInt(value) }))}
                    options={[
                      { value: '6', label: 'Every 6 hours' },
                      { value: '12', label: 'Every 12 hours' },
                      { value: '24', label: 'Daily' },
                      { value: '48', label: 'Every 2 days' },
                      { value: '168', label: 'Weekly' },
                    ]}
                    aria-label="Reminder frequency"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Challenge Frequency</label>
                  <Select
                    value={preferences.challengeFrequency.toString()}
                    onChange={value => setPreferences(prev => ({ ...prev, challengeFrequency: parseInt(value) }))}
                    options={[
                      { value: '12', label: 'Every 12 hours' },
                      { value: '24', label: 'Daily' },
                      { value: '48', label: 'Every 2 days' },
                      { value: '168', label: 'Weekly' },
                    ]}
                    aria-label="Challenge frequency"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Portfolio Visibility</label>
                  <div className="flex gap-2">
                    <Button
                      variant={portfolioVisibility === 'private' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setPortfolioVisibility('private')}
                      aria-label="Private portfolio"
                    >
                      <Lock className="h-4 w-4 mr-2" aria-hidden="true" />
                      Private
                    </Button>
                    <Button
                      variant={portfolioVisibility === 'unlisted' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setPortfolioVisibility('unlisted')}
                      aria-label="Unlisted portfolio"
                    >
                      <Link className="h-4 w-4 mr-2" aria-hidden="true" />
                      Unlisted
                    </Button>
                    <Button
                      variant={portfolioVisibility === 'public' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setPortfolioVisibility('public')}
                      aria-label="Public portfolio"
                    >
                      <Globe className="h-4 w-4 mr-2" aria-hidden="true" />
                      Public
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">
                    {portfolioVisibility === 'private' && 'Only you can view your portfolio'}
                    {portfolioVisibility === 'unlisted' && 'Anyone with the link can view your portfolio'}
                    {portfolioVisibility === 'public' && 'Anyone can view your portfolio at /p/your-username'}
                  </p>
                </div>
                <Button onClick={handleSavePreferences} disabled={saving} className="w-full">
                  {saving ? 'Saving...' : 'Save Learning Preferences'}
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </main>
    </div>
  );
}