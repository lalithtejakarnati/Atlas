# Phase 5 Completion Plan

## Overview
Complete Phase 5 curriculum content, prerequisite enforcement, and exercise integrity based on audit findings.

## Current State (Verified)
- 181 lessons total (162 from seed + 19 existing)
- 19 lessons have substantive content (11%)
- 162 lessons have ZERO content blocks (89%)
- 57 prerequisite relationships in DB, zero enforcement
- 17 challenges: 7 executable (Python/SQL), 10 content-only (JS/React/TS)
- All Python challenges correctly mapped to python-basics course
- DOMPurify XSS protection verified
- RLS policies verified and working
- 29/34 E2E tests pass (5 skipped by design)

## Phase 5 Completion Tasks

### 1. Create Content for 162 Empty Lessons
- Generate substantive instructional content for every lesson
- Use existing content block types: text, code-example, knowledge-check, interactive-exercise, diagram
- Content must be appropriate to subject and difficulty
- Each lesson needs: objectives, explanation, examples, practice, summary
- Preserve existing lesson IDs, slugs, progress records

### 2. Implement Prerequisite Enforcement
- **UI**: Show locked/unlocked states in sidebar navigation
- **UI**: Explain which prerequisites remain incomplete
- **API**: Prevent marking locked lessons complete via `/api/progress`
- **Server-side**: Validate prerequisites in progress API
- **Client-side**: Disable navigation to locked lessons
- **Cross-user isolation**: Don't trust client-provided state

### 3. Challenge Mapping Verification
- Verify all 17 challenges have correct:
  - Language, Domain, Journey, Course, Module, Lesson
  - Content-block relationship
  - Challenge metadata
  - Validation test cases

### 4. Exercise Execution Integrity
- Python (Pyodide): ✅ Working
- SQL (PGlite): ✅ Working
- JavaScript: ❌ No runtime - classify as "code-review" or "quiz"
- React: ❌ No runtime - classify as "code-review" or "assignment"
- TypeScript: ❌ No runtime - classify as "code-review" or "quiz"
- Update challenge metadata and UI honestly

### 5. Security & Regression
- Preserve Phase 2-4 functionality
- Add regression tests for new prerequisite enforcement
- Content validation tests
- Run full test suite

## Implementation Order
1. **First**: Create seed file with all lesson content blocks (biggest task)
2. **Second**: Add prerequisite enforcement in UI (lesson page sidebar)
3. **Third**: Add prerequisite enforcement in API (progress route)
4. **Fourth**: Fix challenge metadata for JS/React/TS (exercise_type, validation)
5. **Fifth**: Run verification tests and create final report

## Content Structure Per Lesson Type

### Beginner Lessons
- 1-2 text blocks (conceptual explanation)
- 1 code-example block
- 1 knowledge-check block
- ~500-800 words total

### Intermediate Lessons
- 2-3 text blocks (deeper explanation + common mistakes)
- 2 code-example blocks
- 1 knowledge-check or interactive-exercise
- ~800-1200 words total

### Advanced Lessons
- 2-3 text blocks (trade-offs, patterns, internals)
- 2-3 code-example blocks
- 1 interactive-exercise or knowledge-check
- 1 diagram (where applicable)
- ~1000-1500 words total

## Quality Requirements
- No filler content
- Technically correct code examples
- SQL uses coherent schemas
- Python executable
- React/TS examples use correct APIs
- No duplicate content across lessons
- Adapt structure to lesson type (don't force identical blocks)

## Testing Checklist
- [ ] TypeScript compile
- [ ] ESLint pass
- [ ] Production build pass
- [ ] Unit tests pass
- [ ] E2E tests pass (29+)
- [ ] Curriculum integrity tests
- [ ] Content validation tests
- [ ] Prerequisite enforcement tests
- [ ] Python execution tests
- [ ] SQL execution tests
- [ ] Progress persistence & RLS tests
- [ ] Phase 2-4 regression tests