import { Award, BookOpen, Code, Database, ArrowRight, CheckCircle, Clock } from 'lucide-react';
import Link from 'next/link';
import { Suspense } from 'react';

import { Button } from '@/components/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/card';
import { Navigation } from '@/components/navigation';
import { createSupabaseServerClient } from '@/lib/server/supabase-server';

interface UserProfile {
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
}

interface LessonProgressItem {
  lesson_id: string;
  completed: boolean;
  start_time: string | null;
  end_time: string | null;
  time_spent: number;
  updated_at: string;
  lesson: Array<{
    id: string;
    title: string;
    slug: string;
    module: Array<{
      title: string;
      course: Array<{
        id: string;
        slug: string;
        name: string;
      }>;
    }>;
  }>;
}

interface CourseProgressItem {
  course_id: string;
  completed: boolean;
  progress: number;
  lesson_ids: string[];
  course: Array<{
    id: string;
    slug: string;
    name: string;
    description: string | null;
    path: Array<{
      slug: string;
      name: string;
      domain: Array<{
        slug: string;
        name: string;
      }>;
    }>;
  }>;
}

interface AchievementItem {
  category: string;
  earned_at: string;
  evidence: string | null;
}

interface NextLessonItem {
  id: string;
  title: string;
  slug: string;
  module: {
    title: string;
    course: Array<{
      id: string;
      slug: string;
      name: string;
      path: Array<{
        domain: Array<{
          slug: string;
        }>;
      }>;
    }>;
  };
}

async function getDashboardData() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  // Get user profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('display_name, avatar_url, bio')
    .eq('id', user.id)
    .single();

  // Get user's lesson progress (recent)
  const { data: lessonProgress } = await supabase
    .from('lesson_progress')
    .select(`
      lesson_id,
      completed,
      start_time,
      end_time,
      time_spent,
      updated_at,
      lesson:lessons!inner (
        id,
        title,
        slug,
        module:modules!inner (
          title,
          course:courses!inner (
            id,
            slug,
            name
          )
        )
      )
    `)
    .eq('user_id', user.id)
    .order('updated_at', { ascending: false })
    .limit(5);

  // Get course progress
  const { data: courseProgress } = await supabase
    .from('course_progress')
    .select(`
      course_id,
      completed,
      progress,
      lesson_ids,
      course:courses!inner (
        id,
        slug,
        name,
        description,
        path:learning_paths!inner (
          slug,
          name,
          domain:domains!inner (
            slug,
            name
          )
        )
      )
    `)
    .eq('user_id', user.id)
    .order('progress', { ascending: false });

  // Get achievements
  const { data: achievements } = await supabase
    .from('achievements')
    .select('category, earned_at, evidence')
    .eq('user_id', user.id)
    .order('earned_at', { ascending: false });

  // Get next lesson to continue (first incomplete lesson in highest progress course)
  let nextLesson: NextLessonItem | null = null;
  if (courseProgress && courseProgress.length > 0) {
    const inProgressCourse = courseProgress.find((cp: CourseProgressItem) => !cp.completed && cp.course);
    if (inProgressCourse) {
      const { data: nextLessonData } = await supabase
        .from('lessons')
        .select(`
          id,
          title,
          slug,
          module:modules!inner (
            title,
            course:courses!inner (
              id,
              slug,
              name,
              path:learning_paths!inner (
                domain:domains!inner (
                  slug
                )
              )
            )
          )
        `)
        .eq('module.course_id', inProgressCourse.course_id)
        .not('id', 'in', `(${inProgressCourse.lesson_ids?.join(',') || ''})`)
        .order('position')
        .limit(1)
        .single();

      nextLesson = nextLessonData as NextLessonItem | null;
    }
  }

  return {
    user,
    profile,
    recentActivity: lessonProgress || [],
    courseProgress: courseProgress || [],
    achievements: achievements || [],
    nextLesson,
  };
}

async function DashboardContent() {
  const data = await getDashboardData();

  if (!data) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <main className="container mx-auto px-4 py-8">
          <div className="text-center py-12">
            <Card>
              <CardContent className="py-12 text-center">
                <BookOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-medium mb-2">Sign in to view your dashboard</h3>
                <p className="text-muted-foreground mb-4">Your learning progress, achievements, and recommendations will appear here.</p>
                <Link href="/auth/signin">
                  <Button>Sign In</Button>
                </Link>
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    );
  }

  const { user, profile, recentActivity, courseProgress, achievements, nextLesson } = data;

  const displayName = profile?.display_name || user.email?.split('@')[0] || 'Learner';

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main id="main-content" className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Welcome back, {displayName}</h1>
          <p className="text-muted-foreground">Continue your engineering journey</p>
        </div>

        {/* Next Lesson / Continue Learning */}
        <section className="mb-8">
          <h2 className="text-xl font-bold mb-4">Continue Learning</h2>
          {nextLesson ? (
            <Card className="bg-muted/50">
              <CardHeader>
                <CardTitle>{nextLesson.module?.course?.[0]?.name || 'Course'}</CardTitle>
                <CardDescription>Next: {nextLesson.title}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium mb-2">{nextLesson.title}</p>
                    <div className="w-full bg-background rounded-full h-2.5 max-w-xs">
                      <div className="bg-primary h-2.5 rounded-full" style={{ width: '0%' }}></div>
                    </div>
                  </div>
                  <Link href={`/learning/${nextLesson.module?.course?.[0]?.path?.[0]?.domain?.[0]?.slug || ''}/${nextLesson.module?.course?.[0]?.slug}/${nextLesson.slug}`}>
                    <Button>
                      Continue
                      <ArrowRight className="h-4 w-4 ml-2" />
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ) : courseProgress.length > 0 ? (
            <Card className="bg-muted/50">
              <CardHeader>
                <CardTitle>{courseProgress[0]?.course?.[0]?.name || 'Course'}</CardTitle>
                <CardDescription>{courseProgress[0]?.progress || 0}% complete</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <div className="w-full bg-background rounded-full h-2.5 mb-2">
                      <div
                        className="bg-primary h-2.5 rounded-full transition-all duration-500"
                        style={{ width: `${courseProgress[0]?.progress || 0}%` }}
                      ></div>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {courseProgress[0]?.progress || 0}% complete
                    </p>
                  </div>
                  <Link href={`/learning/${courseProgress[0]?.course?.[0]?.path?.[0]?.domain?.[0]?.slug || ''}/${courseProgress[0]?.course?.[0]?.slug}`}>
                    <Button>Continue Course</Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="bg-muted/50">
              <CardHeader>
                <CardTitle>Start Your Journey</CardTitle>
                <CardDescription>Choose a learning path to begin</CardDescription>
              </CardHeader>
              <CardContent>
                <Link href="/learning">
                  <Button>Browse Learning Paths</Button>
                </Link>
              </CardContent>
            </Card>
          )}
        </section>

        {/* Quick Start */}
        <section className="mb-8">
          <h2 className="text-xl font-bold mb-4">Quick Start</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Link href="/playground">
              <Card className="hover:shadow-lg transition-shadow cursor-pointer">
                <CardHeader>
                  <Code className="h-8 w-8 text-primary mb-2" />
                  <CardTitle>Experiment</CardTitle>
                  <CardDescription>Try code in the browser lab</CardDescription>
                </CardHeader>
              </Card>
            </Link>
            <Link href="/challenges">
              <Card className="hover:shadow-lg transition-shadow cursor-pointer">
                <CardHeader>
                  <Award className="h-8 w-8 text-primary mb-2" />
                  <CardTitle>Challenges</CardTitle>
                  <CardDescription>Test your skills</CardDescription>
                </CardHeader>
              </Card>
            </Link>
            <Link href="/projects">
              <Card className="hover:shadow-lg transition-shadow cursor-pointer">
                <CardHeader>
                  <Database className="h-8 w-8 text-primary mb-2" />
                  <CardTitle>Projects</CardTitle>
                  <CardDescription>Build real applications</CardDescription>
                </CardHeader>
              </Card>
            </Link>
          </div>
        </section>

        {/* In-Progress Courses */}
        {courseProgress.length > 0 && (
          <section className="mb-8">
            <h2 className="text-xl font-bold mb-4">In Progress</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {courseProgress
                .filter((cp: any) => !cp.completed && cp.course?.[0])
                .slice(0, 6)
                .map((cp: any) => (
                  <Link
                    key={cp.course_id}
                    href={`/learning/${cp.course?.[0]?.path?.[0]?.domain?.[0]?.slug || ''}/${cp.course?.[0]?.slug}`}
                    className="block"
                  >
                    <Card className="hover:shadow-lg transition-shadow cursor-pointer h-full">
                      <CardHeader>
                        <div className="flex items-start justify-between">
                          <div>
                            <CardTitle className="text-lg">{cp.course?.[0]?.name}</CardTitle>
                            <CardDescription>{cp.course?.[0]?.path?.[0]?.domain?.[0]?.name}</CardDescription>
                          </div>
                          <span className="text-sm font-medium text-primary">{cp.progress}%</span>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="w-full bg-background rounded-full h-2.5 mb-2">
                          <div
                            className="bg-primary h-2.5 rounded-full transition-all duration-500"
                            style={{ width: `${cp.progress}%` }}
                          ></div>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {cp.lesson_ids?.length || 0} lessons
                        </p>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
            </div>
          </section>
        )}

        {/* Completed Courses */}
        {courseProgress.filter((cp: any) => cp.completed).length > 0 && (
          <section className="mb-8">
            <h2 className="text-xl font-bold mb-4">Completed</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {courseProgress
                .filter((cp: any) => cp.completed)
                .slice(0, 6)
                .map((cp: any) => (
                  <Link
                    key={cp.course_id}
                    href={`/learning/${cp.course?.[0]?.path?.[0]?.domain?.[0]?.slug || ''}/${cp.course?.[0]?.slug}`}
                    className="block"
                  >
                    <Card className="hover:shadow-lg transition-shadow cursor-pointer h-full border-green-500/20">
                      <CardHeader>
                        <div className="flex items-start justify-between">
                          <div>
                            <CardTitle className="text-lg flex items-center gap-2">
                              <CheckCircle className="h-5 w-5 text-green-500" />
                              {cp.course?.[0]?.name}
                            </CardTitle>
                            <CardDescription>{cp.course?.[0]?.path?.[0]?.domain?.[0]?.name}</CardDescription>
                          </div>
                          <span className="text-sm font-medium text-green-500">100%</span>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="w-full bg-background rounded-full h-2.5 mb-2">
                          <div className="bg-green-500 h-2.5 rounded-full" style={{ width: '100%' }}></div>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {cp.lesson_ids?.length || 0} lessons completed
                        </p>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
            </div>
          </section>
        )}

        {/* Recent Activity */}
        {recentActivity.length > 0 && (
          <section className="mb-8">
            <h2 className="text-xl font-bold mb-4">Recent Activity</h2>
            <Card>
              <CardContent className="pt-6">
                <ul className="space-y-3">
                  {recentActivity.map((item: any, idx: number) => (
                    <li key={idx} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                          item.completed ? 'bg-green-100 text-green-600' : 'bg-primary/10 text-primary'
                        }`}>
                          {item.completed ? (
                            <CheckCircle className="h-4 w-4" />
                          ) : (
                            <Clock className="h-4 w-4" />
                          )}
                        </div>
                        <div>
                          <p className="font-medium">{item.lesson?.[0]?.title}</p>
                          <p className="text-sm text-muted-foreground">
                            {item.lesson?.[0]?.module?.[0]?.course?.[0]?.name}
                            {item.completed ? ' • Completed' : ' • In Progress'}
                          </p>
                        </div>
                      </div>
                      <span className="text-sm text-muted-foreground">
                        {item.updated_at ? new Date(item.updated_at).toLocaleDateString() : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </section>
        )}

        {/* Achievements */}
        {achievements.length > 0 && (
          <section className="mb-8">
            <h2 className="text-xl font-bold mb-4">Your Achievements</h2>
            <Card>
              <CardContent className="pt-6">
                <div className="flex flex-wrap gap-4">
                  {achievements.map((achievement: any, idx: number) => {
                    const achievementEmojis: Record<string, string> = {
                      'first-program': '💻',
                      'first-bug-fixed': '🐛',
                      'first-api-created': '🔌',
                      'first-database-designed': '🗄️',
                      'first-project': '🚀',
                      'independent-project': '⭐',
                      'code-review': '👀',
                      'technical-explanation': '📝',
                      'advanced-challenge': '🏆',
                    };
                    return (
                      <div key={idx} className="text-center p-4 border rounded-lg">
                        <div className="text-2xl mb-2">{achievementEmojis[achievement.category] || '🏅'}</div>
                        <p className="font-medium text-sm capitalize">{achievement.category.replace(/-/g, ' ')}</p>
                        <p className="text-xs text-muted-foreground">
                          {achievement.earned_at ? new Date(achievement.earned_at).toLocaleDateString() : ''}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </section>
        )}

        {/* Empty state for achievements */}
        {!achievements.length && courseProgress.length === 0 && (
          <section>
            <Card className="text-center py-12">
              <CardContent>
                <Award className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-medium mb-2">No achievements yet</h3>
                <p className="text-muted-foreground mb-4">Complete lessons and courses to earn achievements!</p>
                <Link href="/learning">
                  <Button>Start Learning</Button>
                </Link>
              </CardContent>
            </Card>
          </section>
        )}
      </main>
    </div>
  );
}

export default async function DashboardPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-background">
        <Navigation />
        <main className="container mx-auto px-4 py-8">
          <div className="animate-pulse space-y-8">
            <div className="h-8 bg-muted rounded w-1/4"></div>
            <div className="h-40 bg-muted rounded"></div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="h-40 bg-muted rounded"></div>
              <div className="h-40 bg-muted rounded"></div>
              <div className="h-40 bg-muted rounded"></div>
            </div>
          </div>
        </main>
      </div>
    }>
      <DashboardContent />
    </Suspense>
  );
}