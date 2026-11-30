import { Award, BookOpen, Code, Database, GitBranch, LayoutDashboard, Terminal, Users } from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/card';
import { Navigation } from '@/components/navigation';

const domains = [
  { name: 'Frontend Engineering', slug: 'frontend', icon: Code, description: 'HTML, CSS, JavaScript, React, TypeScript, Next.js', technologies: ['HTML', 'CSS', 'JavaScript', 'React', 'TypeScript', 'Next.js'] },
  { name: 'Backend Engineering', slug: 'backend', icon: Terminal, description: 'Python, Node.js, APIs, FastAPI', technologies: ['Python', 'Node.js', 'APIs', 'FastAPI'] },
  { name: 'Database Engineering', slug: 'database', icon: Database, description: 'SQL, PostgreSQL, MySQL, MongoDB', technologies: ['SQL', 'PostgreSQL', 'MySQL', 'MongoDB'] },
  { name: 'Full-Stack Engineering', slug: 'fullstack', icon: LayoutDashboard, description: 'Application architecture, integration, deployment', technologies: ['Architecture', 'Integration', 'Deployment'] },
  { name: 'DevOps & Cloud', slug: 'devops', icon: GitBranch, description: 'Linux, Git, Docker, CI/CD, AWS, Azure', technologies: ['Linux', 'Git', 'Docker', 'CI/CD', 'AWS', 'Azure'] },
  { name: 'Data Engineering', slug: 'data-engineering', icon: Database, description: 'Python, SQL, ETL, data pipelines', technologies: ['Python', 'SQL', 'ETL', 'Data Pipelines'] },
  { name: 'AI & ML Engineering', slug: 'ai-ml', icon: Award, description: 'Machine learning, deep learning, LLM applications', technologies: ['ML', 'Deep Learning', 'LLM'] },
  { name: 'Software Testing & QA', slug: 'testing-qa', icon: Users, description: 'Testing, automation, debugging, Playwright', technologies: ['Testing', 'Automation', 'Playwright'] },
];

export default function ExplorePage() {
  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main id="main-content" className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Explore Technologies</h1>
          <p className="text-muted-foreground">Discover engineering domains and technologies to learn</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {domains.map((domain) => (
            <Link key={domain.slug} href={`/explore/${domain.slug}`}>
              <Card className="hover:shadow-lg transition-shadow cursor-pointer h-full">
                <CardHeader>
                  <domain.icon className="h-10 w-10 text-primary mb-2" />
                  <CardTitle>{domain.name}</CardTitle>
                  <CardDescription>{domain.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {domain.technologies.map((tech) => (
                      <span key={tech} className="text-xs bg-muted px-2 py-1 rounded">
                        {tech}
                      </span>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>

        <div className="mt-12">
          <h2 className="text-xl font-bold mb-4">Popular Learning Paths</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Link href="/learning/frontend">
              <Button variant="outline" className="w-full justify-start">
                <Code className="h-4 w-4 mr-2" />
                Frontend Engineering
              </Button>
            </Link>
            <Link href="/learning/backend">
              <Button variant="outline" className="w-full justify-start">
                <Terminal className="h-4 w-4 mr-2" />
                Backend Engineering
              </Button>
            </Link>
            <Link href="/learning/database">
              <Button variant="outline" className="w-full justify-start">
                <Database className="h-4 w-4 mr-2" />
                Database Engineering
              </Button>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
