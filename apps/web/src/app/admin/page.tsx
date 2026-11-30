import {
  Database,
  Users,
  BookOpen,
  Code,
  Settings,
  FileText,
  Video,
  Image,
  Shield,
  BarChart3,
  FolderKanban,
} from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/card';
import { Navigation } from '@/components/navigation';

export default function AdminPage() {
  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main id="main-content" className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Admin Studio</h1>
          <p className="text-muted-foreground">Manage content, users, and platform settings</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <Link href="/admin/content">
            <Card className="hover:shadow-lg transition-shadow cursor-pointer">
              <CardHeader>
                <FileText className="h-8 w-8 text-primary mb-2" />
                <CardTitle>Content Management</CardTitle>
                <CardDescription>Create and manage learning content</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-sm text-muted-foreground">
                  <p>• Create/edit lessons</p>
                  <p>• Manage content blocks</p>
                  <p>• Video and media management</p>
                  <p>• External resource registration</p>
                </div>
              </CardContent>
            </Card>
          </Link>

          <Link href="/admin/domains">
            <Card className="hover:shadow-lg transition-shadow cursor-pointer">
              <CardHeader>
                <Database className="h-8 w-8 text-primary mb-2" />
                <CardTitle>Domains & Technologies</CardTitle>
                <CardDescription>Manage engineering domains</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-sm text-muted-foreground">
                  <p>• Create/edit domains</p>
                  <p>• Add technologies</p>
                  <p>• Configure learning paths</p>
                </div>
              </CardContent>
            </Card>
          </Link>

          <Link href="/admin/users">
            <Card className="hover:shadow-lg transition-shadow cursor-pointer">
              <CardHeader>
                <Users className="h-8 w-8 text-primary mb-2" />
                <CardTitle>User Management</CardTitle>
                <CardDescription>Manage users and roles</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-sm text-muted-foreground">
                  <p>• View user profiles</p>
                  <p>• Assign roles</p>
                  <p>• Review progress</p>
                </div>
              </CardContent>
            </Card>
          </Link>

          <Link href="/admin/licensing">
            <Card className="hover:shadow-lg transition-shadow cursor-pointer">
              <CardHeader>
                <Shield className="h-8 w-8 text-primary mb-2" />
                <CardTitle>Licensing & Attribution</CardTitle>
                <CardDescription>Manage content licenses</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-sm text-muted-foreground">
                  <p>• Track content licenses</p>
                  <p>• Manage attributions</p>
                  <p>• Verify usage permissions</p>
                </div>
              </CardContent>
            </Card>
          </Link>

          <Link href="/admin/projects">
            <Card className="hover:shadow-lg transition-shadow cursor-pointer">
              <CardHeader>
                <FolderKanban className="h-8 w-8 text-primary mb-2" />
                <CardTitle>Projects & Portfolio</CardTitle>
                <CardDescription>Manage hands-on engineering projects</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-sm text-muted-foreground">
                  <p>• Create/edit projects</p>
                  <p>• Define milestones</p>
                  <p>• Review submissions</p>
                </div>
              </CardContent>
            </Card>
          </Link>

          <Link href="/admin/assessments">
            <Card className="hover:shadow-lg transition-shadow cursor-pointer">
              <CardHeader>
                <BarChart3 className="h-8 w-8 text-primary mb-2" />
                <CardTitle>Assessments</CardTitle>
                <CardDescription>Manage challenges and rubrics</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-sm text-muted-foreground">
                  <p>• Create challenges</p>
                  <p>• Configure rubrics</p>
                  <p>• Review submissions</p>
                </div>
              </CardContent>
            </Card>
          </Link>

          <Link href="/admin/settings">
            <Card className="hover:shadow-lg transition-shadow cursor-pointer">
              <CardHeader>
                <Settings className="h-8 w-8 text-primary mb-2" />
                <CardTitle>Platform Settings</CardTitle>
                <CardDescription>Configure platform settings</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-sm text-muted-foreground">
                  <p>• System configuration</p>
                  <p>• Email templates</p>
                  <p>• Feature flags</p>
                </div>
              </CardContent>
            </Card>
          </Link>
        </div>
      </main>
    </div>
  );
}
