"use client";

import { useState } from 'react';
import { Moon, Sun, Bell, Globe, Shield, User, Palette, Clock, BookOpen, Code, Database } from 'lucide-react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/card';
import { Button } from '@/components/button';
import { Navigation } from '@/components/navigation';

export default function SettingsPage() {
  const [theme, setTheme] = useState('system');
  const [notifications, setNotifications] = useState(true);
  const [portfolioVisibility, setPortfolioVisibility] = useState('private');

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Settings</h1>
          <p className="text-muted-foreground">Customize your Atlas experience</p>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Appearance */}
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
                  >
                    <Sun className="h-4 w-4 mr-2" />
                    Light
                  </Button>
                  <Button
                    variant={theme === 'dark' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setTheme('dark')}
                  >
                    <Moon className="h-4 w-4 mr-2" />
                    Dark
                  </Button>
                  <Button
                    variant={theme === 'system' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setTheme('system')}
                  >
                    System
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Notifications */}
          <Card>
            <CardHeader>
              <Bell className="h-6 w-6 text-primary mb-2" />
              <CardTitle>Notifications</CardTitle>
              <CardDescription>Manage how you receive updates</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Email Notifications</p>
                  <p className="text-xs text-muted-foreground">Receive updates via email</p>
                </div>
                <Button
                  variant={notifications ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setNotifications(!notifications)}
                >
                  {notifications ? 'On' : 'Off'}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Privacy */}
          <Card>
            <CardHeader>
              <Shield className="h-6 w-6 text-primary mb-2" />
              <CardTitle>Privacy</CardTitle>
              <CardDescription>Control who sees your work</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm font-medium mb-2">Portfolio Visibility</p>
                <div className="flex gap-2">
                  <Button
                    variant={portfolioVisibility === 'private' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setPortfolioVisibility('private')}
                  >
                    Private
                  </Button>
                  <Button
                    variant={portfolioVisibility === 'public' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setPortfolioVisibility('public')}
                  >
                    Public
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Learning Preferences */}
          <Card>
            <CardHeader>
              <BookOpen className="h-6 w-6 text-primary mb-2" />
              <CardTitle>Learning Preferences</CardTitle>
              <CardDescription>Customize your learning experience</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm font-medium mb-2">Preferred Format</p>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm">Video</Button>
                  <Button variant="outline" size="sm">Text</Button>
                  <Button variant="outline" size="sm">Interactive</Button>
                </div>
              </div>
              <div>
                <p className="text-sm font-medium mb-2">Session Length</p>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm">15 min</Button>
                  <Button variant="default" size="sm">30 min</Button>
                  <Button variant="outline" size="sm">60 min</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}