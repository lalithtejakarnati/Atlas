export const dynamic = 'force-dynamic';

import DOMPurify from 'isomorphic-dompurify';
import { ChevronRight, ArrowLeft, ArrowRight, CheckCircle, BookOpen, Code2, Video, Image, HelpCircle, FileText, Zap, Lock, Unlock } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { Button } from '@/components/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/card';
import { FeedbackTriggerProvider } from '@/components/feedback/FeedbackWidget';
import { Navigation } from '@/components/navigation';
import { analytics } from '@/lib/analytics';
import { createAdminClient } from '@/lib/server/supabase-admin';
import { createSupabaseServerClient } from '@/lib/server/supabase-server';

import { FeedbackWidgetWrapper } from './FeedbackWidgetWrapper';
import { InteractiveExerciseWrapper } from './InteractiveExerciseWrapper';
import { MarkCompleteButton } from './MarkCompleteButton';
import { PrerequisiteLockNotice } from './PrerequisiteLockNotice';

interface LessonPageProps {
  params: Promise<{ journey: string; course: string; lesson: string }>;
}

// Sanitize HTML content to prevent XSS
function sanitizeHtml(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      'p', 'br', 'strong', 'em', 'u', 's', 'code', 'pre', 'blockquote',
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      'ul', 'ol', 'li',
      'a', 'span', 'div',
      'table', 'thead', 'tbody', 'tr', 'th', 'td',
    ],
    ALLOWED_ATTR: ['href', 'target', 'rel', 'class', 'id'],
    ALLOW_DATA_ATTR: false,
  });
}

// Content block renderers
function renderContentBlock(block: any, lessonId: string, userId?: string, isLocked?: boolean) {
  console.log('[renderContentBlock] block:', block);
  console.log('[renderContentBlock] block.metadata:', block.metadata);

  const typeIcons: Record<string, any> = {
    video: Video,
    text: FileText,
    diagram: Image,
    'code-example': Code2,
    'interactive-exercise': Zap,
    'knowledge-check': HelpCircle,
    assignment: BookOpen,
  };

  const Icon = typeIcons[block.type] || FileText;

  switch (block.type) {
    case 'video':
      return (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Icon className="h-4 w-4" />
            <span>Video</span>
          </div>
          <div className="aspect-video bg-muted rounded-lg flex items-center justify-center">
            {block.content ? (
              <iframe
                src={block.content}
                className="w-full h-full rounded-lg"
                frameBorder="0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <div className="text-center text-muted-foreground">
                <Icon className="h-12 w-12 mx-auto mb-2" />
                <p>Video URL not configured</p>
              </div>
            )}
          </div>
        </div>
      );

    case 'text':
      return (
        <div className="prose prose-muted max-w-none">
          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-3">
            <Icon className="h-4 w-4" />
            <span>Reading</span>
          </div>
          <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(block.content) }} />
        </div>
      );

    case 'code-example':
      return (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Icon className="h-4 w-4" />
            <span>Code Example</span>
          </div>
          <pre className="bg-muted p-4 rounded-lg overflow-x-auto">
            <code className="text-sm">{block.content}</code>
          </pre>
        </div>
      );

    case 'interactive-exercise':
      return (
        <InteractiveExerciseWrapper
          block={block}
          lessonId={lessonId}
          userId={userId}
          isLocked={isLocked}
        />
      );

    case 'knowledge-check':
      return (
        <div className="space-y-3 border border-yellow-500/20 rounded-lg p-4 bg-yellow-500/5">
          <div className="flex items-center gap-2 text-sm">
            <Icon className="h-4 w-4 text-yellow-500" />
            <span className="font-medium text-yellow-600 dark:text-yellow-400">Knowledge Check</span>
          </div>
          <div className="prose prose-sm prose-muted max-w-none">
            <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(block.content) }} />
          </div>
        </div>
      );

    case 'assignment':
      return (
        <div className="space-y-3 border border-blue-500/20 rounded-lg p-4 bg-blue-500/5">
          <div className="flex items-center gap-2 text-sm">
            <Icon className="h-4 w-4 text-blue-500" />
            <span className="font-medium text-blue-600 dark:text-blue-400">Assignment</span>
          </div>
          <div className="prose prose-sm prose-muted max-w-none">
            <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(block.content) }} />
          </div>
        </div>
      );

    case 'diagram':
      return (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Icon className="h-4 w-4" />
            <span>Diagram</span>
          </div>
          <div className="bg-muted rounded-lg p-4 text-center">
            <pre className="text-sm overflow-x-auto">{block.content}</pre>
          </div>
        </div>
      );

    default:
      return (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Icon className="h-4 w-4" />
            <span>{block.type}</span>
          </div>
          <div className="prose prose-muted max-w-none">
            <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(block.content) }} />
          </div>
        </div>
      );
  }
}

interface LessonData {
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
    metadata?: {
      challenge_id?: string;
    };
  }>;
  module: Array<{
    id: string;
    title: string;
    position: number;
    course: Array<{
      id: string;
      slug: string;
      name: string;
      modules: Array<{
        id: string;
        title: string;
        position: number;
        lessons: Array<{
          id: string;
          slug: string;
          title: string;
          position: number;
        }>;
      }>;
    }>;
  }>;
}

interface PrerequisiteLesson {
  id: string;
  slug: string;
  title: string;
  position: number;
}

interface LessonPageData {
  domain: { id: string; name: string; slug: string };
  path: { id: string; slug: string; name: string };
  course: CourseData;
  lesson: LessonData;
  prerequisites: PrerequisiteLesson[];
}

interface CourseData {
  id: string;
  slug: string;
  name: string;
  modules: Array<{
    id: string;
    title: string;
    position: number;
    lessons: Array<{
      id: string;
      slug: string;
      title: string;
      position: number;
    }>;
  }>;
}

interface CourseModules {
  modules: Array<{
    id: string;
    title: string;
    position: number;
    lessons: Array<{
      id: string;
      slug: string;
      title: string;
      position: number;
    }>;
  }>;
}

async function getLessonData(journeySlug: string, courseSlug: string, lessonSlug: string) {
  // Use admin client to bypass RLS for lesson/content_blocks (requires published=true or service_role)
  const admin = await createAdminClient();

  const { data: domain } = await admin
    .from('domains')
    .select('id, name, slug')
    .eq('slug', journeySlug)
    .single();

  if (!domain) return null;

  const { data: path } = await admin
    .from('learning_paths')
    .select('id, slug, name')
    .eq('domain_id', domain.id)
    .single();

  if (!path) return null;

  const { data: course } = await admin
    .from('courses')
    .select('id, slug, name')
    .eq('path_id', path.id)
    .eq('slug', courseSlug)
    .single();

  if (!course) return null;

  const { data: lesson } = await admin
    .from('lessons')
    .select(`
      id,
      slug,
      title,
      description,
      position,
      published,
      content_blocks:content_blocks (
        id,
        type,
        title,
        content,
        position,
        metadata
      ),
      module:modules!inner (
        id,
        title,
        position,
        course:courses!inner (
          id,
          slug,
          name,
          modules:modules (
            id,
            title,
            position,
            lessons:lessons (
              id,
              slug,
              title,
              position
            )
          )
        )
      )
    `)
    .eq('slug', lessonSlug)
    .eq('module.course_id', course.id)
    .order('position', { foreignTable: 'content_blocks' })
    .single();

  // Fetch prerequisites for this lesson
  const { data: prerequisitesData } = await admin
    .from('lesson_prerequisites')
    .select(`
      prerequisite_lesson_id,
      prerequisite_lesson:lessons!lesson_prerequisites_prerequisite_lesson_id_fkey (
        id, slug, title, position
      )
    `)
    .eq('lesson_id', lesson?.id || '');

  const prerequisites = (prerequisitesData || []).map((p: any) => ({
    id: p.prerequisite_lesson?.id,
    slug: p.prerequisite_lesson?.slug,
    title: p.prerequisite_lesson?.title,
    position: p.prerequisite_lesson?.position,
  })).filter((p: any) => p.id);

  return { domain, path, course: course as CourseData, lesson: lesson as LessonData, prerequisites };
}

async function getUserProgress(userId: string, lessonId: string) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data: progress } = await supabase
    .from('lesson_progress')
    .select('completed, start_time, end_time, time_spent')
    .eq('user_id', userId)
    .eq('lesson_id', lessonId)
    .single();

  return progress;
}

async function getPrerequisiteCompletions(userId: string, prerequisiteIds: string[]): Promise<Set<string>> {
  if (prerequisiteIds.length === 0) return new Set<string>();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return new Set<string>();

  const { data: progress } = await supabase
    .from('lesson_progress')
    .select('lesson_id')
    .eq('user_id', userId)
    .eq('completed', true)
    .in('lesson_id', prerequisiteIds);

  return new Set<string>((progress || []).map((p: { lesson_id: string }) => p['lesson_id']));
}

function getPrerequisitesStatus(
  prerequisites: PrerequisiteLesson[],
  completedSet: Set<string>
): { completed: PrerequisiteLesson[]; incomplete: PrerequisiteLesson[] } {
  const completed: PrerequisiteLesson[] = [];
  const incomplete: PrerequisiteLesson[] = [];
  for (const p of prerequisites) {
    if (completedSet.has(p.id)) {
      completed.push(p);
    } else {
      incomplete.push(p);
    }
  }
  return { completed, incomplete };
}

async function getLessonPrerequisites(lessonId: string): Promise<PrerequisiteLesson[]> {
  // Use admin client to bypass RLS for lessons (requires published=true or service_role)
  const admin = await createAdminClient();

  const { data } = await admin
    .from('lesson_prerequisites')
    .select(`
      prerequisite_lesson_id,
      prerequisite_lesson:lessons!lesson_prerequisites_prerequisite_lesson_id_fkey (
        id, slug, title, position
      )
    `)
    .eq('lesson_id', lessonId);

  return ((data || []) as any[]).map((p: any) => ({
    id: p.prerequisite_lesson?.id,
    slug: p.prerequisite_lesson?.slug,
    title: p.prerequisite_lesson?.title,
    position: p.prerequisite_lesson?.position,
  })).filter((p: any) => p.id);
}

async function isLessonLockedForUser(
  userId: string,
  lessonId: string
): Promise<boolean> {
  const prerequisites = await getLessonPrerequisites(lessonId);
  if (prerequisites.length === 0) return false;

  const prerequisiteIds = prerequisites.map(p => p.id).filter(Boolean);
  const completedSet = await getPrerequisiteCompletions(userId, prerequisiteIds);
  return prerequisiteIds.some(id => !completedSet.has(id));
}

async function markLessonComplete(userId: string, lessonId: string) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: 'No database connection' };

  const { data, error } = await supabase
    .from('lesson_progress')
    .upsert({
      user_id: userId,
      lesson_id: lessonId,
      completed: true,
      start_time: new Date().toISOString(),
      end_time: new Date().toISOString(),
      time_spent: 0,
    })
    .select()
    .single();

  return { data, error };
}

interface LessonWithModule {
  id: string;
  slug: string;
  title: string;
  position: number;
  moduleId: string;
  moduleTitle: string;
  modulePosition: number;
}

function getAllLessonsFlat(course: CourseModules | undefined): LessonWithModule[] {
  if (!course) return [];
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

export default async function LessonPage({ params }: LessonPageProps) {
  const { journey, course: courseSlug, lesson: lessonSlug } = await params;
  console.log('[LessonPage] params:', { journey, courseSlug, lessonSlug });
  const lessonData = await getLessonData(journey, courseSlug, lessonSlug);

  console.log('[LessonPage] lessonData:', lessonData ? 'found' : 'not found');
  console.log('[LessonPage] journey:', journey, 'courseSlug:', courseSlug, 'lessonSlug:', lessonSlug);
  console.log('[LessonPage] lesson:', lessonData?.lesson?.title);
  if (!lessonData) {
    console.log('[LessonPage] notFound called');
    notFound();
  }

  const { domain, path, course, lesson, prerequisites } = lessonData as LessonPageData;
  const courseModules = lesson.module[0]?.course[0] as CourseModules | undefined;
  const allLessons = getAllLessonsFlat(courseModules);
  const currentLessonIndex = allLessons.findIndex(l => l.id === lesson.id);
  const prevLesson = currentLessonIndex > 0 ? allLessons[currentLessonIndex - 1] : null;
  const nextLesson = currentLessonIndex < allLessons.length - 1 ? allLessons[currentLessonIndex + 1] : null;
  const isFirstLesson = currentLessonIndex === 0;
  const isLastLesson = currentLessonIndex === allLessons.length - 1;

  // Get user progress if authenticated
  const supabase = await createSupabaseServerClient();
  let userProgress = null;
  let user = null;
  let prerequisiteStatus = { completed: [] as PrerequisiteLesson[], incomplete: [] as PrerequisiteLesson[] };
  if (supabase) {
    const { data: { user: authUser } } = await supabase.auth.getUser();
    user = authUser;
    if (user) {
      userProgress = await getUserProgress(user.id, lesson.id);
      const prerequisiteIds = prerequisites.map(p => p.id).filter(Boolean);
      const completedSet = await getPrerequisiteCompletions(user.id, prerequisiteIds);
      prerequisiteStatus = getPrerequisitesStatus(prerequisites, completedSet);
    } else if (prerequisites.length > 0) {
      prerequisiteStatus = {
        completed: [],
        incomplete: prerequisites,
      };
    }
  } else if (prerequisites.length > 0) {
    prerequisiteStatus = {
      completed: [],
      incomplete: prerequisites,
    };
  }

  const isCompleted = userProgress?.completed || false;
  const hasIncompletePrerequisites = prerequisiteStatus.incomplete.length > 0;

  // Server-side prerequisite gating: if prerequisites are incomplete, strip all content blocks
  // so no instructional content, code, knowledge checks, or exercises leak into server-rendered HTML or flight payload
  if (hasIncompletePrerequisites) {
    lesson.content_blocks = [];
  }

  return (
    <FeedbackTriggerProvider>
      <div className="min-h-screen bg-background">
        <Navigation />
        <main className="container mx-auto px-4 py-8">
        {/* Breadcrumb */}
        <div className="mb-6">
          <nav className="flex items-center gap-2 text-sm text-muted-foreground mb-2" aria-label="Breadcrumb">
            <Link href="/learning" className="hover:text-foreground">All Domains</Link>
            <ChevronRight className="h-4 w-4" />
            <Link href={`/learning/${journey}`} className="hover:text-foreground">{domain.name}</Link>
            <ChevronRight className="h-4 w-4" />
            <Link href={`/learning/${journey}/${courseSlug}`} className="hover:text-foreground">{course.name}</Link>
            <ChevronRight className="h-4 w-4" />
            <Link href={`/learning/${journey}/${courseSlug}/${lessonSlug}`} className="hover:text-foreground">
              {lesson.title}
            </Link>
          </nav>
        </div>

        {/* Lesson Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <span className="text-sm text-muted-foreground">
                {lesson.module[0]?.title} • Lesson {currentLessonIndex + 1} of {allLessons.length}
              </span>
              <h1 className="text-3xl font-bold mt-1">{lesson.title}</h1>
            </div>
            <div className="flex items-center gap-2">
              {user && (
                <MarkCompleteButton
                  lessonId={lesson.id}
                  isCompleted={isCompleted}
                  userId={user.id}
                  isLocked={hasIncompletePrerequisites}
                />
              )}
            </div>
          </div>

          {lesson.description && (
            <p className="text-muted-foreground max-w-3xl">{lesson.description}</p>
          )}
          {hasIncompletePrerequisites && (
            <PrerequisiteLockNotice
              prerequisites={prerequisites}
              completed={prerequisiteStatus.completed}
              incomplete={prerequisiteStatus.incomplete}
              journey={journey}
              courseSlug={courseSlug}
              currentLessonSlug={lessonSlug}
            />
          )}
        </div>

        {/* Lesson Content */}
        <div className="grid lg:grid-cols-4 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-3 space-y-6">
            {hasIncompletePrerequisites ? (
              <Card className="border-orange-500/30 bg-orange-500/5" data-testid="locked-lesson-content">
                <CardContent className="py-12 text-center">
                  <Lock className="h-12 w-12 text-orange-600 mx-auto mb-4" />
                  <h3 className="text-xl font-semibold mb-2 text-foreground">Content Locked</h3>
                  <p className="text-muted-foreground max-w-md mx-auto mb-6 text-sm">
                    This lesson contains protected instructional material. You must complete the required prerequisite lessons before this content can be unlocked.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    {prerequisiteStatus.incomplete.map((p) => (
                      <Button key={p.id} variant="outline" asChild size="sm">
                        <Link href={`/learning/${journey}/${courseSlug}/${p.slug}`}>
                          Go to: {p.title}
                        </Link>
                      </Button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ) : lesson.content_blocks.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <BookOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-medium mb-2">No content yet</h3>
                  <p className="text-muted-foreground">Content blocks are being prepared for this lesson.</p>
                </CardContent>
              </Card>
            ) : (
              <Suspense fallback={<div className="animate-pulse space-y-6"><div className="h-32 bg-muted rounded" /><div className="h-32 bg-muted rounded" /></div>}>
                {lesson.content_blocks.map((block, index) => (
                  <Card key={block.id}>
                    <CardContent className="pt-6">
                      <div className="space-y-4">
                        {block.title && (
                          <h3 className="text-lg font-medium">{block.title}</h3>
                        )}
                        {renderContentBlock(block, lesson.id, user?.id, hasIncompletePrerequisites)}
                      </div>
                    </CardContent>
                  </Card>
                ))}

                {/* Feedback Widget - appears after lesson content */}
                {user && !hasIncompletePrerequisites && lesson.content_blocks.length > 0 && (
                  <FeedbackWidgetWrapper
                    contextType="lesson"
                    contextId={lesson.id}
                  />
                )}
              </Suspense>
            )}

            {/* Navigation */}
            <div className="flex items-center justify-between pt-4 border-t">
              <Button
                variant="outline"
                size="sm"
                asChild
                disabled={isFirstLesson}
              >
                <Link href={prevLesson ? `/learning/${journey}/${courseSlug}/${prevLesson.slug}` : '#'}>
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Previous
                </Link>
              </Button>

              <div className="text-sm text-muted-foreground">
                Lesson {currentLessonIndex + 1} of {allLessons.length}
              </div>

              <Button
                variant="default"
                size="sm"
                asChild
                disabled={isLastLesson}
              >
                <Link href={nextLesson ? `/learning/${journey}/${courseSlug}/${nextLesson.slug}` : '#'}>
                  Next
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Link>
              </Button>
            </div>
          </div>

          {/* Sidebar - Course Outline */}
          <div className="hidden lg:block">
            <Card className="sticky top-24">
              <CardHeader>
                <CardTitle className="text-lg">{course.name}</CardTitle>
                <CardDescription>Course Progress</CardDescription>
              </CardHeader>
              <CardContent>
                <nav className="space-y-2 max-h-[60vh] overflow-y-auto">
                  {lesson.module[0]?.course[0]?.modules.map((module: any) => (
                    <div key={module.id} className="space-y-1">
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">
                        {module.title}
                      </p>
                      {module.lessons
                        .sort((a: { position: number }, b: { position: number }) => a.position - b.position)
                        .map((l: { id: string; slug: string; title: string; position: number }) => {
                          const lessonProgress = allLessons.find(al => al.id === l.id);
                          const completed = userProgress && userProgress.completed && lessonProgress?.id === lesson.id;
                          const isCurrent = l.id === lesson.id;
                          const isLocked = user && prerequisiteStatus.incomplete.some(p => p.id === l.id);

                          if (isLocked) {
                            return (
                              <div
                                key={l.id}
                                className="block px-3 py-2 rounded-md text-sm text-muted-foreground/50 opacity-60 cursor-not-allowed"
                                title="Complete prerequisite lessons to unlock"
                              >
                                <span className="flex items-center gap-2">
                                  <Lock className="h-4 w-4" />
                                  <span className="truncate">{l.title}</span>
                                </span>
                              </div>
                            );
                          }

                          return (
                            <Link
                              key={l.id}
                              href={`/learning/${journey}/${courseSlug}/${l.slug}`}
                              className={`block px-3 py-2 rounded-md text-sm transition-colors ${
                                isCurrent
                                  ? 'bg-primary text-primary-foreground font-medium'
                                  : completed
                                  ? 'text-green-600 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-900/20'
                                  : 'hover:bg-muted'
                              }`}
                            >
                              <span className="flex items-center gap-2">
                                {completed ? (
                                  <CheckCircle className="h-4 w-4" />
                                ) : (
                                  <span className="w-4 h-4 flex items-center justify-center text-xs text-muted-foreground">
                                    {allLessons.findIndex(al => al.id === l.id) + 1}
                                  </span>
                                )}
                                <span className="truncate">{l.title}</span>
                              </span>
                            </Link>
                          );
                        })}
                    </div>
                  ))}
                </nav>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  </FeedbackTriggerProvider>
);
}