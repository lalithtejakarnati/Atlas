import { User, Github, Globe, Award, Code, Database, Terminal, BookOpen, Share2, Settings } from 'lucide-react';
import Link from 'next/link';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/card';
import { Button } from '@/components/button';
import { Navigation } from '@/components/navigation';

export default function PortfolioPage() {
  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="container mx-auto px-4 py-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold mb-2">Your App&apos;ssport</h1>
            <p className="text-muted-foreground">Showcase your engineering journey</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm">
              <Share2 className="h-4 w-4 mr-2" />
              Share
            </Button>
            <Link href="/settings">
              <Button variant="outline" size="sm">
                <Settings className="h-4 w-4 mr-2" />
                Edit
              </Button>
            </Link>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Profile Card */}
          <Card className="lg:col-span-1">
            <CardContent className="pt-6 text-center">
              <div className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <User className="h-12 w-12 text-primary" />
              </div>
              <h2 className="text-xl font-bold">Your Name</h2>
              <p className="text-muted-foreground text-sm mb-4">Aspiring Engineer</p>
              <p className="text-sm text-muted-foreground mb-4">
                Passionate about building technology through exploration, experimentation, and practical projects.
              </p>
              <div className="flex justify-center gap-2">
                <Button variant="outline" size="sm">
                  <Github className="h-4 w-4 mr-2" />
                  GitHub
                </Button>
                <Button variant="outline" size="sm">
                  <Globe className="h-4 w-4 mr-2" />
                  Website
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Technologies Explored */}
            <Card>
              <CardHeader>
                <CardTitle>Technologies Explored</CardTitle>
                <CardDescription>What you&apos;ve learned so far</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  <span className="px-3 py-1 bg-primary/10 text-primary rounded-full text-sm">HTML</span>
                  <span className="px-3 py-1 bg-primary/10 text-primary rounded-full text-sm">CSS</span>
                  <span className="px-3 py-1 bg-primary/10 text-primary rounded-full text-sm">JavaScript</span>
                  <span className="px-3 py-1 bg-primary/10 text-primary rounded-full text-sm">React</span>
                  <span className="px-3 py-1 bg-primary/10 text-primary rounded-full text-sm">TypeScript</span>
                  <span className="px-3 py-1 bg-primary/10 text-primary rounded-full text-sm">SQL</span>
                </div>
              </CardContent>
            </Card>

            {/* Projects Created */}
            <Card>
              <CardHeader>
                <CardTitle>Projects Created</CardTitle>
                <CardDescription>Real work you&apos;ve built</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <p className="font-medium">Personal App&apos;ssport Website</p>
                      <p className="text-sm text-muted-foreground">Frontend Engineering</p>
                    </div>
                    <Code className="h-5 w-5 text-primary" />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Competencies */}
            <Card>
              <CardHeader>
                <CardTitle>Demonstrated Competencies</CardTitle>
                <CardDescription>What you can do</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span>HTML & CSS</span>
                    <span className="text-xs px-2 py-1 rounded-full bg-green-500/10 text-green-500">Demonstrated</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>JavaScript</span>
                    <span className="text-xs px-2 py-1 rounded-full bg-blue-500/10 text-blue-500">Developing</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>API Design</span>
                    <span className="text-xs px-2 py-1 rounded-full bg-yellow-500/10 text-yellow-500">Needs Practice</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}