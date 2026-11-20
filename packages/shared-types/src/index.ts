/**
 * Atlas Shared Types
 * Core type definitions used across the platform
 */

// User roles
export type UserRole = 'student' | 'instructor' | 'admin';

// Engineering domains
export type EngineeringDomain =
  | 'frontend'
  | 'backend'
  | 'fullstack'
  | 'database'
  | 'devops'
  | 'data-engineering'
  | 'ai-ml'
  | 'testing-qa';

// Learning path status
export type LearningPathStatus = 'available' | 'in-progress' | 'completed';

// Competency levels
export type CompetencyLevel = 'not-assessed' | 'needs-practice' | 'developing' | 'demonstrated';

// Content block types
export type ContentBlockType =
  | 'video'
  | 'text'
  | 'diagram'
  | 'code-example'
  | 'interactive-exercise'
  | 'knowledge-check'
  | 'assignment';

// Workspace execution language
export type ExecutionLanguage = 'javascript' | 'typescript' | 'python' | 'sql' | 'html' | 'css';

// Achievement categories
export type AchievementCategory =
  | 'first-program'
  | 'first-bug-fixed'
  | 'first-api-created'
  | 'first-database-designed'
  | 'first-project'
  | 'independent-project'
  | 'code-review'
  | 'technical-explanation'
  | 'advanced-challenge';

// Domain interface
export interface Domain {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  technologies: Technology[];
}

// Technology interface
export interface Technology {
  id: string;
  domain: EngineeringDomain;
  name: string;
  slug: string;
  description: string;
  icon: string;
  learningPathId?: string;
}

// Learning path interface
export interface LearningPath {
  id: string;
  domain: EngineeringDomain;
  name: string;
  slug: string;
  description: string;
  courses: Course[];
}

// Course interface
export interface Course {
  id: string;
  pathId: string;
  name: string;
  slug: string;
  description: string;
  modules: Module[];
}

// Module interface
export interface Module {
  id: string;
  courseId: string;
  title: string;
  description: string;
  lessons: Lesson[];
}

// Lesson interface
export interface Lesson {
  id: string;
  moduleId: string;
  title: string;
  description: string;
  blocks: ContentBlock[];
  progress: LessonProgress;
}

// Content block base interface
export interface ContentBlock {
  id: string;
  type: ContentBlockType;
  title?: string;
  content: string;
  metadata?: Record<string, unknown>;
}

// Lesson progress
export interface LessonProgress {
  completed: boolean;
  startTime?: Date;
  endTime?: Date;
  timeSpent: number; // seconds
}

// Course progress
export interface CourseProgress {
  courseId: string;
  completed: boolean;
  lessonIds: string[];
  progress: number; // percentage
}

// User profile
export interface UserProfile {
  id: string;
  userId: string;
  displayName: string;
  bio?: string;
  avatarUrl?: string;
  preferredLearningFormat: 'video' | 'text' | 'interactive' | 'mixed';
  sessionLength: number; // minutes
  learningPace: 'slow' | 'moderate' | 'fast';
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  preferredDomains: EngineeringDomain[];
  reminderFrequency: number; // hours
  challengeFrequency: number; // hours
  portfolioVisibility: 'private' | 'public';
}

// User learning preferences
export interface LearningPreferences {
  preferredFormat: 'video' | 'text' | 'interactive' | 'mixed';
  sessionLength: number;
  learningPace: 'slow' | 'moderate' | 'fast';
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  reminderFrequency: number;
  challengeFrequency: number;
}

// Achievement interface
export interface Achievement {
  id: string;
  userId: string;
  category: AchievementCategory;
  earnedAt: Date;
  evidence?: string;
}

// Project interface
export interface Project {
  id: string;
  title: string;
  description: string;
  domain: EngineeringDomain;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  learningObjectives: string[];
  requirements: string[];
  starterFiles?: WorkspaceFile[];
  milestones: Milestone[];
  assessmentRubric?: Rubric;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

// Workspace file interface
export interface WorkspaceFile {
  id: string;
  path: string;
  content: string;
  language: ExecutionLanguage;
}

// Milestone interface
export interface Milestone {
  id: string;
  projectId: string;
  title: string;
  description: string;
  requirements: string[];
  dueDate?: Date;
  completed: boolean;
}

// Rubric interface
export interface Rubric {
  id: string;
  projectId: string;
  criteria: RubricCriterion[];
}

// Rubric criterion interface
export interface RubricCriterion {
  id: string;
  name: string;
  description: string;
  weight: number;
}

// Assessment submission
export interface AssessmentSubmission {
  id: string;
  assessmentId: string;
  userId: string;
  answers: Record<string, unknown>;
  competency: CompetencyLevel;
  evidence?: string;
  submittedAt: Date;
  reviewed: boolean;
}

// Challenge interface
export interface Challenge {
  id: string;
  type: 'coding' | 'sql' | 'debugging' | 'quiz';
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  domain: EngineeringDomain;
  title: string;
  description: string;
  starterCode?: string;
  solution?: string;
  tests: ChallengeTest[];
}

// Challenge test
export interface ChallengeTest {
  id: string;
  description: string;
  input: unknown;
  expected: unknown;
}

// Competency record
export interface CompetencyRecord {
  userId: string;
  domain: EngineeringDomain;
  competency: CompetencyLevel;
  evidence: string[];
  lastUpdated: Date;
}