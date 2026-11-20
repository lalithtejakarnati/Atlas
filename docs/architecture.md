# Atlas Architecture

## Overview

Atlas is an engineering learning platform that provides a unified environment for discovering technology, learning concepts, experimenting with code, building projects, and demonstrating real-world skills.

## System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Atlas Platform                           │
├─────────────────────────────────────────────────────────────────┤
│                          Web Application                        │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │                     Next.js Application                    │ │
│  │                                                              │ │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐          │ │
│  │  │    Pages    │  │  Features   │  │ Components  │          │ │
│  │  │   (App)     │  │   (App)     │  │   (App)     │          │ │
│  │  └─────────────┘  └─────────────┘  └─────────────┘          │ │
│  │                                                              │ │
│  │  ┌──────────────────────────────────────────────────────────┐│ │
│  │  │              Shared Libraries & Types                   ││ │
│  │  │                                                         ││ │
│  │  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐     ││ │
│  │  │  │   UI Kit    │  │ Shared Types│  │  Utilities  │     ││ │
│  │  │  └─────────────┘  └─────────────┘  └─────────────┘     ││ │
│  │  └──────────────────────────────────────────────────────────┘│ │
│  └─────────────────────────────────────────────────────────────┘ │
├─────────────────────────────────────────────────────────────────┤
│                    Backend & Data Layer                         │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │                    Supabase Platform                       │ │
│  │                                                              │ │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐          │ │
│  │  │  Database   │  │   Auth      │  │   Storage   │          │ │
│  │  │  (PostgreSQL)││  (Auth)     │  │             │          │ │
│  │  └─────────────┘  └─────────────┘  └─────────────┘          │ │
│  │                                                              │ │
│  │  ┌──────────────────────────────────────────────────────────┐│ │
│  │  │            Row Level Security (RLS)                    ││ │
│  │  │                                                          ││ │
│  │  │  • User data isolation                                   ││ │
│  │  │  • Content access control                                ││ │
│  │  │  • Admin-only operations                                 ││ │
│  │  └──────────────────────────────────────────────────────────┘│ │
│  └─────────────────────────────────────────────────────────────┘ │
├─────────────────────────────────────────────────────────────────┤
│                    Execution Layer                                │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │                Browser-Based Runtime                       │ │
│  │                                                              │ │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐          │ │
│  │  │ Monaco      │  │ Pyodide     │  │ PGlite      │          │ │
│  │  │ Editor      │  │ Python      │  │ SQL         │          │ │
│  │  │             │  │ Runtime     │  │ Engine      │          │ │
│  │  └─────────────┘  └─────────────┘  └─────────────┘          │ │
│  │                                                              │ │
│  │  ┌──────────────────────────────────────────────────────────┐│ │
│  │  │              Web Workers Isolation                       ││ │
│  │  │                                                          ││ │
│  │  │  • Main thread isolation                                 ││ │
│  │  │  • Message passing                                       ││ │
│  │  │  • Resource limits                                       ││ │
│  │  └──────────────────────────────────────────────────────────┘│ │
│  └─────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
```

## Technology Stack

### Frontend (apps/web)
- **Next.js 15**: React framework with App Router
- **React 19**: UI library
- **TypeScript**: Type safety
- **Tailwind CSS**: Utility-first CSS framework
- **Zod**: Schema validation
- **TanStack Query**: Data fetching and caching

### Backend/Data (supabase)
- **PostgreSQL**: Relational database
- **Supabase Auth**: Authentication and authorization
- **Supabase Storage**: File storage
- **Row Level Security**: Data isolation

### Execution Layer (browser-based)
- **Monaco Editor**: Code editing experience
- **Pyodide**: Python in the browser
- **PGlite**: PostgreSQL in the browser
- **Web Workers**: Isolated execution context

### Packages (packages/)
- **@atlas/ui**: Design system components
- **@atlas/shared-types**: Shared TypeScript interfaces
- **@atlas/ui**: Custom UI components

## Data Flow

### User Authentication
```
User → Sign In → Supabase Auth → JWT → Profile Load → RLS Policies
```

### Content Delivery
```
Domain → Technology → Learning Path → Course → Module → Lesson → Content Blocks
```

### Workspace Persistence
```
User edits file → Workspace file stored in DB → User reconnects → Files restored
```

### Assessment Flow
```
Challenge → Submission → Server Validation → Competency Update → Portfolio Evidence
```

## Security Model

### Authentication
- Supabase Auth with JWT tokens
- Email/password or OAuth providers
- Session management in cookies

### Authorization
- Role-Based Access Control (RBAC)
  - Student: Can view content, save progress
  - Instructor: Can create/edit content, review assessments
  - Admin: Full system access

### Database Security
- Row Level Security (RLS) on all tables
- No service role keys in browser
- Input validation at multiple layers
- Content Security Policy headers

### Execution Sandbox Security
- Isolation via Web Workers
- Message passing for communication
- Resource limits (memory, execution time)
- No network access to application credentials
- File system isolation

## Development Workflow

1. **Local Development**
   - `pnpm install` - Install dependencies
   - `pnpm dev` - Start development server
   - `pnpm test` - Run tests
   - `pnpm build` - Build production

2. **Database Migration**
   - Edit migration files in `supabase/migrations/`
   - Apply with Supabase CLI

3. **Testing**
   - Unit tests: `vitest`
   - Integration tests: Custom test runner
   - E2E tests: `playwright`

4. **CI/CD**
   - GitHub Actions for automated testing
   - Linting and type checking on PR
