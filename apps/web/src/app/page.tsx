import { Code, Database, BookOpen, GitBranch, LayoutDashboard, Terminal, Award, Users } from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/card';
import { Navigation } from '@/components/navigation';

export default function HomePage() {
  const domains = [
    { name: 'Frontend Engineering', slug: 'frontend', icon: Code, description: 'HTML, CSS, JavaScript, React, TypeScript, Next.js' },
    { name: 'Backend Engineering', slug: 'backend', icon: Terminal, description: 'Python, Node.js, APIs, FastAPI' },
    { name: 'Database Engineering', slug: 'database', icon: Database, description: 'SQL, PostgreSQL, MySQL, MongoDB' },
    { name: 'Full-Stack Engineering', slug: 'fullstack', icon: LayoutDashboard, description: 'Application architecture, integration, deployment' },
    { name: 'DevOps & Cloud', slug: 'devops', icon: GitBranch, description: 'Linux, Git, Docker, CI/CD, AWS, Azure' },
    { name: 'Data Engineering', slug: 'data-engineering', icon: Database, description: 'Python, SQL, ETL, data pipelines' },
    { name: 'AI & ML Engineering', slug: 'ai-ml', icon: Award, description: 'Machine learning, deep learning, LLM applications' },
    { name: 'Software Testing & QA', slug: 'testing-qa', icon: Users, description: 'Testing, automation, debugging, Playwright' },
  ];

  return (
    <div className="min-h-screen bg-background">
      <Navigation />

      <main id="main-content" className="min-h-screen">
        {/* Hero Section */}
        <section className="py-20 px-4 text-center" aria-labelledby="hero-heading">
          <div className="max-w-4xl mx-auto">
            <h1 id="hero-heading" className="text-4xl md:text-6xl font-bold mb-6">
              <span className="bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                Explore Technology, Experiment, Build, Grow
              </span>
            </h1>
            <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
              Atlas is a unified environment for learning engineering technologies,
              experimenting with code, completing practical challenges, and demonstrating real-world skills.
            </p>
            <div className="flex gap-4 justify-center mb-12">
              <Link href="/auth/signup">
                <Button size="lg">Get Started</Button>
              </Link>
              <Link href="/explore">
                <Button variant="outline" size="lg">Explore Technologies</Button>
              </Link>
            </div>
          </div>
        </section>

        {/* Philosophy Section */}
        <section className="py-20 px-4 bg-muted/50" aria-labelledby="philosophy-heading">
          <div className="max-w-4xl mx-auto text-center">
            <h2 id="philosophy-heading" className="text-3xl font-bold mb-8">Learn with Purpose</h2>
            <div className="grid md:grid-cols-5 gap-8 text-center">
              <div>
                <p className="font-semibold mb-2">Explore</p>
                <p className="text-sm text-muted-foreground">Discover technologies freely</p>
              </div>
              <div>
                <p className="font-semibold mb-2">Learn</p>
                <p className="text-sm text-muted-foreground">Mixed-format learning</p>
              </div>
              <div>
                <p className="font-semibold mb-2">Experiment</p>
                <p className="text-sm text-muted-foreground">Browser-based coding lab</p>
              </div>
              <div>
                <p className="font-semibold mb-2">Create</p>
                <p className="text-sm text-muted-foreground">Build real projects</p>
              </div>
              <div>
                <p className="font-semibold mb-2">Grow</p>
                <p className="text-sm text-muted-foreground">Demonstrate capability</p>
              </div>
            </div>
          </div>
        </section>

        {/* Engineering Domains */}
        <section className="py-20 px-4" aria-labelledby="domains-heading">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-12">
              <h2 id="domains-heading" className="text-3xl font-bold mb-4">Engineering Domains</h2>
              <p className="text-muted-foreground max-w-2xl mx-auto">
                Explore all eight engineering disciplines through hands-on learning
              </p>
            </div>
            <div className="grid md:grid-cols-4 gap-6">
              {domains.map((domain) => (
                <Link key={domain.slug} href={`/explore/${domain.slug}`}>
                  <Card className="hover:shadow-lg transition-shadow cursor-pointer">
                    <CardHeader>
                      <domain.icon className="h-8 w-8 text-primary mb-2" aria-hidden="true" />
                      <CardTitle>{domain.name}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <CardDescription>{domain.description}</CardDescription>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Quick Start */}
        <section className="py-20 px-4 bg-muted/50" aria-labelledby="quickstart-heading">
          <div className="max-w-4xl mx-auto text-center">
            <h2 id="quickstart-heading" className="text-3xl font-bold mb-6">Start Your Journey</h2>
            <p className="text-muted-foreground mb-8">
              Begin with guided learning paths in Frontend, Backend, or Database Engineering
            </p>
            <div className="grid md:grid-cols-3 gap-4">
              <Link href="/learning/frontend">
                <Button variant="outline" size="lg" className="w-full">Frontend Engineering</Button>
              </Link>
              <Link href="/learning/backend">
                <Button variant="outline" size="lg" className="w-full">Backend Engineering</Button>
              </Link>
              <Link href="/learning/database">
                <Button variant="outline" size="lg" className="w-full">Database Engineering</Button>
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
