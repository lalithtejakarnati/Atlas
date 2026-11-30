/**
 * Phase 8: Projects & Portfolio
 * Unit tests for portfolio logic
 */

import { describe, it, expect } from 'vitest';

import type { PortfolioProject, PortfolioVisibility } from '@/lib/portfolio';
import {
  generateSlug,
  isValidVisibility,
  getNextDisplayOrder,
  isSlugUnique,
  canAddToPortfolio,
  reorderPortfolioProjects,
  toggleFeatured,
  validatePortfolioProjectCreate,
  validatePortfolioProjectUpdate,
} from '@/lib/portfolio';

const createMockProject = (overrides: Partial<PortfolioProject> = {}): PortfolioProject => ({
  id: 'pp-1',
  userId: 'user-1',
  projectId: 'proj-1',
  learnerProjectId: 'lp-1',
  title: 'Test Project',
  slug: 'test-project',
  description: 'A test project',
  githubUrl: null,
  liveUrl: null,
  visibility: 'public' as PortfolioVisibility,
  featured: false,
  displayOrder: 1,
  tags: [],
  createdAt: new Date('2024-01-01T00:00:00Z'),
  updatedAt: new Date('2024-01-01T00:00:00Z'),
  ...overrides,
});

describe('generateSlug', () => {
  it('generates slug from title', () => {
    expect(generateSlug('My Project')).toBe('my-project');
    expect(generateSlug('Hello World')).toBe('hello-world');
  });

  it('handles special characters', () => {
    expect(generateSlug('Project @#$%')).toBe('project');
    expect(generateSlug('Test 123')).toBe('test-123');
  });

  it('handles multiple spaces', () => {
    expect(generateSlug('Test   Project')).toBe('test-project');
  });

  it('truncates long slugs', () => {
    const longTitle = 'A'.repeat(100);
    const slug = generateSlug(longTitle);
    expect(slug.length).toBeLessThanOrEqual(100);
  });
});

describe('isValidVisibility', () => {
  it('accepts valid visibility values', () => {
    expect(isValidVisibility('public')).toBe(true);
    expect(isValidVisibility('private')).toBe(true);
    expect(isValidVisibility('unlisted')).toBe(true);
  });

  it('rejects invalid visibility values', () => {
    expect(isValidVisibility('invalid')).toBe(false);
    expect(isValidVisibility('')).toBe(false);
    expect(isValidVisibility(null as any)).toBe(false);
  });
});

describe('getNextDisplayOrder', () => {
  it('returns 1 for empty array', () => {
    expect(getNextDisplayOrder([])).toBe(1);
  });

  it('returns max + 1 for existing projects', () => {
    const projects = [
      createMockProject({ displayOrder: 1 }),
      createMockProject({ displayOrder: 3 }),
      createMockProject({ displayOrder: 2 }),
    ];
    expect(getNextDisplayOrder(projects)).toBe(4);
  });

  it('handles zero displayOrder', () => {
    const projects = [
      createMockProject({ displayOrder: 1 }),
      createMockProject({ displayOrder: 0 }),
    ];
    expect(getNextDisplayOrder(projects)).toBe(2);
  });
});

describe('isSlugUnique', () => {
  it('returns true for unique slug', () => {
    const projects = [createMockProject({ slug: 'existing' })];
    expect(isSlugUnique('new-slug', projects)).toBe(true);
  });

  it('returns false for duplicate slug', () => {
    const projects = [createMockProject({ slug: 'existing' })];
    expect(isSlugUnique('existing', projects)).toBe(false);
  });

  it('ignores project with same id when checking', () => {
    const projects = [createMockProject({ id: 'pp-1', slug: 'existing' })];
    expect(isSlugUnique('existing', projects, 'pp-1')).toBe(true);
  });
});

describe('canAddToPortfolio', () => {
  it('returns true for completed learner project', () => {
    const result = canAddToPortfolio('completed');
    expect(result.canAdd).toBe(true);
  });

  it('returns true for approved learner project', () => {
    const result = canAddToPortfolio('approved');
    expect(result.canAdd).toBe(true);
  });

  it('returns false for non-completed learner project', () => {
    const result = canAddToPortfolio('in_progress');
    expect(result.canAdd).toBe(false);
    expect(result.reason).toBe('Can only add completed or approved projects to portfolio');
  });
});

describe('reorderPortfolioProjects', () => {
  it('reorders projects correctly (move to index 1)', () => {
    const projects = [
      createMockProject({ id: 'pp-1', displayOrder: 1 }),
      createMockProject({ id: 'pp-2', displayOrder: 2 }),
      createMockProject({ id: 'pp-3', displayOrder: 3 }),
    ];

    // Move pp-3 to index 1 (second position)
    const reordered = reorderPortfolioProjects(projects, 'pp-3', 1);
    expect(reordered[0].id).toBe('pp-1');
    expect(reordered[0].displayOrder).toBe(1);
    expect(reordered[1].id).toBe('pp-3');
    expect(reordered[1].displayOrder).toBe(2);
    expect(reordered[2].id).toBe('pp-2');
    expect(reordered[2].displayOrder).toBe(3);
  });

  it('handles move to end (index 3)', () => {
    const projects = [
      createMockProject({ id: 'pp-1', displayOrder: 1 }),
      createMockProject({ id: 'pp-2', displayOrder: 2 }),
      createMockProject({ id: 'pp-3', displayOrder: 3 }),
    ];

    // Move pp-1 to index 3 (end)
    const reordered = reorderPortfolioProjects(projects, 'pp-1', 3);
    expect(reordered[0].id).toBe('pp-2');
    expect(reordered[0].displayOrder).toBe(1);
    expect(reordered[1].id).toBe('pp-3');
    expect(reordered[1].displayOrder).toBe(2);
    expect(reordered[2].id).toBe('pp-1');
    expect(reordered[2].displayOrder).toBe(3);
  });
});

describe('toggleFeatured', () => {
  it('toggles featured status', () => {
    const projects = [createMockProject({ id: 'pp-1', featured: false })];
    const toggled = toggleFeatured(projects, 'pp-1');
    expect(toggled[0].featured).toBe(true);
  });

  it('toggles from true to false', () => {
    const projects = [createMockProject({ id: 'pp-1', featured: true })];
    const toggled = toggleFeatured(projects, 'pp-1');
    expect(toggled[0].featured).toBe(false);
  });

  it('only affects the target project', () => {
    const projects = [
      createMockProject({ id: 'pp-1', featured: true }),
      createMockProject({ id: 'pp-2', featured: false }),
    ];
    const toggled = toggleFeatured(projects, 'pp-2');
    expect(toggled[0].featured).toBe(true); // unchanged
    expect(toggled[1].featured).toBe(true); // toggled
  });
});

describe('validatePortfolioProjectCreate', () => {
  it('passes for valid input', () => {
    const result = validatePortfolioProjectCreate({
      title: 'Test',
      description: 'Test description',
      learnerProjectId: 'lp-1',
    });
    expect(result.valid).toBe(true);
  });

  it('fails when title missing', () => {
    const result = validatePortfolioProjectCreate({
      description: 'Test description',
      learnerProjectId: 'lp-1',
    });
    expect(result.valid).toBe(false);
    expect(result.errors).toContain('Title is required');
  });

  it('fails when description missing', () => {
    const result = validatePortfolioProjectCreate({
      title: 'Test',
      learnerProjectId: 'lp-1',
    });
    expect(result.valid).toBe(false);
    expect(result.errors).toContain('Description is required');
  });

  it('fails when neither learnerProjectId nor projectId provided', () => {
    const result = validatePortfolioProjectCreate({
      title: 'Test',
      description: 'Test description',
    });
    expect(result.valid).toBe(false);
    expect(result.errors).toContain('Either learnerProjectId or projectId is required');
  });

  it('passes with projectId instead of learnerProjectId', () => {
    const result = validatePortfolioProjectCreate({
      title: 'Test',
      description: 'Test description',
      projectId: 'proj-1',
    });
    expect(result.valid).toBe(true);
  });
});

describe('validatePortfolioProjectUpdate', () => {
  it('passes for valid input', () => {
    const result = validatePortfolioProjectUpdate({
      title: 'Updated',
      visibility: 'private',
    });
    expect(result.valid).toBe(true);
  });

  it('fails when title is empty string', () => {
    const result = validatePortfolioProjectUpdate({
      title: '',
    });
    expect(result.valid).toBe(false);
    expect(result.errors).toContain('Title cannot be empty');
  });

  it('fails when visibility invalid', () => {
    const result = validatePortfolioProjectUpdate({
      visibility: 'invalid' as PortfolioVisibility,
    });
    expect(result.valid).toBe(false);
    expect(result.errors).toContain('Invalid visibility value');
  });

  it('fails when displayOrder invalid', () => {
    const result = validatePortfolioProjectUpdate({
      displayOrder: 0,
    });
    expect(result.valid).toBe(false);
    expect(result.errors).toContain('Display order must be a positive integer');
  });

  it('fails when tags not an array', () => {
    const result = validatePortfolioProjectUpdate({
      tags: 'not-array' as any,
    });
    expect(result.valid).toBe(false);
    expect(result.errors).toContain('Tags must be an array');
  });
});