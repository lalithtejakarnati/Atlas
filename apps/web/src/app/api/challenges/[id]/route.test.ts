import { describe, it, expect } from 'vitest';

import { resolveChallengeLanguage } from './route';

describe('resolveChallengeLanguage', () => {
  it('correctly resolves SQL challenges', () => {
    expect(resolveChallengeLanguage({ domain_slug: 'database', type: 'sql' })).toBe('sql');
    expect(resolveChallengeLanguage({ exercise_type: 'sql' })).toBe('sql');
    expect(resolveChallengeLanguage({ domain_slug: 'database', title: 'Window Functions' })).toBe('sql');
  });

  it('correctly resolves HTML challenges', () => {
    expect(resolveChallengeLanguage({ title: 'Create HTML Page', domain_slug: 'frontend', starter_code: '<!DOCTYPE html>' })).toBe('html');
    expect(resolveChallengeLanguage({ starter_code: '<html><body>Hello</body></html>' })).toBe('html');
    expect(resolveChallengeLanguage({ title: 'HTML Forms Basics' })).toBe('html');
  });

  it('correctly resolves TypeScript challenges', () => {
    expect(resolveChallengeLanguage({ title: 'TypeScript Basic Types', starter_code: 'let x: string = "hello";' })).toBe('typescript');
    expect(resolveChallengeLanguage({ title: 'Generics Practice', starter_code: 'function identity<T>(arg: T): T { return arg; }' })).toBe('typescript');
  });

  it('correctly resolves Python challenges', () => {
    expect(resolveChallengeLanguage({ title: 'Python Hello World', domain_slug: 'backend', type: 'coding', starter_code: 'def hello():\n    pass' })).toBe('python');
    expect(resolveChallengeLanguage({ domain_slug: 'backend', type: 'coding', starter_code: 'def calculate():\n    return 42' })).toBe('python');
    expect(resolveChallengeLanguage({ title: 'Python Loops', domain_slug: 'backend' })).toBe('python');
  });

  it('correctly resolves JavaScript challenges', () => {
    expect(resolveChallengeLanguage({ title: 'JavaScript Variables', domain_slug: 'frontend', type: 'coding' })).toBe('javascript');
    expect(resolveChallengeLanguage({ title: 'JavaScript Control Flow', domain_slug: 'frontend', type: 'coding' })).toBe('javascript');
    expect(resolveChallengeLanguage({ title: 'JavaScript Loops', domain_slug: 'frontend', type: 'coding' })).toBe('javascript');
    expect(resolveChallengeLanguage({ title: 'React useState Counter', domain_slug: 'frontend' })).toBe('javascript');
    expect(resolveChallengeLanguage({ title: 'Array Methods', domain_slug: 'frontend' })).toBe('javascript');
  });

  it('returns null for unsupported languages and does not silently fall back to Python', () => {
    // Rust
    expect(resolveChallengeLanguage({ title: 'Rust Borrow Checker', domain_slug: 'systems', type: 'coding', starter_code: 'fn main() {}' })).toBeNull();

    // Go
    expect(resolveChallengeLanguage({ title: 'Go Goroutines', domain_slug: 'backend', type: 'go_challenge', starter_code: 'package main' })).toBeNull();

    // Unknown language
    expect(resolveChallengeLanguage({ title: 'Mystery Challenge', domain_slug: 'other', type: 'unknown' })).toBeNull();

    // Quiz challenges have no execution language
    expect(resolveChallengeLanguage({ title: 'HTTP Status Codes', domain_slug: 'backend', type: 'quiz', exercise_type: 'quiz' })).toBeNull();

    // Null input
    expect(resolveChallengeLanguage(null as any)).toBeNull();
  });
});
