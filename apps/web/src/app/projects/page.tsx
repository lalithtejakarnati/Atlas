import Link from 'next/link';
import { Plus, Folder, Code, Database, Terminal } from 'lucide-react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/card';
import { Button } from '@/components/button';
import { Navigation } from '@/components/navigation';

const projects = [
  { id: '1', title: 'Personal Portfolio Website', domain: 'frontend', difficulty: 'beginner', status: 'in-progress', progress: 60 },
  { id: '2', title: 'Task Manager API', domain: 'backend', difficulty: 'intermediate', status: 'not-started', progress: 0 },
  { id: '3', title: 'E-commerce Database', domain: 'database', difficulty: 'intermediate', status: 'not-started', progress: 0 },
];

export default function ProjectsPage() {
  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="container mx-auto px-4 py-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold mb-2">Project Studio</h1>
            <p className="text-muted-foreground">Build real applications and demonstrate your skills</p>
          </div>
          <Link href="/workspace">
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              New Project
            </Button>
          </Link>
        </div>

        {/* Guided Projects */}
        <section className="mb-8">
          <h2 className="text-xl font-bold mb-4">Guided Projects</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {projects.map((project) => (
              <Card key={project.id} className="hover:shadow-lg transition-shadow">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    {project.domain === 'frontend' && <Code className="h-8 w-8 text-primary" />}
                    {project.domain === 'backend' && <Terminal className="h-8 w-8 text-primary" />}
                    {project.domain === 'database' && <Database className="h-8 w-8 text-primary" />}
                    <span className={`text-xs px-2 py-1 rounded-full ${
                      project.difficulty === 'beginner' ? 'bg-green-500/10 text-green-500' :
                      project.difficulty === 'intermediate' ? 'bg-yellow-500/10 text-yellow-500' :
                      'bg-red-500/10 text-red-500'
                    }`}>
                      {project.difficulty}
                    </span>
                  </div>
                  <CardTitle className="mt-2">{project.title}</CardTitle>
                  <CardDescription>Domain: {project.domain}</CardDescription>
                </CardHeader>
                <CardContent>
                  {project.progress > 0 ? (
                    <div>
                      <div className="w-full bg-background rounded-full h-2 mb-2">
                        <div className="bg-primary h-2 rounded-full" style={{ width: `${project.progress}%` }}></div>
                      </div>
                      <p className="text-sm text-muted-foreground">{project.progress}% complete</p>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">Not started</p>
                  )}
                  <div className="mt-4">
                    <Link href={`/projects/${project.id}`}>
                      <Button variant="outline" size="sm" className="w-full">
                        {project.progress > 0 ? 'Continue' : 'Start'}
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Free Build Projects */}
        <section>
          <h2 className="text-xl font-bold mb-4">Free Build Projects</h2>
          <Card className="border-dashed">
            <CardContent className="text-center py-12">
              <Folder className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="font-semibold mb-2">Create your own project</h3>
              <p className="text-muted-foreground mb-4">Build something from scratch without guided instructions</p>
              <Link href="/workspace">
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Start Free Build
                </Button>
              </Link>
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  );
}
