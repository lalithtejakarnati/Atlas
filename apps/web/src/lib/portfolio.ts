/**
 * Phase 8: Projects & Portfolio
 * Pure business logic for portfolio management
 * Extracted for testability
 */

export type PortfolioVisibility = 'private' | 'public' | 'unlisted';

export interface PortfolioProject {
  id: string;
  userId: string;
  projectId?: string;
  learnerProjectId?: string;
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
}

/**
 * Generates a URL-friendly slug from a title
 * - Converts to lowercase
 * - Replaces non-alphanumeric characters with hyphens
 * - Removes leading/trailing hyphens
 * - Limits to 100 characters
 */
export function generateSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .substring(0, 100);
}

/**
 * Validates portfolio visibility value
 */
export function isValidVisibility(visibility: string): visibility is PortfolioVisibility {
  return ['private', 'public', 'unlisted'].includes(visibility);
}

/**
 * Calculates the next display order for a new portfolio project
 */
export function getNextDisplayOrder(existingProjects: PortfolioProject[]): number {
  if (existingProjects.length === 0) return 1;
  const maxOrder = Math.max(...existingProjects.map(p => p.displayOrder));
  return maxOrder + 1;
}

/**
 * Checks if a slug is unique for a user's portfolio
 */
export function isSlugUnique(
  slug: string,
  existingProjects: PortfolioProject[],
  excludeId?: string
): boolean {
  return !existingProjects.some(
    p => p.slug === slug && p.id !== excludeId
  );
}

/**
 * Determines if a learner project can be added to portfolio
 */
export function canAddToPortfolio(
  learnerProjectStatus: string
): { canAdd: boolean; reason?: string } {
  if (learnerProjectStatus !== 'completed' && learnerProjectStatus !== 'approved') {
    return {
      canAdd: false,
      reason: 'Can only add completed or approved projects to portfolio',
    };
  }
  return { canAdd: true };
}

/**
 * Reorders portfolio projects by display order
 * Returns a new array with updated display orders
 */
export function reorderPortfolioProjects(
  projects: PortfolioProject[],
  projectId: string,
  newIndex: number
): PortfolioProject[] {
  const projectIndex = projects.findIndex(p => p.id === projectId);
  if (projectIndex === -1) return projects;

  const newProjects = [...projects];
  const [movedProject] = newProjects.splice(projectIndex, 1);
  newProjects.splice(newIndex, 0, movedProject);

  // Update display orders
  return newProjects.map((p, index) => ({
    ...p,
    displayOrder: index + 1,
  }));
}

/**
 * Toggles featured status of a portfolio project
 */
export function toggleFeatured(
  projects: PortfolioProject[],
  projectId: string
): PortfolioProject[] {
  return projects.map(p =>
    p.id === projectId ? { ...p, featured: !p.featured } : p
  );
}

/**
 * Validates portfolio project creation data
 */
export function validatePortfolioProjectCreate(data: {
  title?: string;
  description?: string;
  learnerProjectId?: string;
  projectId?: string;
}): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!data.title || data.title.trim().length === 0) {
    errors.push('Title is required');
  }

  if (!data.description || data.description.trim().length === 0) {
    errors.push('Description is required');
  }

  if (!data.learnerProjectId && !data.projectId) {
    errors.push('Either learnerProjectId or projectId is required');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Validates portfolio project update data
 */
export function validatePortfolioProjectUpdate(data: {
  title?: string;
  description?: string;
  githubUrl?: string;
  liveUrl?: string;
  visibility?: string;
  featured?: boolean;
  displayOrder?: number;
  tags?: string[];
}): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (data.title !== undefined && (!data.title || data.title.trim().length === 0)) {
    errors.push('Title cannot be empty');
  }

  if (data.visibility !== undefined && !isValidVisibility(data.visibility)) {
    errors.push('Invalid visibility value');
  }

  if (data.displayOrder !== undefined && (data.displayOrder < 1 || !Number.isInteger(data.displayOrder))) {
    errors.push('Display order must be a positive integer');
  }

  if (data.tags !== undefined && !Array.isArray(data.tags)) {
    errors.push('Tags must be an array');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}