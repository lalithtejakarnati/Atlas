'use client';

import DOMPurify from 'isomorphic-dompurify';
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle, ChevronRight, Code2, FileText, HelpCircle, Image, Lock, Unlock, Video, Zap } from 'lucide-react';
import Link from 'next/link';
import { Suspense, useEffect } from 'react';

import { PersonalAITeacher } from '@/components/ai/PersonalAITeacher';
import { Button } from '@/components/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/card';
import { FeedbackWidget } from '@/components/feedback/FeedbackWidget';
import { Navigation } from '@/components/navigation';
import { analytics } from '@/lib/analytics';

import { InteractiveExerciseWrapper } from './InteractiveExerciseWrapper';
import { MarkCompleteButton } from './MarkCompleteButton';
import { PrerequisiteLockNotice } from './PrerequisiteLockNotice';

interface LessonPageClientProps {
  domain: { id: string; name: string; slug: string };
  path: { id: string; slug: string; name: string };
  course: CourseData;
  lesson: LessonData;
  prerequisites: PrerequisiteLesson[];
  journey: string;
  courseSlug: string;
  lessonSlug: string;
  user: any;
  userProgress: any;
  prerequisiteStatus: { completed: PrerequisiteLesson[]; incomplete: PrerequisiteLesson[] };
  allLessons: LessonWithModule[];
  currentLessonIndex: number;
  prevLesson: LessonWithModule | null;
  nextLesson: LessonWithModule | null;
  isFirstLesson: boolean;
  isLastLesson: boolean;
  hasIncompletePrerequisites: boolean;
  isCompleted: boolean;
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

interface LessonWithModule {
  id: string;
  slug: string;
  title: string;
  position: number;
  moduleId: string;
  moduleTitle: string;
  modulePosition: number;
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

export function LessonPageClient({
  domain,
  path,
  course,
  lesson,
  prerequisites,
  journey,
  courseSlug,
  lessonSlug,
  user,
  userProgress,
  prerequisiteStatus,
  allLessons,
  currentLessonIndex,
  prevLesson,
  nextLesson,
  isFirstLesson,
  isLastLesson,
  hasIncompletePrerequisites,
  isCompleted,
}: LessonPageClientProps) {
  // Handler for mark complete
  const handleMarkComplete = async (lessonId: string) => {
    const response = await fetch('/api/progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lesson_id: lessonId, completed: true }),
    });
    if (response.ok) {
      window.location.reload();
    }
  };

  // Analytics tracking for lesson events
  useEffect(() => {
    if (user) {
      analytics.trackLessonStarted(lesson.id, lesson.slug, journey, courseSlug);
    }
  }, [lesson.id, lesson.slug, journey, courseSlug, user]);

  useEffect(() => {
    if (user && isCompleted) {
      analytics.trackLessonCompleted(lesson.id, 0, true);
    }
  }, [isCompleted, lesson.id, user]);

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main id="main-content" className="container mx-auto px-4 py-8">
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
                  {/* Feedback Widget in Sidebar */}
                  <div className="mb-4 pb-4 border-b">
                    <FeedbackWidget
                      contextType="lesson"
                      contextId={lesson.id}
                      trigger="manual"
                    />
                  </div>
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

      {/* Personal AI Teacher */}
      {user && (
        <PersonalAITeacher
          lessonId={lesson.id}
          lessonTitle={lesson.title}
          lessonSlug={lessonSlug}
          journey={journey}
          courseSlug={courseSlug}
          userId={user.id}
          user={user}
          initialMode="teaching"
        />
      )}
    </div>
  );
}