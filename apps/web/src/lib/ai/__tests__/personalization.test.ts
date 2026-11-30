/**
 * Phase 9: Personalization Engine Tests
 * Tests for deterministic recommendation generation
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

import { generateRecommendations, getContextualRecommendations } from '../personalization';
import { RecommendationInput } from '../personalization';

// Mock Supabase client
vi.mock('@/lib/server/supabase-server', () => ({
  createServerClient: vi.fn(() => ({
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: null, error: null }),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      upsert: vi.fn().mockReturnThis(),
    })),
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'test-user' } }, error: null }),
    },
  })),
}));

describe('generateRecommendations', () => {
  const baseInput: RecommendationInput = {
    userId: 'test-user',
    competencies: [
      {
        id: 'comp-1',
        code: 'python_basics',
        name: 'Python Basics',
        description: 'Basic Python syntax',
        level: 'beginner',
        status: 'practicing',
        score: 65,
        evidenceCount: 3,
      },
      {
        id: 'comp-2',
        code: 'variables',
        name: 'Variables',
        description: 'Variable declaration and usage',
        level: 'beginner',
        status: 'proficient',
        score: 85,
        evidenceCount: 5,
      },
      {
        id: 'comp-3',
        code: 'functions',
        name: 'Functions',
        description: 'Function definition and calls',
        level: 'beginner',
        status: 'learning',
        score: 40,
        evidenceCount: 1,
      },
    ],
    progress: {
      lessonProgress: [
        { lessonId: 'lesson-1', completed: true, timeSpent: 300 },
        { lessonId: 'lesson-2', completed: true, timeSpent: 450 },
        { lessonId: 'lesson-3', completed: false, timeSpent: 120 },
      ],
      courseProgress: [
        { courseId: 'course-1', progress: 60, completed: false },
      ],
    },
    preferences: {
      preferredFormat: 'mixed',
      sessionLength: 30,
      learningPace: 'normal',
      difficulty: 'adaptive',
      aiAssistanceLevel: 'balanced',
      aiOptIn: true,
    },
    contextType: 'general',
    contextId: null,
  };

  it('should generate recommendations for weak areas', async () => {
    const result = await generateRecommendations(baseInput);

    expect(result.recommendations.length).toBeGreaterThan(0);

    const weakAreaRecs = result.recommendations.filter(r => r.type === 'weak_area');
    expect(weakAreaRecs.length).toBeGreaterThan(0);

    // Should recommend Functions (score 40) as top priority
    const functionsRec = weakAreaRecs.find(r => r.payload.competencyCode === 'functions');
    expect(functionsRec).toBeDefined();
    expect(functionsRec!.priority).toBeGreaterThan(80);
  });

  it('should generate practice recommendations for practicing competencies', async () => {
    const result = await generateRecommendations(baseInput);

    const practiceRecs = result.recommendations.filter(r => r.type === 'practice');
    expect(practiceRecs.length).toBeGreaterThan(0);

    // Should include Python Basics (practicing)
    const pythonRec = practiceRecs.find(r => r.payload.competencyCode === 'python_basics');
    expect(pythonRec).toBeDefined();
  });

  it('should not recommend mastered competencies', async () => {
    const inputWithMastered = {
      ...baseInput,
      competencies: [
        ...baseInput.competencies,
        {
          id: 'comp-4',
          code: 'mastered_skill',
          name: 'Mastered Skill',
          description: 'Fully mastered',
          level: 'advanced',
          status: 'mastered',
          score: 100,
          evidenceCount: 10,
        },
      ],
    };

    const result = await generateRecommendations(inputWithMastered);

    const masteredRec = result.recommendations.find(
      r => r.payload.competencyCode === 'mastered_skill'
    );
    expect(masteredRec).toBeUndefined();
  });

  it('should assign unique IDs and timestamps', async () => {
    const result = await generateRecommendations(baseInput);

    for (const rec of result.recommendations) {
      expect(rec.id).toMatch(/^rec_test-user_\d+_\d+$/);
      expect(rec.userId).toBe('test-user');
      expect(rec.createdAt).toBeDefined();
      expect(rec.expiresAt).toBeDefined();
      expect(rec.status).toBe('pending');
    }
  });

  it('should sort by priority descending', async () => {
    const result = await generateRecommendations(baseInput);

    for (let i = 1; i < result.recommendations.length; i++) {
      expect(result.recommendations[i].priority).toBeLessThanOrEqual(
        result.recommendations[i - 1].priority
      );
    }
  });

  it('should limit to 10 recommendations', async () => {
    // Create input with many weak areas
    const manyWeakInput = {
      ...baseInput,
      competencies: Array.from({ length: 20 }, (_, i) => ({
        id: `comp-${i}`,
        code: `skill_${i}`,
        name: `Skill ${i}`,
        description: `Description ${i}`,
        level: 'beginner',
        status: 'learning' as const,
        score: 30 + i,
        evidenceCount: 1,
      })),
    };

    const result = await generateRecommendations(manyWeakInput);
    expect(result.recommendations.length).toBeLessThanOrEqual(10);
  });

  it('should include reasoning for each recommendation', async () => {
    const result = await generateRecommendations(baseInput);

    expect(result.reasoning.length).toBe(result.recommendations.length);
    for (const reason of result.reasoning) {
      expect(typeof reason).toBe('string');
      expect(reason.length).toBeGreaterThan(0);
    }
  });

  it('should set expiration to 7 days', async () => {
    const result = await generateRecommendations(baseInput);
    const now = Date.now();
    const sevenDays = 7 * 24 * 60 * 60 * 1000;

    for (const rec of result.recommendations) {
      const expiresAt = new Date(rec.expiresAt!).getTime();
      expect(expiresAt).toBeGreaterThan(now + sevenDays - 60000); // Within 1 minute of 7 days
      expect(expiresAt).toBeLessThan(now + sevenDays + 60000);
    }
  });
});

describe('getContextualRecommendations', () => {
  it('should fetch user data and generate recommendations', async () => {
    // This tests the integration with Supabase
    // The mock returns empty data, so it should handle gracefully
    const recommendations = await getContextualRecommendations(
      'test-user',
      'lesson',
      'lesson-123'
    );

    expect(Array.isArray(recommendations)).toBe(true);
  });
});