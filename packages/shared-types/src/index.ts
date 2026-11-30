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

// Project status types
export type ProjectStatus = 'draft' | 'published' | 'archived';

// Learner project status
export type LearnerProjectStatus =
  | 'not_started'
  | 'in_progress'
  | 'submitted'
  | 'under_review'
  | 'changes_requested'
  | 'approved'
  | 'completed'
  | 'abandoned';

// Project submission status
export type ProjectSubmissionStatus =
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'changes_requested'
  | 'approved'
  | 'rejected';

// Portfolio visibility
export type PortfolioVisibility = 'private' | 'public' | 'unlisted';

// Milestone requirement flag
export type MilestoneRequired = boolean;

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

// ============================================
// PHASE 8: PROJECTS & PORTFOLIO TYPES
// ============================================

// Project catalogue item (for listing)
export interface ProjectCatalogueItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  domain: EngineeringDomain;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  estimatedHours: number;
  technologies: string[];
  prerequisites: string[];
  published: boolean;
  status: ProjectStatus;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  // Learner-specific (populated when authenticated)
  learnerProgress?: LearnerProjectProgress;
}

// Full project detail (for project detail page)
export interface ProjectDetail extends ProjectCatalogueItem {
  learningObjectives: string[];
  requirements: string[];
  completionCriteria: string[];
  validationRules: ProjectValidationRules;
  starterFiles: ProjectStarterFile[];
  milestones: ProjectMilestone[];
}

// Project starter file
export interface ProjectStarterFile {
  path: string;
  content: string;
  language: ExecutionLanguage;
}

// Project validation rules
export interface ProjectValidationRules {
  requiredFiles?: string[];
  requiredFunctions?: string[];
  requiredPatterns?: string[];
  forbiddenPatterns?: string[];
  pythonSyntax?: boolean;
  sqlSyntax?: boolean;
  typescriptSyntax?: boolean;
  testsPass?: boolean;
  buildSucceeds?: boolean;
  customValidation?: Record<string, unknown>;
}

// Project milestone (definition)
export interface ProjectMilestone {
  id: string;
  projectId: string;
  title: string;
  description: string;
  requirements: string[];
  position: number;
  required: boolean;
  dueDate?: Date;
  createdAt: Date;
  updatedAt: Date;
  // Learner-specific (populated when authenticated)
  learnerStatus?: LearnerMilestoneStatus;
}

// Learner milestone status
export interface LearnerMilestoneStatus {
  milestoneId: string;
  userId: string;
  completed: boolean;
  completedAt?: Date;
  evidence?: string;
}

// Project validation result
export interface ProjectValidationResult {
  valid: boolean;
  checks: ValidationCheck[];
  summary: ValidationSummary;
}

// Individual validation check
export interface ValidationCheck {
  id: string;
  name: string;
  description: string;
  passed: boolean;
  details?: string;
  severity: 'error' | 'warning' | 'info';
}

// Validation summary
export interface ValidationSummary {
  total: number;
  passed: number;
  failed: number;
  warnings: number;
  errors: number;
}

// Learner project instance (user's workspace for a project)
export interface LearnerProject {
  id: string;
  userId: string;
  projectId: string;
  project?: ProjectCatalogueItem;
  status: LearnerProjectStatus;
  startedAt: Date;
  lastActivityAt: Date;
  completedAt?: Date;
  submittedAt?: Date;
  submissionCount: number;
  currentMilestoneId?: string;
  score?: number;
  evaluatorId?: string;
  evaluatedAt?: Date;
  evaluationNotes?: string;
  createdAt: Date;
  updatedAt: Date;
}

// Learner project progress summary
export interface LearnerProjectProgress {
  learnerProjectId: string;
  status: LearnerProjectStatus;
  milestonesCompleted: number;
  milestonesTotal: number;
  milestoneProgress: number; // percentage
  lastActivityAt: Date;
  submissionCount: number;
  latestSubmissionStatus?: ProjectSubmissionStatus;
}

// Project submission
export interface ProjectSubmission {
  id: string;
  learnerProjectId: string;
  userId: string;
  projectId: string;
  status: ProjectSubmissionStatus;
  submissionData: SubmissionData;
  githubUrl?: string;
  liveUrl?: string;
  notes?: string;
  submittedAt?: Date;
  reviewedAt?: Date;
  reviewerId?: string;
  reviewNotes?: string;
  score?: number;
  rubricScores: RubricScore[];
  createdAt: Date;
  updatedAt: Date;
}

// Submission data (file manifest, etc.)
export interface SubmissionData {
  files: SubmittedFile[];
  totalSizeBytes: number;
  fileCount: number;
  languages: string[];
  manifestVersion: number;
}

// Submitted file
export interface SubmittedFile {
  path: string;
  content: string;
  language: ExecutionLanguage;
  sizeBytes: number;
  hash: string;
}

// Rubric score for submission evaluation
export interface RubricScore {
  criterionId: string;
  criterionName: string;
  levelAchieved: string;
  score: number;
  maxScore: number;
  weight: number;
  evidence: string;
}

// Portfolio project (user's portfolio entry)
export interface PortfolioProject {
  id: string;
  userId: string;
  projectId?: string; // optional - for free-build projects
  learnerProjectId?: string; // reference to completed learner project
  title: string;
  slug: string;
  description: string;
  githubUrl?: string;
  liveUrl?: string;
  visibility: PortfolioVisibility;
  featured: boolean;
  displayOrder: number;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
  // Populated relations
  project?: ProjectCatalogueItem;
  learnerProject?: LearnerProject;
}

// Portfolio view (for public/private portfolio page)
export interface PortfolioView {
  userId: string;
  displayName: string;
  bio?: string;
  avatarUrl?: string;
  projects: PortfolioProject[];
  skills: PortfolioSkill[];
  visibility: PortfolioVisibility;
  updatedAt: Date;
}

// Portfolio skill (backed by competency evidence)
export interface PortfolioSkill {
  id: string;
  name: string;
  domain: EngineeringDomain;
  level: CompetencyLevel;
  evidenceCount: number;
  projects: string[]; // portfolio project IDs demonstrating this skill
  lastDemonstrated: Date;
}

// Project workspace file (for learner's project workspace)
export interface ProjectWorkspaceFile {
  id: string;
  learnerProjectId: string;
  userId: string;
  projectId: string;
  path: string;
  content: string;
  language: ExecutionLanguage;
  sizeBytes: number;
  createdAt: Date;
  updatedAt: Date;
}

// API response types
export interface ProjectListResponse {
  projects: ProjectCatalogueItem[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ProjectDetailResponse {
  project: ProjectDetail;
}

export interface LearnerProjectResponse {
  learnerProject: LearnerProject;
}

export interface ProjectValidationResponse {
  validation: ProjectValidationResult;
}

export interface ProjectSubmissionResponse {
  submission: ProjectSubmission;
}

export interface PortfolioResponse {
  portfolio: PortfolioView;
}

export interface PortfolioProjectResponse {
  portfolioProject: PortfolioProject;
}

// Request types
export interface CreateLearnerProjectRequest {
  projectId: string;
}

export interface UpdateLearnerProjectRequest {
  status?: LearnerProjectStatus;
  currentMilestoneId?: string;
}

export interface UpdateMilestoneRequest {
  completed: boolean;
  evidence?: string;
}

export interface ValidateProjectRequest {
  files: ProjectWorkspaceFile[];
}

export interface SubmitProjectRequest {
  learnerProjectId: string;
  files: ProjectWorkspaceFile[];
  githubUrl?: string;
  liveUrl?: string;
  notes?: string;
}

export interface CreatePortfolioProjectRequest {
  learnerProjectId?: string;
  projectId?: string;
  title: string;
  description: string;
  githubUrl?: string;
  liveUrl?: string;
  visibility?: PortfolioVisibility;
  tags?: string[];
}

export interface UpdatePortfolioProjectRequest {
  title?: string;
  description?: string;
  githubUrl?: string;
  liveUrl?: string;
  visibility?: PortfolioVisibility;
  featured?: boolean;
  displayOrder?: number;
  tags?: string[];
}

export interface UpdatePortfolioVisibilityRequest {
  visibility: PortfolioVisibility;
}