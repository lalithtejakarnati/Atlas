# Atlas Phase 4: Interactive Coding Environment - Implementation Plan

**Supersedes:** Nothing (new phase implementation plan)
**Linked from:** Phase 4 Master Prompt (user's verbatim instruction)
**User instruction:** "Work through the entire Phase 4 scope autonomously. Do not stop after discovering the first issue if it can be safely fixed within Phase 4."

## Current State Analysis

### Existing Infrastructure
- **Auth/Middleware**: Supabase SSR with getAll/setAll cookie pattern ✅
- **Learning Routes**: `/learning/[journey]/[course]/[lesson]` with Server Components ✅
- **Content Blocks**: 7 types including `interactive-exercise` (currently placeholder) ✅
- **Progress API**: GET/POST `/api/progress` with RLS ✅
- **Database**: 30 tables with full RLS policies ✅
- **Challenges Table**: Already exists with type 'coding'/'sql', starter_code, solution, difficulty ✅
- **Challenge Tests**: Table for validation test cases ✅
- **Execution Workers**: Package exists with pyodide and pglite dependencies ✅

### Gaps to Fill
1. **No browser code editor** - Monaco Editor not installed
2. **No Pyodide/PGlite integration** in web app (only in execution-workers package)
3. **No coding exercise component** - interactive-exercise is just a placeholder
4. **No exercise state persistence** - need learner exercise state table
5. **No validation engine** - browser-side validation logic needed
6. **No E2E tests** for coding workflow

## Implementation Plan

### Phase 4A: Dependencies & Foundation
1. Add Monaco Editor to web app dependencies
2. Add Pyodide and PGlite to web app (not just execution-workers)
3. Create shared types for coding exercises
4. Add exercise state table migration with RLS
5. Add lesson_id to challenges table

### Phase 4B: Execution Engine
1. Create Pyodide initialization module (lazy-loaded)
2. Create PGlite initialization module (lazy-loaded)
3. Implement Python execution with stdout/stderr/error capture
4. Implement SQL execution with result display
5. Create execution result types and error handling

### Phase 4C: Editor Component
1. Create Monaco Editor wrapper component
2. Add syntax highlighting for Python/SQL
3. Implement run/reset/clear actions
4. Add loading states for runtime initialization
5. Make responsive

### Phase 4D: Exercise Component
1. Create CodingExercise React component
2. Integrate with lesson page for `interactive-exercise` blocks
3. Fetch exercise data from challenges table (linked to lesson)
4. Implement validation logic (output comparison, test cases)
5. Connect to progress API for completion tracking

### Phase 4E: Persistence & Progress
1. Create exercise_state table for learner code/solved state
2. Add RLS policies for cross-user isolation
3. Create API routes for exercise state CRUD
4. Integrate with existing lesson progress system

### Phase 4F: Security & Testing
1. Security review: no server execution, secrets protection
2. Unit tests for validation logic
3. Integration tests for exercise retrieval/persistence
4. RLS tests for exercise_state table
5. E2E tests for full coding workflow
6. Regression tests for Phase 2/3 features

---

## Database Migration Plan

### New Table: exercise_state
```sql
CREATE TABLE exercise_state (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) NOT NULL,
  challenge_id UUID REFERENCES challenges(id) NOT NULL,
  source_code TEXT NOT NULL DEFAULT '',
  solved BOOLEAN DEFAULT FALSE,
  last_execution_status TEXT, -- 'not_run' | 'running' | 'success' | 'error' | 'validation_failed'
  last_execution_output TEXT,
  last_execution_error TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, challenge_id)
);
```

### RLS Policies
- `exercise_state_own`: users manage their own state (auth.uid() = user_id)
- No public read access

### Link Challenges to Lessons
Add `lesson_id` to challenges table to associate exercises with specific lessons.

---

## Architecture Decisions

### Execution Model: Browser-First
- **Pyodide** for Python (loads WebAssembly Python runtime)
- **PGlite** for SQL (WebAssembly PostgreSQL)
- **No server-side execution** - all learner code runs in browser
- Runtimes lazy-loaded only when exercise is opened

### Editor: Monaco Editor
- Already used by VS Code, excellent TypeScript support
- Syntax highlighting, IntelliSense, keybindings
- Loaded dynamically to avoid bundle bloat

### Validation: Deterministic Browser-Side
- Python: Compare stdout with expected output, run test functions
- SQL: Compare result sets with expected rows
- Clear pass/fail/error states

### State Persistence
- Auto-save source code on change (debounced)
- Explicit save on run/validation
- Restore on page load
- Solved state persisted separately

---

## Security Model

### Threats Mitigated
- **XSS**: DOMPurify already in place, Monaco output is text
- **Code execution isolation**: Pyodide/PGlite run in WebAssembly sandbox
- **Secret leakage**: No server execution, no access to Supabase keys
- **Cross-user access**: RLS on exercise_state table
- **Resource exhaustion**: WebAssembly memory limits, execution timeouts

### What Learner Code CANNOT Access
- Supabase service role key
- Auth cookies/tokens
- Server environment variables
- Production database
- Node.js APIs
- File system
- Network (except what Pyodide/PGlite provide internally)

---

## Test Strategy

### Unit Tests
- Python execution result normalization
- SQL result comparison
- Validation logic (pass/fail/error states)
- Exercise configuration validation
- Progress integration logic

### Integration Tests
- Authenticated exercise retrieval
- Exercise state CRUD
- Solved state persistence
- Progress integration
- Cross-user isolation

### RLS Tests (disposable PG)
- User can read own exercise state
- User can create own state
- User can update own state
- User cannot read other's state
- User cannot modify other's state
- Anonymous denied

### E2E Tests (Playwright)
1. Authenticate as user
2. Navigate to lesson with coding exercise
3. See starter code in editor
4. Edit code
5. Run code → see output
6. Submit/validate → see failure
7. Fix code → run → validate → pass
8. Reload page → code persists
9. Solved state persists
10. Dashboard progress updates

---

## File Structure Changes

```
apps/web/src/
├── components/
│   ├── code-editor/           # NEW: Monaco wrapper
│   │   ├── CodeEditor.tsx
│   │   ├── CodeEditor.test.tsx
│   │   └── index.ts
│   ├── coding-exercise/       # NEW: Exercise component
│   │   ├── CodingExercise.tsx
│   │   ├── CodingExercise.test.tsx
│   │   ├── ValidationPanel.tsx
│   │   └── index.ts
│   └── ...
├── lib/
│   ├── execution/             # NEW: Browser execution
│   │   ├── pyodide.ts
│   │   ├── pglite.ts
│   │   ├── types.ts
│   │   └── index.ts
│   ├── validation/            # NEW: Validation logic
│   │   ├── python.ts
│   │   ├── sql.ts
│   │   ├── types.ts
│   │   └── index.ts
│   └── ...
├── app/
│   ├── api/
│   │   ├── exercise-state/    # NEW: State persistence API
│   │   │   └── route.ts
│   │   └── ...
│   └── learning/
│       └── [journey]/
│           └── [course]/
│               └── [lesson]/
│                   ├── page.tsx (modified: interactive-exercise renderer)
│                   └── ...
└── ...
```

---

## Dependencies to Add

### apps/web/package.json
```json
{
  "dependencies": {
    "@monaco-editor/react": "^4.6.0",
    "pyodide": "^0.26.2",
    "@electric-sql/pglite": "^0.2.14"
  }
}
```

---

## Acceptance Criteria Checklist

- [ ] Real Python exercise executes in browser (Pyodide)
- [ ] Real SQL exercise executes in browser (PGlite)
- [ ] stdout/results visible
- [ ] Runtime errors visible
- [ ] Validation distinguishes pass/fail
- [ ] Learner can modify and rerun
- [ ] Source code persists
- [ ] Source code restores after reload
- [ ] Solved state persists
- [ ] Learner state isolated by authenticated user
- [ ] Exercise connected to real lesson
- [ ] Successful completion integrates with progress
- [ ] Existing dashboard/progress works
- [ ] No server-side arbitrary code execution
- [ ] Secrets inaccessible to learner code
- [ ] Cross-user exercise state blocked
- [ ] RLS verified
- [ ] Malicious input handling verified
- [ ] TypeScript passes
- [ ] ESLint passes
- [ ] Unit tests pass
- [ ] Integration tests pass
- [ ] RLS tests pass
- [ ] E2E coding workflow passes
- [ ] Existing regression tests pass
- [ ] Production build succeeds