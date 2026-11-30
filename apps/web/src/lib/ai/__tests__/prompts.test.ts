/**
 * Phase 9: Prompt Template Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';

import {
  registerPrompt,
  getPrompt,
  getPromptVersions,
  renderPrompt,
  listPrompts,
  createPromptVersion,
  registerBuiltInPrompts,
} from '../prompts';

describe('Prompt Registry', () => {
  beforeEach(() => {
    // Re-register built-ins before each test
    registerBuiltInPrompts();
  });

  describe('registerPrompt', () => {
    it('should register a new prompt template', () => {
      const template = {
        name: 'test_prompt',
        version: 1,
        systemPrompt: 'You are a test assistant',
        template: 'Test: {{input}}',
        variables: ['input'],
        description: 'Test prompt',
      };

      registerPrompt(template);
      const retrieved = getPrompt('test_prompt');

      expect(retrieved).toBeDefined();
      expect(retrieved!.name).toBe('test_prompt');
      expect(retrieved!.version).toBe(1);
    });

    it('should register versioned prompts', () => {
      registerPrompt({
        name: 'versioned',
        version: 1,
        systemPrompt: 'v1',
        template: 'v1: {{input}}',
        variables: ['input'],
        description: 'v1',
      });

      registerPrompt({
        name: 'versioned',
        version: 2,
        systemPrompt: 'v2',
        template: 'v2: {{input}}',
        variables: ['input'],
        description: 'v2',
      });

      const v1 = getPrompt('versioned', 1);
      const v2 = getPrompt('versioned', 2);
      const latest = getPrompt('versioned');

      expect(v1!.version).toBe(1);
      expect(v2!.version).toBe(2);
      expect(latest!.version).toBe(2); // Latest version
    });
  });

  describe('getPrompt', () => {
    it('should return null for non-existent prompt', () => {
      const result = getPrompt('non_existent');
      expect(result).toBeNull();
    });

    it('should return specific version when requested', () => {
      registerPrompt({
        name: 'specific',
        version: 1,
        systemPrompt: 'v1',
        template: 'v1',
        variables: [],
        description: 'v1',
      });

      registerPrompt({
        name: 'specific',
        version: 2,
        systemPrompt: 'v2',
        template: 'v2',
        variables: [],
        description: 'v2',
      });

      const v1 = getPrompt('specific', 1);
      expect(v1!.systemPrompt).toBe('v1');
    });
  });

  describe('getPromptVersions', () => {
    it('should return all versions sorted descending', () => {
      registerPrompt({
        name: 'multi_version',
        version: 1,
        systemPrompt: 'v1',
        template: 'v1',
        variables: [],
        description: 'v1',
      });

      registerPrompt({
        name: 'multi_version',
        version: 3,
        systemPrompt: 'v3',
        template: 'v3',
        variables: [],
        description: 'v3',
      });

      registerPrompt({
        name: 'multi_version',
        version: 2,
        systemPrompt: 'v2',
        template: 'v2',
        variables: [],
        description: 'v2',
      });

      const versions = getPromptVersions('multi_version');
      expect(versions).toHaveLength(3);
      expect(versions[0].version).toBe(3);
      expect(versions[1].version).toBe(2);
      expect(versions[2].version).toBe(1);
    });
  });

  describe('renderPrompt', () => {
    it('should render template with variables', () => {
      registerPrompt({
        name: 'render_test',
        version: 1,
        systemPrompt: 'System: {{context}}',
        template: 'User: {{question}}',
        variables: ['context', 'question'],
        description: 'Render test',
      });

      const rendered = renderPrompt('render_test', {
        context: 'You are helpful',
        question: 'What is 2+2?',
      });

      expect(rendered.systemPrompt).toBe('System: You are helpful');
      expect(rendered.userPrompt).toBe('User: What is 2+2?');
      expect(rendered.variables).toEqual({ context: 'You are helpful', question: 'What is 2+2?' });
    });

    it('should throw for missing required variables', () => {
      registerPrompt({
        name: 'required_vars',
        version: 1,
        systemPrompt: 'System',
        template: 'User: {{required}}',
        variables: ['required'],
        description: 'Required vars test',
      });

      expect(() => renderPrompt('required_vars', {})).toThrow('Missing required variables');
    });

    it('should throw for non-existent prompt', () => {
      expect(() => renderPrompt('non_existent', {})).toThrow('Prompt template not found');
    });

    it('should handle multiple occurrences of same variable', () => {
      registerPrompt({
        name: 'multi_var',
        version: 1,
        systemPrompt: 'Context: {{ctx}}',
        template: 'Q: {{ctx}} A: {{ctx}}',
        variables: ['ctx'],
        description: 'Multi var test',
      });

      const rendered = renderPrompt('multi_var', { ctx: 'test' });
      expect(rendered.userPrompt).toBe('Q: test A: test');
    });
  });

  describe('listPrompts', () => {
    it('should list all registered prompts (latest versions)', () => {
      const prompts = listPrompts();
      expect(prompts.length).toBeGreaterThan(0);

      // Should have built-in prompts
      const names = prompts.map(p => p.name);
      expect(names).toContain('hint');
      expect(names).toContain('explanation');
      expect(names).toContain('debug');
      expect(names).toContain('recommendation');
      expect(names).toContain('conversation');
    });

    it('should not duplicate prompts', () => {
      registerPrompt({
        name: 'duplicate_test',
        version: 1,
        systemPrompt: 'v1',
        template: 'v1',
        variables: [],
        description: 'v1',
      });

      registerPrompt({
        name: 'duplicate_test',
        version: 2,
        systemPrompt: 'v2',
        template: 'v2',
        variables: [],
        description: 'v2',
      });

      const prompts = listPrompts();
      const dupCount = prompts.filter(p => p.name === 'duplicate_test').length;
      expect(dupCount).toBe(1);
    });
  });

  describe('createPromptVersion', () => {
    it('should create new version from existing', () => {
      registerPrompt({
        name: 'base_prompt',
        version: 1,
        systemPrompt: 'Original',
        template: 'Original: {{input}}',
        variables: ['input'],
        description: 'Original',
      });

      const newVersion = createPromptVersion('base_prompt', {
        systemPrompt: 'Updated',
        template: 'Updated: {{input}}',
      });

      expect(newVersion.version).toBe(2);
      expect(newVersion.systemPrompt).toBe('Updated');
      expect(newVersion.template).toBe('Updated: {{input}}');
      expect(newVersion.variables).toEqual(['input']); // Preserved
    });

    it('should throw for non-existent base', () => {
      expect(() => createPromptVersion('non_existent', {})).toThrow('Base prompt not found');
    });
  });

  describe('Built-in Prompts', () => {
    it('should have all required built-in prompts', () => {
      const prompts = listPrompts();
      const names = prompts.map(p => p.name);

      expect(names).toContain('hint');
      expect(names).toContain('explanation');
      expect(names).toContain('debug');
      expect(names).toContain('recommendation');
      expect(names).toContain('code_review');
      expect(names).toContain('conversation');
      expect(names).toContain('project_guidance');
      expect(names).toContain('assessment_prep');
    });

    it('should have correct variables for hint prompt', () => {
      const hint = getPrompt('hint');
      expect(hint!.variables).toEqual(['context', 'code', 'question']);
    });

    it('should have correct variables for explanation prompt', () => {
      const explanation = getPrompt('explanation');
      expect(explanation!.variables).toEqual(['context', 'concept', 'level', 'language']);
    });

    it('should have correct variables for debug prompt', () => {
      const debug = getPrompt('debug');
      expect(debug!.variables).toEqual(['context', 'code', 'error', 'expected']);
    });

    it('should have correct variables for recommendation prompt', () => {
      const rec = getPrompt('recommendation');
      expect(rec!.variables).toEqual(['competencies', 'progress', 'preferences', 'goals', 'weakAreas']);
    });

    it('should render hint prompt correctly', () => {
      const rendered = renderPrompt('hint', {
        context: 'Lesson: Variables\nCourse: Python Basics',
        code: 'x = 5',
        question: 'What does this do?',
      });

      expect(rendered.systemPrompt).toContain('expert programming tutor');
      expect(rendered.userPrompt).toContain('Lesson: Variables');
      expect(rendered.userPrompt).toContain('x = 5');
      expect(rendered.userPrompt).toContain('What does this do?');
    });

    it('should render explanation prompt correctly', () => {
      const rendered = renderPrompt('explanation', {
        context: 'Course: Python Basics',
        concept: 'variables',
        level: 'beginner',
        language: 'python',
      });

      expect(rendered.systemPrompt).toContain('expert programming educator');
      expect(rendered.userPrompt).toContain('variables');
      expect(rendered.userPrompt).toContain('beginner');
      expect(rendered.userPrompt).toContain('python');
    });
  });
});