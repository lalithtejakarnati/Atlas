import { BookOpen, Code, Database, LayoutDashboard, GitBranch, Award, Users, Terminal } from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/card';
import { Navigation } from '@/components/navigation';

// Static domain data - will be populated from database in full implementation
const domains = [
  { name: 'Frontend Engineering', slug: 'frontend', icon: Code, description: 'HTML, CSS, JavaScript, React, TypeScript, Next.js', courses: 6, progress: 45, featured: true },
  { name: 'Backend Engineering', slug: 'backend', icon: Terminal, description: 'Python, Node.js, APIs, HTTP', courses: 6, progress: 0 },
  { name: 'Database Engineering', slug: 'database', icon: Database, description: 'SQL, PostgreSQL, Modeling, Operations', courses: 5, progress: 0 },
  { name: 'Full-Stack Engineering', slug: 'fullstack', icon: LayoutDashboard, description: 'Application architecture, integration, deployment', courses: 0, progress: 0 },
  { name: 'DevOps & Cloud', slug: 'devops', icon: GitBranch, description: 'Linux, Git, Docker, CI/CD, AWS, Azure', courses: 0, progress: 0 },
  { name: 'Data Engineering', slug: 'data-engineering', icon: Database, description: 'Python, SQL, ETL, data pipelines', courses: 0, progress: 0 },
  { name: 'AI & ML Engineering', slug: 'ai-ml', icon: Award, description: 'Machine learning, deep learning, LLM applications', courses: 0, progress: 0 },
  { name: 'Software Testing & QA', slug: 'testing-qa', icon: Users, description: 'Testing, automation, debugging, Playwright', courses: 0, progress: 0 },
];

export default function LearningPage() {
  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main id="main-content" className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Learning Academy</h1>
          <p className="text-muted-foreground">Choose a domain to start your learning journey</p>
        </div>

        {/* Featured Domain */}
        <div className="mb-8">
          <h2 className="text-xl font-bold mb-4">Featured Learning Path</h2>
          {domains.find(d => d.featured) && (
            <Card className="border-primary/20 bg-muted/30">
              <CardHeader>
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-primary rounded-lg">
                    <Code className="h-6 w-6 text-primary-foreground" />
                  </div>
                  <div>
                    <CardTitle>{domains.find(d => d.featured)?.name}</CardTitle>
                    <CardDescription>{domains.find(d => d.featured)?.description}</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex gap-4">
                  <Link href={`/learning/${domains.find(d => d.featured)?.slug}`}>
                    <Button>View Learning Path</Button>
                  </Link>
                  <Link href="/challenges">
                    <Button variant="outline">Try a Challenge</Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* All Domains Grid */}
        <h2 className="text-xl font-bold mb-4">All Learning Domains</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {domains.filter(d => !d.featured).map((domain) => (
            <Link key={domain.slug} href={`/learning/${domain.slug}`}>
              <Card className="hover:shadow-lg transition-shadow cursor-pointer h-full">
                <CardHeader>
                  <domain.icon className="h-10 w-10 text-primary mb-2" />
                  <CardTitle>{domain.name}</CardTitle>
                  <CardDescription>{domain.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground">{domain.courses} courses</p>
                    {domain.progress > 0 && (
                      <div>
                        <div className="w-full bg-background rounded-full h-2">
                          <div className="bg-primary h-2 rounded-full" style={{ width: `${domain.progress}%` }}></div>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">{domain.progress}% complete</p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
