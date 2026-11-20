# Architecture Decisions - Atlas Engineering Learning Platform

## ADR-001: Monorepo with pnpm Workspaces

**Date**: 2024-01-15
**Status**: Accepted

### Context
Need to manage multiple packages (web app, UI components, shared types, engines) in a single repository.

### Decision
Use pnpm workspaces with the following structure:
- `apps/web` - Next.js application
- `packages/ui` - Design system components
- `packages/shared-types` - Shared TypeScript interfaces
- `packages/*-engine` - Domain-specific engines

### Consequences
- Shared dependencies and type safety
- Easier refactoring across packages
- Single `pnpm install` for all packages

---

## ADR-002: Next.js App Router with Server Components

**Date**: 2024-01-15
**Status**: Accepted

### Context
Choose between Pages Router and App Router for Next.js 15.

### Decision
Use App Router with React Server Components for:
- Better performance with streaming
- Reduced client bundle size
- Server-side data fetching
- Nested layouts

### Consequences
- Learning curve for team
- Some libraries need 'use client' directive
- Better SEO and initial load performance

---

## ADR-003: Supabase for Backend

**Date**: 2024-01-15
**Status**: Accepted

### Context
Need authentication, database, storage, and realtime capabilities.

### Decision
Use Supabase (PostgreSQL + Auth + Storage + Realtime):
- PostgreSQL with Row Level Security
- Built-in authentication
- Free tier sufficient for development
- Type-safe client generation

### Consequences
- Vendor lock-in to Supabase
- RLS policies require careful design
- Service role key for admin operations

---

## ADR-004: Browser-Based Code Execution

**Date**: 2024-01-15
**Status**: Accepted

### Context
Need to run user code (JavaScript, Python, SQL) safely.

### Decision
Execute code entirely in the browser:
- Monaco Editor for code editing
- Web Workers for JavaScript/TypeScript isolation
- Pyodide for Python (includes scientific stack)
- PGlite for PostgreSQL-compatible SQL
- HTML/CSS preview in sandboxed iframe

### Consequences
- No server-side execution costs
- Cannot be a security boundary (documented limitation)
- Limited by browser resources
- No network access for user code (by design)

---

## ADR-005: Design System with Tailwind CSS

**Date**: 2024-01-15
**Status**: Accepted

### Context
Need consistent, accessible, and customizable UI components.

### Decision
Build custom UI components on top of Tailwind CSS:
- Component library in `@atlas/ui` package
- Design tokens in Tailwind config
- Class variance authority for variants
- Radix UI primitives for accessibility

### Consequences
- Full control over component API
- No external component library dependency
- More initial development effort
- Consistent design language

---

## ADR-006: Content Hierarchy Design

**Date**: 2024-01-15
**Status**: Accepted

### Context
Structure learning content for 8 engineering domains with flexibility.

### Decision
Hierarchical structure:
```
Domain → Technology → Learning Path → Course → Module → Lesson → Content Blocks
```

Each lesson supports multiple content block types (video, text, diagram, code, exercise, quiz, assignment).

### Consequences
- Flexible content organization
- Supports mixed-format learning
- Allows format switching
- Complex queries for progress tracking

---

## ADR-007: Non-Competitive Engagement System

**Date**: 2024-01-15
**Status**: Accepted

### Context
Gamification should encourage learning without pressure.

### Decision
- Achievements for meaningful actions only
- No streaks, leaderboards, or daily requirements
- Permanent achievements (never lost)
- Rule-based mentor (not AI)
- Student controls all engagement features

### Consequences
- Differentiates from typical LMS
- May not appeal to gamification-focused users
- Aligns with product philosophy
- Requires meaningful achievement design

---

## ADR-008: Competency-Based Assessment

**Date**: 2024-01-15
**Status**: Accepted

### Context
Assess engineering capability, not course completion.

### Decision
Use competency labels:
- Demonstrated / Developing / Needs Practice / Not Assessed
- Rubric-based evaluation
- Evidence from projects, challenges, explanations
- Course completion ≠ competency

### Consequences
- More honest skill representation
- Requires practical assessment design
- Complex competency mapping
- Better for employer signals

---

## ADR-009: Zero Upfront Cost Deployment

**Date**: 2024-01-15
**Status**: Accepted

### Context
Initial platform must operate without paid infrastructure.

### Decision
- Vercel free tier for hosting
- Supabase free tier for backend
- Browser-side execution (no server compute)
- Local development with Supabase CLI
- Document all free tier limits

### Consequences
- Limited database size (500MB)
- Limited bandwidth (2GB/month)
- Need optimization for free tier
- Paid features only when authorized
