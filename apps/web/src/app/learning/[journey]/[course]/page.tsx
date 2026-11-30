import { ChevronRight, BookOpen, Clock, CheckCircle, PlayCircle, ArrowRight, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Button } from '@/components/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/card';
import { Navigation } from '@/components/navigation';
import { createSupabaseServerClient } from '@/lib/server/supabase-server';

interface CoursePageProps {
  params: Promise<{ journey: string; course: string }>;
}

async function getCourseData(journeySlug: string, courseSlug: string) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data: domain } = await supabase
    .from('domains')
    .select('id, name, slug')
    .eq('slug', journeySlug)
    .single();

  if (!domain) return null;

  const { data: path } = await supabase
    .from('learning_paths')
    .select('id, slug, name')
    .eq('domain_id', domain.id)
    .single();

  if (!path) return null;

  const { data: course } = await supabase
    .from('courses')
    .select(`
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
          slug,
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
    `)
    .eq('path_id', path.id)
    .eq('slug', courseSlug)
    .order('position', { foreignTable: 'modules.lessons' })
    .single();

  if (!course || (course as any).published === false) {
    return null;
  }

  return { domain, path, course: course as CourseWithModules | null };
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

interface CourseWithModules {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  modules: Array<{
    id: string;
    title: string;
    description: string | null;
    position: number;
    lessons: Array<{
      id: string;
      slug: string;
      title: string;
      description: string | null;
      position: number;
      content_blocks: Array<{
        id: string;
        type: string;
        title: string | null;
        content: string;
        position: number;
      }>;
    }>;
  }>;
}

interface LessonWithModule {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  position: number;
  content_blocks: Array<{
    id: string;
    type: string;
    title: string | null;
    content: string;
    position: number;
  }>;
  moduleId: string;
  moduleTitle: string;
  modulePosition: number;
}

function getAllLessons(course: CourseWithModules): LessonWithModule[] {
  return course.modules.flatMap((module) =>
    module.lessons.map((lesson) => ({
      ...lesson,
      moduleId: module.id,
      moduleTitle: module.title,
      modulePosition: module.position,
    }))
  ).sort((a: LessonWithModule, b: LessonWithModule) => {
    if (a.modulePosition !== b.modulePosition) {
      return a.modulePosition - b.modulePosition;
    }
    return a.position - b.position;
  });
}

export default async function CoursePage({ params }: CoursePageProps) {
  const { journey, course: courseSlug } = await params;
  const courseData = await getCourseData(journey, courseSlug);

  if (!courseData || !courseData.course) {
    notFound();
  }

  const { domain, path, course } = courseData;

  const allLessons = getAllLessons(course);
  const allLessonIds = allLessons.map(l => l.id);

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

  const totalLessons = allLessons.length;
  const completedLessons = userProgress.filter(p => p.completed).length;
  const courseProgress = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
            <Link href="/learning" className="hover:text-foreground">All Domains</Link>
            <ChevronRight className="h-4 w-4" />
            <Link href={`/learning/${journey}`} className="hover:text-foreground">{domain.name}</Link>
            <ChevronRight className="h-4 w-4" />
            <span className="text-foreground">{course.name}</span>
          </div>
          <h1 className="text-3xl font-bold mb-2">{course.name}</h1>
          <p className="text-muted-foreground max-w-2xl mb-4">{course.description}</p>

          {totalLessons > 0 && (
            <div className="flex items-center gap-4">
              <div className="w-64 bg-background rounded-full h-3">
                <div
                  className="bg-primary h-3 rounded-full transition-all duration-500"
                  style={{ width: `${courseProgress}%` }}
                ></div>
              </div>
              <span className="text-sm text-muted-foreground">
                {completedLessons} / {totalLessons} lessons ({courseProgress}%)
              </span>
            </div>
          )}
        </div>

        {course.modules.length === 0 ? (
          <div className="text-center py-12">
            <Card>
              <CardContent className="py-12 text-center">
                <BookOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-medium mb-2">No modules yet</h3>
                <p className="text-muted-foreground">Content is being prepared for this course.</p>
              </CardContent>
            </Card>
          </div>
        ) : (
          <div className="space-y-8">
            {course.modules.map((module) => (
              <section key={module.id}>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-xl font-bold">{module.title}</h2>
                    <p className="text-muted-foreground">{module.description}</p>
                  </div>
                  <span className="text-sm text-muted-foreground">
                    {module.lessons.length} lesson{module.lessons.length !== 1 ? 's' : ''}
                  </span>
                </div>

                <div className="space-y-2">
                  {module.lessons.map((lesson, index) => {
                    const isCompleted = progressMap.get(lesson.id);
                    const lessonIndex = allLessons.findIndex(l => l.id === lesson.id);
                    const prevLesson = lessonIndex > 0 ? allLessons[lessonIndex - 1] : null;
                    const nextLesson = lessonIndex < allLessons.length - 1 ? allLessons[lessonIndex + 1] : null;
                    const isFirstInCourse = lessonIndex === 0;
                    const isLastInCourse = lessonIndex === allLessons.length - 1;

                    return (
                      <Link
                        key={lesson.id}
                        href={`/learning/${journey}/${courseSlug}/${lesson.slug}`}
                        className="block"
                      >
                        <Card className="hover:shadow-md transition-shadow cursor-pointer flex items-center gap-4">
                          <div className="flex-shrink-0 w-10 h-10 flex items-center justify-center rounded-full bg-muted">
                            {isCompleted ? (
                              <CheckCircle className="h-5 w-5 text-green-500" />
                            ) : (
                              <span className="text-muted-foreground font-medium">{index + 1}</span>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium truncate">{lesson.title}</p>
                            <p className="text-sm text-muted-foreground truncate">{lesson.description}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            {!isCompleted && !isFirstInCourse && (
                              <Button
                                variant="ghost"
                                size="icon"
                                asChild
                              >
                                <Link href={`/learning/${journey}/${courseSlug}/${prevLesson?.slug}`}>
                                  <ArrowLeft className="h-4 w-4" />
                                </Link>
                              </Button>
                            )}
                            <Button variant="ghost" size="icon" asChild>
                              <Link href={`/learning/${journey}/${courseSlug}/${lesson.slug}`}>
                                <PlayCircle className="h-4 w-4" />
                              </Link>
                            </Button>
                            {!isCompleted && !isLastInCourse && (
                              <Button
                                variant="ghost"
                                size="icon"
                                asChild
                              >
                                <Link href={`/learning/${journey}/${courseSlug}/${nextLesson?.slug}`}>
                                  <ArrowRight className="h-4 w-4" />
                                </Link>
                              </Button>
                            )}
                            {isCompleted && (
                              <CheckCircle className="h-5 w-5 text-green-500" />
                            )}
                          </div>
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