import { ChevronRight, BookOpen, Clock, CheckCircle } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Button } from '@/components/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/card';
import { Navigation } from '@/components/navigation';
import { createSupabaseServerClient } from '@/lib/server/supabase-server';

interface JourneyPageProps {
  params: Promise<{ journey: string }>;
}

async function getJourneyData(journeySlug: string) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data: domain } = await supabase
    .from('domains')
    .select('id, name, slug, description, icon')
    .eq('slug', journeySlug)
    .single();

  if (!domain) return null;

  const { data: paths } = await supabase
    .from('learning_paths')
    .select(`
      id,
      slug,
      name,
      description,
      courses:courses (
        id,
        slug,
        name,
        description,
        published,
        modules:modules (
          id,
          title,
          description,
          position,
          lessons:lessons (
            id,
            title,
            description,
            position,
            content_blocks:content_blocks (
              id,
              type,
              title,
              content,
              position
            )
          )
        )
      )
    `)
    .eq('domain_id', domain.id)
    .order('created_at');

  const filteredPaths = (paths || []).map((path: any) => ({
    ...path,
    courses: (path.courses || []).filter((c: any) => c.published !== false),
  }));

  return { domain, paths: filteredPaths };
}

async function getUserProgress(userId: string, lessonIds: string[]) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data: progress } = await supabase
    .from('lesson_progress')
    .select('lesson_id, completed')
    .eq('user_id', userId)
    .in('lesson_id', lessonIds);

  return progress || [];
}

export default async function JourneyPage({ params }: JourneyPageProps) {
  const { journey } = await params;
  const journeyData = await getJourneyData(journey);

  if (!journeyData) {
    notFound();
  }

  const { domain, paths } = journeyData;

  // Flatten all lesson IDs for progress check
  const allLessonIds = paths.flatMap((path: any) =>
    path.courses.flatMap((course: any) =>
      course.modules.flatMap((module: any) =>
        module.lessons.map((lesson: any) => lesson.id)
      )
    )
  );

  // Get user progress if authenticated
  const supabase = await createSupabaseServerClient();
  let userProgress: { lesson_id: string; completed: boolean }[] = [];
  if (supabase) {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      userProgress = await getUserProgress(user.id, allLessonIds);
    }
  }

  const progressMap = new Map(userProgress.map(p => [p.lesson_id, p.completed]));

  const totalLessons = allLessonIds.length;
  const completedLessons = userProgress.filter(p => p.completed).length;
  const overallProgress = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <Link href="/learning" className="text-sm text-muted-foreground hover:text-foreground mb-4 inline-block">
            ← All Learning Domains
          </Link>
          <h1 className="text-3xl font-bold mb-2">{domain.name}</h1>
          <p className="text-muted-foreground max-w-2xl">{domain.description}</p>

          {totalLessons > 0 && (
            <div className="mt-4 flex items-center gap-4">
              <div className="w-48 bg-background rounded-full h-3">
                <div
                  className="bg-primary h-3 rounded-full transition-all duration-500"
                  style={{ width: `${overallProgress}%` }}
                ></div>
              </div>
              <span className="text-sm text-muted-foreground">
                {completedLessons} / {totalLessons} lessons ({overallProgress}%)
              </span>
            </div>
          )}
        </div>

        {paths.length === 0 ? (
          <div className="text-center py-12">
            <Card>
              <CardContent className="py-12 text-center">
                <BookOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-medium mb-2">No learning paths yet</h3>
                <p className="text-muted-foreground">Content is being prepared for this domain.</p>
              </CardContent>
            </Card>
          </div>
        ) : (
          <div className="space-y-8">
            {paths.map((path: any) => (
              <section key={path.id}>
                <h2 className="text-xl font-bold mb-4">{path.name}</h2>
                <p className="text-muted-foreground mb-4">{path.description}</p>

                <div className="space-y-4">
                  {path.courses.map((course: any) => {
                    const courseLessonIds = course.modules.flatMap((m: any) =>
                      m.lessons.map((l: any) => l.id)
                    );
                    const courseCompleted = courseLessonIds.filter((id: any) => progressMap.get(id)).length;
                    const courseTotal = courseLessonIds.length;
                    const courseProgress = courseTotal > 0
                      ? Math.round((courseCompleted / courseTotal) * 100)
                      : 0;

                    return (
                      <Link
                        key={course.id}
                        href={`/learning/${journey}/${course.slug}`}
                        className="block"
                      >
                        <Card className="hover:shadow-lg transition-shadow cursor-pointer">
                          <CardHeader>
                            <div className="flex items-start justify-between gap-4">
                              <div className="flex-1">
                                <CardTitle>{course.name}</CardTitle>
                                <CardDescription>{course.description}</CardDescription>
                              </div>
                              {courseTotal > 0 && (
                                <div className="w-32 flex-shrink-0">
                                  <div className="w-full bg-background rounded-full h-2 mb-1">
                                    <div
                                      className="bg-primary h-2 rounded-full transition-all duration-500"
                                      style={{ width: `${courseProgress}%` }}
                                    ></div>
                                  </div>
                                  <p className="text-xs text-muted-foreground text-right">
                                    {courseCompleted} / {courseTotal} lessons
                                  </p>
                                </div>
                              )}
                            </div>
                          </CardHeader>
                          <CardContent>
                            <div className="flex flex-wrap gap-2">
                              {course.modules.slice(0, 3).map((module: any) => (
                                <span
                                  key={module.id}
                                  className="px-2 py-1 text-xs bg-muted rounded"
                                >
                                  {module.title}
                                </span>
                              ))}
                              {course.modules.length > 3 && (
                                <span className="px-2 py-1 text-xs text-muted-foreground">
                                  +{course.modules.length - 3} more
                                </span>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      </Link>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}