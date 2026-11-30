-- Phase 5: Comprehensive Curriculum Seed Data (Version 2 - Fixed)
-- Builds representative curricula for Frontend, Backend, and Database journeys
-- Created: 2026-11-16

-- Update existing domains with better descriptions
update domains set
  description = 'Build modern web interfaces with HTML, CSS, JavaScript, React, TypeScript, and Next.js',
  icon = 'layout'
where slug = 'frontend';

update domains set
  description = 'Create robust server-side applications with Python, Node.js, APIs, databases, and cloud deployment',
  icon = 'server'
where slug = 'backend';

update domains set
  description = 'Design, query, and manage relational and non-relational databases with SQL, PostgreSQL, and data engineering practices',
  icon = 'database'
where slug = 'database';

-- =====================================================================
-- FRONTEND JOURNEY - Complete Curriculum
-- =====================================================================

-- Learning Path: Frontend Development
update learning_paths set
  published = true,
  description = 'Master modern frontend development from HTML fundamentals to React applications'
where slug = 'frontend-basics';

-- Course: HTML Fundamentals (already exists)
update courses set published = true where slug = 'html-fundamentals';

-- Course: CSS Layout (already exists)
update courses set published = true where slug = 'css-layout';

-- Add new courses for Frontend
insert into courses (path_id, slug, name, description, published) values
  ((select id from learning_paths where slug = 'frontend-basics'), 'javascript-fundamentals', 'JavaScript Fundamentals', 'Learn JavaScript syntax, DOM manipulation, and browser APIs', true),
  ((select id from learning_paths where slug = 'frontend-basics'), 'react-fundamentals', 'React Fundamentals', 'Build component-based UIs with React, hooks, and state management', true),
  ((select id from learning_paths where slug = 'frontend-basics'), 'typescript-fundamentals', 'TypeScript Fundamentals', 'Add type safety to JavaScript with TypeScript', true),
  ((select id from learning_paths where slug = 'frontend-basics'), 'nextjs-fundamentals', 'Next.js Fundamentals', 'Build full-stack React applications with Next.js App Router', true)
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  published = excluded.published;

-- =====================================================================
-- MODULES FOR FRONTEND COURSES
-- =====================================================================

-- HTML Fundamentals Modules (already exist - update published)
update modules set published = true where course_id = (select id from courses where slug = 'html-fundamentals');

-- CSS Layout Modules (already exist - update published)
update modules set published = true where course_id = (select id from courses where slug = 'css-layout');

-- JavaScript Fundamentals Modules
insert into modules (course_id, title, description, position, published) values
  ((select id from courses where slug = 'javascript-fundamentals'), 'JavaScript Basics', 'Variables, data types, operators, and control flow', 1, true),
  ((select id from courses where slug = 'javascript-fundamentals'), 'Functions and Scope', 'Function declarations, expressions, arrow functions, and lexical scope', 2, true),
  ((select id from courses where slug = 'javascript-fundamentals'), 'Objects and Arrays', 'Working with objects, arrays, and modern methods', 3, true),
  ((select id from courses where slug = 'javascript-fundamentals'), 'DOM Manipulation', 'Selecting, creating, and modifying DOM elements', 4, true),
  ((select id from courses where slug = 'javascript-fundamentals'), 'Events and Async', 'Event handling, promises, async/await, and fetch API', 5, true)
on conflict (course_id, position) do nothing;

-- React Fundamentals Modules
insert into modules (course_id, title, description, position, published) values
  ((select id from courses where slug = 'react-fundamentals'), 'React Basics', 'Components, props, JSX, and rendering', 1, true),
  ((select id from courses where slug = 'react-fundamentals'), 'State and Effects', 'useState, useEffect, and component lifecycle', 2, true),
  ((select id from courses where slug = 'react-fundamentals'), 'Forms and Events', 'Controlled components, validation, and event handling', 3, true),
  ((select id from courses where slug = 'react-fundamentals'), 'Hooks and Context', 'Custom hooks, useContext, and state sharing', 4, true),
  ((select id from courses where slug = 'react-fundamentals'), 'React Patterns', 'Composition, HOCs, and performance optimization', 5, true)
on conflict (course_id, position) do nothing;

-- TypeScript Fundamentals Modules
insert into modules (course_id, title, description, position, published) values
  ((select id from courses where slug = 'typescript-fundamentals'), 'TypeScript Basics', 'Types, interfaces, and type inference', 1, true),
  ((select id from courses where slug = 'typescript-fundamentals'), 'Functions and Generics', 'Typed functions, generics, and utility types', 2, true),
  ((select id from courses where slug = 'typescript-fundamentals'), 'Advanced Types', 'Union, intersection, conditional, and mapped types', 3, true),
  ((select id from courses where slug = 'typescript-fundamentals'), 'TypeScript with React', 'Typing components, hooks, and context', 4, true)
on conflict (course_id, position) do nothing;

-- Next.js Fundamentals Modules
insert into modules (course_id, title, description, position, published) values
  ((select id from courses where slug = 'nextjs-fundamentals'), 'App Router Basics', 'Pages, layouts, and routing in App Router', 1, true),
  ((select id from courses where slug = 'nextjs-fundamentals'), 'Server Components', 'RSC, data fetching, and streaming', 2, true),
  ((select id from courses where slug = 'nextjs-fundamentals'), 'Actions and Forms', 'Server actions, mutations, and validation', 3, true),
  ((select id from courses where slug = 'nextjs-fundamentals'), 'Authentication and Deployment', 'NextAuth, middleware, and Vercel deployment', 4, true)
on conflict (course_id, position) do nothing;

-- =====================================================================
-- LESSONS FOR FRONTEND
-- =====================================================================

-- HTML Fundamentals Lessons (already exist - update published/difficulty/estimated_minutes)
update lessons set published = true, difficulty = 'beginner', estimated_minutes = 30
where module_id in (select id from modules where course_id = (select id from courses where slug = 'html-fundamentals'));

-- CSS Layout Lessons (already exist - update published/difficulty/estimated_minutes)
update lessons set published = true, difficulty = 'beginner', estimated_minutes = 30
where module_id in (select id from modules where course_id = (select id from courses where slug = 'css-layout'));

-- JavaScript Fundamentals Lessons
insert into lessons (module_id, title, description, position, slug, difficulty, estimated_minutes, published) values
  -- Module 1: JavaScript Basics
  ((select id from modules where title = 'JavaScript Basics' and course_id = (select id from courses where slug = 'javascript-fundamentals')),
   'Variables and Data Types', 'Declare variables with let/const, understand primitive types', 1, 'variables-and-data-types', 'beginner', 25, true),
  ((select id from modules where title = 'JavaScript Basics' and course_id = (select id from courses where slug = 'javascript-fundamentals')),
   'Operators and Expressions', 'Arithmetic, comparison, logical operators and precedence', 2, 'operators-and-expressions', 'beginner', 20, true),
  ((select id from modules where title = 'JavaScript Basics' and course_id = (select id from courses where slug = 'javascript-fundamentals')),
   'Control Flow', 'if/else, switch, ternary operator, and truthy/falsy values', 3, 'control-flow', 'beginner', 25, true),
  ((select id from modules where title = 'JavaScript Basics' and course_id = (select id from courses where slug = 'javascript-fundamentals')),
   'Loops', 'for, while, for...of, for...in, and array iteration methods', 4, 'loops', 'beginner', 30, true),

  -- Module 2: Functions and Scope
  ((select id from modules where title = 'Functions and Scope' and course_id = (select id from courses where slug = 'javascript-fundamentals')),
   'Function Declarations and Expressions', 'Named functions, anonymous functions, and hoisting', 1, 'function-declarations', 'beginner', 25, true),
  ((select id from modules where title = 'Functions and Scope' and course_id = (select id from courses where slug = 'javascript-fundamentals')),
   'Arrow Functions and Lexical this', 'Arrow function syntax and lexical scoping of this', 2, 'arrow-functions', 'beginner', 20, true),
  ((select id from modules where title = 'Functions and Scope' and course_id = (select id from courses where slug = 'javascript-fundamentals')),
   'Scope and Closures', 'Block scope, function scope, and closure fundamentals', 3, 'scope-and-closures', 'intermediate', 30, true),
  ((select id from modules where title = 'Functions and Scope' and course_id = (select id from courses where slug = 'javascript-fundamentals')),
   'Default Parameters and Rest/Spread', 'Modern function parameter patterns', 4, 'default-params-rest-spread', 'beginner', 20, true),

  -- Module 3: Objects and Arrays
  ((select id from modules where title = 'Objects and Arrays' and course_id = (select id from courses where slug = 'javascript-fundamentals')),
   'Object Literals and Property Shorthand', 'Creating objects, computed properties, and destructuring', 1, 'object-literals', 'beginner', 25, true),
  ((select id from modules where title = 'Objects and Arrays' and course_id = (select id from courses where slug = 'javascript-fundamentals')),
   'Array Methods', 'map, filter, reduce, find, and functional patterns', 2, 'array-methods', 'intermediate', 35, true),
  ((select id from modules where title = 'Objects and Arrays' and course_id = (select id from courses where slug = 'javascript-fundamentals')),
   'Immutability and Spread', 'Immutable updates with spread and structuredClone', 3, 'immutability', 'intermediate', 25, true),

  -- Module 4: DOM Manipulation
  ((select id from modules where title = 'DOM Manipulation' and course_id = (select id from courses where slug = 'javascript-fundamentals')),
   'Selecting Elements', 'querySelector, querySelectorAll, getElementById, and traversal', 1, 'selecting-elements', 'beginner', 25, true),
  ((select id from modules where title = 'DOM Manipulation' and course_id = (select id from courses where slug = 'javascript-fundamentals')),
   'Modifying Content and Attributes', 'textContent, innerHTML, setAttribute, classList, and style', 2, 'modifying-dom', 'beginner', 30, true),
  ((select id from modules where title = 'DOM Manipulation' and course_id = (select id from courses where slug = 'javascript-fundamentals')),
   'Creating and Removing Elements', 'createElement, append, prepend, remove, and DocumentFragment', 3, 'creating-elements', 'beginner', 25, true),

  -- Module 5: Events and Async
  ((select id from modules where title = 'Events and Async' and course_id = (select id from courses where slug = 'javascript-fundamentals')),
   'Event Handling', 'addEventListener, event object, delegation, and preventDefault', 1, 'event-handling', 'beginner', 30, true),
  ((select id from modules where title = 'Events and Async' and course_id = (select id from courses where slug = 'javascript-fundamentals')),
   'Promises and Async/Await', 'Promise creation, chaining, error handling, and async/await syntax', 2, 'promises-async-await', 'intermediate', 35, true),
  ((select id from modules where title = 'Events and Async' and course_id = (select id from courses where slug = 'javascript-fundamentals')),
   'Fetch API and Error Handling', 'Making HTTP requests, handling responses, and network errors', 3, 'fetch-api', 'intermediate', 30, true)
on conflict (module_id, slug) do update set
  title = excluded.title,
  description = excluded.description,
  position = excluded.position,
  difficulty = excluded.difficulty,
  estimated_minutes = excluded.estimated_minutes,
  published = excluded.published;

-- React Fundamentals Lessons
insert into lessons (module_id, title, description, position, slug, difficulty, estimated_minutes, published) values
  -- Module 1: React Basics
  ((select id from modules where title = 'React Basics' and course_id = (select id from courses where slug = 'react-fundamentals')),
   'Your First Component', 'Function components, JSX, and rendering to the DOM', 1, 'first-component', 'beginner', 25, true),
  ((select id from modules where title = 'React Basics' and course_id = (select id from courses where slug = 'react-fundamentals')),
   'Props and Composition', 'Passing data with props, children prop, and component composition', 2, 'props-composition', 'beginner', 30, true),
  ((select id from modules where title = 'React Basics' and course_id = (select id from courses where slug = 'react-fundamentals')),
   'Lists and Keys', 'Rendering arrays with map and the importance of keys', 3, 'lists-and-keys', 'beginner', 25, true),
  ((select id from modules where title = 'React Basics' and course_id = (select id from courses where slug = 'react-fundamentals')),
   'Conditional Rendering', 'Ternary operators, logical &&, and early returns', 4, 'conditional-rendering', 'beginner', 20, true),

  -- Module 2: State and Effects
  ((select id from modules where title = 'State and Effects' and course_id = (select id from courses where slug = 'react-fundamentals')),
   'useState Hook', 'Declaring state, updating state, and state immutability', 1, 'usestate-hook', 'beginner', 30, true),
  ((select id from modules where title = 'State and Effects' and course_id = (select id from courses where slug = 'react-fundamentals')),
   'useEffect Hook', 'Side effects, cleanup functions, and dependency arrays', 2, 'useeffect-hook', 'intermediate', 35, true),
  ((select id from modules where title = 'State and Effects' and course_id = (select id from courses where slug = 'react-fundamentals')),
   'Derived State and Memoization', 'Computing values during render, useMemo, and useCallback', 3, 'derived-state-memo', 'intermediate', 30, true),

  -- Module 3: Forms and Events
  ((select id from modules where title = 'Forms and Events' and course_id = (select id from courses where slug = 'react-fundamentals')),
   'Controlled Components', 'Form inputs, onChange handlers, and controlled vs uncontrolled', 1, 'controlled-components', 'beginner', 30, true),
  ((select id from modules where title = 'Forms and Events' and course_id = (select id from courses where slug = 'react-fundamentals')),
   'Form Validation', 'Client-side validation patterns and error display', 2, 'form-validation', 'intermediate', 30, true),
  ((select id from modules where title = 'Forms and Events' and course_id = (select id from courses where slug = 'react-fundamentals')),
   'Event Handling Patterns', 'Synthetic events, event pooling, and handler optimization', 3, 'event-patterns', 'beginner', 25, true),

  -- Module 4: Hooks and Context
  ((select id from modules where title = 'Hooks and Context' and course_id = (select id from courses where slug = 'react-fundamentals')),
   'Custom Hooks', 'Extracting logic into reusable hooks', 1, 'custom-hooks', 'intermediate', 30, true),
  ((select id from modules where title = 'Hooks and Context' and course_id = (select id from courses where slug = 'react-fundamentals')),
   'Context API', 'Creating context, providers, and consuming with useContext', 2, 'context-api', 'intermediate', 35, true),
  ((select id from modules where title = 'Hooks and Context' and course_id = (select id from courses where slug = 'react-fundamentals')),
   'Reducer Pattern', 'useReducer for complex state logic', 3, 'reducer-pattern', 'intermediate', 30, true),

  -- Module 5: React Patterns
  ((select id from modules where title = 'React Patterns' and course_id = (select id from courses where slug = 'react-fundamentals')),
   'Component Composition', 'Slots, render props, and compound components', 1, 'component-composition', 'intermediate', 30, true),
  ((select id from modules where title = 'React Patterns' and course_id = (select id from courses where slug = 'react-fundamentals')),
   'Performance Optimization', 'React.memo, useMemo, useCallback, and profiling', 2, 'performance-optimization', 'advanced', 35, true),
  ((select id from modules where title = 'React Patterns' and course_id = (select id from courses where slug = 'react-fundamentals')),
   'Error Boundaries', 'Catching render errors and graceful degradation', 3, 'error-boundaries', 'intermediate', 25, true)
on conflict (module_id, slug) do update set
  title = excluded.title,
  description = excluded.description,
  position = excluded.position,
  difficulty = excluded.difficulty,
  estimated_minutes = excluded.estimated_minutes,
  published = excluded.published;

-- TypeScript Fundamentals Lessons
insert into lessons (module_id, title, description, position, slug, difficulty, estimated_minutes, published) values
  -- Module 1: TypeScript Basics
  ((select id from modules where title = 'TypeScript Basics' and course_id = (select id from courses where slug = 'typescript-fundamentals')),
   'Basic Types', 'string, number, boolean, null, undefined, any, unknown', 1, 'basic-types', 'beginner', 25, true),
  ((select id from modules where title = 'TypeScript Basics' and course_id = (select id from courses where slug = 'typescript-fundamentals')),
   'Interfaces and Type Aliases', 'Defining object shapes and type vs interface', 2, 'interfaces-type-aliases', 'beginner', 30, true),
  ((select id from modules where title = 'TypeScript Basics' and course_id = (select id from courses where slug = 'typescript-fundamentals')),
   'Type Inference and Narrowing', 'How TypeScript infers types and control flow narrowing', 3, 'type-inference', 'intermediate', 30, true),
  ((select id from modules where title = 'TypeScript Basics' and course_id = (select id from courses where slug = 'typescript-fundamentals')),
   'Union and Intersection Types', 'Combining types with | and &', 4, 'union-intersection', 'intermediate', 25, true),

  -- Module 2: Functions and Generics
  ((select id from modules where title = 'Functions and Generics' and course_id = (select id from courses where slug = 'typescript-fundamentals')),
   'Typed Functions', 'Parameter and return types, optional and default parameters', 1, 'typed-functions', 'beginner', 25, true),
  ((select id from modules where title = 'Functions and Generics' and course_id = (select id from courses where slug = 'typescript-fundamentals')),
   'Generics', 'Type parameters, constraints, and generic utilities', 2, 'generics', 'intermediate', 35, true),
  ((select id from modules where title = 'Functions and Generics' and course_id = (select id from courses where slug = 'typescript-fundamentals')),
   'Utility Types', 'Partial, Required, Pick, Omit, Record, and more', 3, 'utility-types', 'intermediate', 30, true),

  -- Module 3: Advanced Types
  ((select id from modules where title = 'Advanced Types' and course_id = (select id from courses where slug = 'typescript-fundamentals')),
   'Conditional Types', 'T extends U ? X : Y patterns and infer', 1, 'conditional-types', 'advanced', 35, true),
  ((select id from modules where title = 'Advanced Types' and course_id = (select id from courses where slug = 'typescript-fundamentals')),
   'Mapped Types', 'Transforming object types with key remapping', 2, 'mapped-types', 'advanced', 30, true),
  ((select id from modules where title = 'Advanced Types' and course_id = (select id from courses where slug = 'typescript-fundamentals')),
   'Template Literal Types', 'String manipulation at the type level', 3, 'template-literal-types', 'advanced', 25, true),

  -- Module 4: TypeScript with React
  ((select id from modules where title = 'TypeScript with React' and course_id = (select id from courses where slug = 'typescript-fundamentals')),
   'Typing Props and State', 'Component props interfaces and useState generics', 1, 'typing-props-state', 'intermediate', 30, true),
  ((select id from modules where title = 'TypeScript with React' and course_id = (select id from courses where slug = 'typescript-fundamentals')),
   'Typing Hooks and Context', 'useContext, useReducer, and custom hook types', 2, 'typing-hooks-context', 'intermediate', 30, true),
  ((select id from modules where title = 'TypeScript with React' and course_id = (select id from courses where slug = 'typescript-fundamentals')),
   'Advanced Component Patterns', 'Polymorphic components, forwardRef, and component generics', 3, 'advanced-component-patterns', 'advanced', 35, true)
on conflict (module_id, slug) do update set
  title = excluded.title,
  description = excluded.description,
  position = excluded.position,
  difficulty = excluded.difficulty,
  estimated_minutes = excluded.estimated_minutes,
  published = excluded.published;

-- Next.js Fundamentals Lessons
insert into lessons (module_id, title, description, position, slug, difficulty, estimated_minutes, published) values
  -- Module 1: App Router Basics
  ((select id from modules where title = 'App Router Basics' and course_id = (select id from courses where slug = 'nextjs-fundamentals')),
   'Pages and Layouts', 'page.tsx, layout.tsx, and nested routing', 1, 'pages-and-layouts', 'beginner', 30, true),
  ((select id from modules where title = 'App Router Basics' and course_id = (select id from courses where slug = 'nextjs-fundamentals')),
   'Dynamic Routes', 'Dynamic segments, catch-all routes, and route groups', 2, 'dynamic-routes', 'intermediate', 30, true),
  ((select id from modules where title = 'App Router Basics' and course_id = (select id from courses where slug = 'nextjs-fundamentals')),
   'Navigation and Linking', 'next/link, useRouter, and programmatic navigation', 3, 'navigation-linking', 'beginner', 25, true),

  -- Module 2: Server Components
  ((select id from modules where title = 'Server Components' and course_id = (select id from courses where slug = 'nextjs-fundamentals')),
   'Server Components by Default', 'RSC, async components, and data fetching', 1, 'server-components', 'intermediate', 35, true),
  ((select id from modules where title = 'Server Components' and course_id = (select id from courses where slug = 'nextjs-fundamentals')),
   'Streaming and Suspense', 'Loading UI, streaming with Suspense, and error boundaries', 2, 'streaming-suspense', 'intermediate', 30, true),
  ((select id from modules where title = 'Server Components' and course_id = (select id from courses where slug = 'nextjs-fundamentals')),
   'Client Components', '"use directive", interactivity, and composition patterns', 3, 'client-components', 'intermediate', 30, true),

  -- Module 3: Actions and Forms
  ((select id from modules where title = 'Actions and Forms' and course_id = (select id from courses where slug = 'nextjs-fundamentals')),
   'Server Actions', 'Mutations, revalidation, and progressive enhancement', 1, 'server-actions', 'intermediate', 35, true),
  ((select id from modules where title = 'Actions and Forms' and course_id = (select id from courses where slug = 'nextjs-fundamentals')),
   'Form Handling', 'FormData, validation, and optimistic updates', 2, 'form-handling', 'intermediate', 30, true),

  -- Module 4: Authentication and Deployment
  ((select id from modules where title = 'Authentication and Deployment' and course_id = (select id from courses where slug = 'nextjs-fundamentals')),
   'Middleware and Auth', 'Route protection, session management, and redirects', 1, 'middleware-auth', 'intermediate', 30, true),
  ((select id from modules where title = 'Authentication and Deployment' and course_id = (select id from courses where slug = 'nextjs-fundamentals')),
   'Deployment to Vercel', 'Build output, environment variables, and preview deployments', 2, 'deployment-vercel', 'beginner', 25, true)
on conflict (module_id, slug) do update set
  title = excluded.title,
  description = excluded.description,
  position = excluded.position,
  difficulty = excluded.difficulty,
  estimated_minutes = excluded.estimated_minutes,
  published = excluded.published;

-- =====================================================================
-- BACKEND JOURNEY - Complete Curriculum
-- =====================================================================

-- Learning Path: Backend Development
update learning_paths set
  published = true,
  description = 'Build production-ready backend services with Python, Node.js, and modern practices'
where slug = 'backend-basics';

-- Update existing backend courses
update courses set published = true where slug in ('python-basics', 'fastapi-intro');

-- Add new backend courses
insert into courses (path_id, slug, name, description, published) values
  ((select id from learning_paths where slug = 'backend-basics'), 'http-fundamentals', 'HTTP and API Fundamentals', 'Understand HTTP, REST APIs, and request/response lifecycle', true),
  ((select id from learning_paths where slug = 'backend-basics'), 'database-integration', 'Database Integration', 'Connect to databases, ORMs, and query optimization', true),
  ((select id from learning_paths where slug = 'backend-basics'), 'auth-authorization', 'Authentication and Authorization', 'JWT, OAuth, sessions, and role-based access control', true),
  ((select id from learning_paths where slug = 'backend-basics'), 'api-testing', 'API Testing and Debugging', 'Unit, integration, and contract testing for APIs', true),
  ((select id from learning_paths where slug = 'backend-basics'), 'production-backend', 'Production Backend Practices', 'Logging, monitoring, deployment, and observability', true)
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  published = excluded.published;

-- =====================================================================
-- MODULES FOR BACKEND COURSES
-- =====================================================================

-- Update existing Python/Backend modules
update modules set published = true where course_id = (select id from courses where slug = 'python-basics');
update modules set published = true where course_id = (select id from courses where slug = 'fastapi-intro');

-- HTTP Fundamentals Modules
insert into modules (course_id, title, description, position, published) values
  ((select id from courses where slug = 'http-fundamentals'), 'HTTP Basics', 'Request/response, methods, headers, and status codes', 1, true),
  ((select id from courses where slug = 'http-fundamentals'), 'REST API Design', 'Resources, endpoints, HTTP semantics, and versioning', 2, true),
  ((select id from courses where slug = 'http-fundamentals'), 'Request Validation', 'Input validation, serialization, and error responses', 3, true),
  ((select id from courses where slug = 'http-fundamentals'), 'API Security', 'CORS, rate limiting, and secure headers', 4, true)
on conflict (course_id, position) do nothing;

-- Database Integration Modules
insert into modules (course_id, title, description, position, published) values
  ((select id from courses where slug = 'database-integration'), 'SQL Fundamentals Review', 'SELECT, JOINs, and data modeling refresher', 1, true),
  ((select id from courses where slug = 'database-integration'), 'ORMs and Query Builders', 'SQLAlchemy, Prisma, and Drizzle patterns', 2, true),
  ((select id from courses where slug = 'database-integration'), 'Migrations and Seeding', 'Schema evolution, version control, and test data', 3, true),
  ((select id from courses where slug = 'database-integration'), 'Query Optimization', 'Indexes, EXPLAIN, N+1 problems, and connection pooling', 4, true)
on conflict (course_id, position) do nothing;

-- Authentication and Authorization Modules
insert into modules (course_id, title, description, position, published) values
  ((select id from courses where slug = 'auth-authorization'), 'Authentication Fundamentals', 'Password hashing, JWT, sessions, and token refresh', 1, true),
  ((select id from courses where slug = 'auth-authorization'), 'Authorization Patterns', 'RBAC, ABAC, scopes, and resource-level permissions', 2, true),
  ((select id from courses where slug = 'auth-authorization'), 'OAuth and Social Login', 'Google, GitHub providers and PKCE flow', 3, true),
  ((select id from courses where slug = 'auth-authorization'), 'API Security', 'API keys, mTLS, and zero-trust patterns', 4, true)
on conflict (course_id, position) do nothing;

-- API Testing Modules
insert into modules (course_id, title, description, position, published) values
  ((select id from courses where slug = 'api-testing'), 'Unit Testing APIs', 'Testing handlers, mocking dependencies, and fixtures', 1, true),
  ((select id from courses where slug = 'api-testing'), 'Integration Testing', 'Test databases, testcontainers, and contract testing', 2, true),
  ((select id from courses where slug = 'api-testing'), 'Load and Chaos Testing', 'k6, Locust, and resilience patterns', 3, true)
on conflict (course_id, position) do nothing;

-- Production Backend Modules
insert into modules (course_id, title, description, position, published) values
  ((select id from courses where slug = 'production-backend'), 'Logging and Structured Logs', 'JSON logs, correlation IDs, and log levels', 1, true),
  ((select id from courses where slug = 'production-backend'), 'Metrics and Monitoring', 'Prometheus, OpenTelemetry, and alerting', 2, true),
  ((select id from courses where slug = 'production-backend'), 'Deployment Strategies', 'Blue-green, canary, rolling, and feature flags', 3, true),
  ((select id from courses where slug = 'production-backend'), 'Observability and Debugging', 'Distributed tracing, profiling, and incident response', 4, true)
on conflict (course_id, position) do nothing;

-- =====================================================================
-- LESSONS FOR BACKEND
-- =====================================================================

-- Update existing Python/FastAPI lessons
update lessons set published = true, difficulty = 'beginner', estimated_minutes = 30
where module_id in (select id from modules where course_id = (select id from courses where slug = 'python-basics'));
update lessons set published = true, difficulty = 'intermediate', estimated_minutes = 35
where module_id in (select id from modules where course_id = (select id from courses where slug = 'fastapi-intro'));

-- HTTP Fundamentals Lessons
insert into lessons (module_id, title, description, position, slug, difficulty, estimated_minutes, published) values
  -- Module 1: HTTP Basics
  ((select id from modules where title = 'HTTP Basics' and course_id = (select id from courses where slug = 'http-fundamentals')),
   'HTTP Request/Response Cycle', 'Anatomy of HTTP messages, methods, and status codes', 1, 'http-request-response', 'beginner', 25, true),
  ((select id from modules where title = 'HTTP Basics' and course_id = (select id from courses where slug = 'http-fundamentals')),
   'Headers and Content Negotiation', 'Accept, Content-Type, caching, and compression', 2, 'headers-content-negotiation', 'beginner', 25, true),
  ((select id from modules where title = 'HTTP Basics' and course_id = (select id from courses where slug = 'http-fundamentals')),
   'Cookies and Sessions', 'Set-Cookie, HttpOnly, Secure, SameSite, and session management', 3, 'cookies-sessions', 'intermediate', 30, true),

  -- Module 2: REST API Design
  ((select id from modules where title = 'REST API Design' and course_id = (select id from courses where slug = 'http-fundamentals')),
   'Resource-Oriented Design', 'Nouns over verbs, plural nouns, and hierarchy', 1, 'resource-design', 'beginner', 25, true),
  ((select id from modules where title = 'REST API Design' and course_id = (select id from courses where slug = 'http-fundamentals')),
   'HTTP Semantics', 'GET, POST, PUT, PATCH, DELETE, and idempotency', 2, 'http-semantics', 'beginner', 30, true),
  ((select id from modules where title = 'REST API Design' and course_id = (select id from courses where slug = 'http-fundamentals')),
   'Versioning and Evolution', 'URL versioning, header versioning, and backward compatibility', 3, 'api-versioning', 'intermediate', 25, true),
  ((select id from modules where title = 'REST API Design' and course_id = (select id from courses where slug = 'http-fundamentals')),
   'HATEOAS and Hypermedia', 'Links, relations, and discoverable APIs', 4, 'hateoas', 'advanced', 30, true),

  -- Module 3: Request Validation
  ((select id from modules where title = 'Request Validation' and course_id = (select id from courses where slug = 'http-fundamentals')),
   'Input Validation Patterns', 'Schema validation, sanitization, and allow-lists', 1, 'input-validation', 'beginner', 30, true),
  ((select id from modules where title = 'Request Validation' and course_id = (select id from courses where slug = 'http-fundamentals')),
   'Serialization and Deserialization', 'JSON, form data, multipart, and custom parsers', 2, 'serialization', 'intermediate', 30, true),
  ((select id from modules where title = 'Request Validation' and course_id = (select id from courses where slug = 'http-fundamentals')),
   'Error Response Standards', 'RFC 7807 Problem Details, error codes, and i18n', 3, 'error-responses', 'intermediate', 25, true),

  -- Module 4: API Security
  ((select id from modules where title = 'API Security' and course_id = (select id from courses where slug = 'http-fundamentals')),
   'CORS Configuration', 'Origins, methods, headers, and preflight requests', 1, 'cors-configuration', 'intermediate', 25, true),
  ((select id from modules where title = 'API Security' and course_id = (select id from courses where slug = 'http-fundamentals')),
   'Rate Limiting', 'Token bucket, sliding window, and distributed rate limiting', 2, 'rate-limiting', 'intermediate', 30, true),
  ((select id from modules where title = 'API Security' and course_id = (select id from courses where slug = 'http-fundamentals')),
   'Security Headers', 'CSP, HSTS, X-Frame-Options, and secure defaults', 3, 'security-headers', 'intermediate', 25, true)
on conflict (module_id, slug) do update set
  title = excluded.title,
  description = excluded.description,
  position = excluded.position,
  difficulty = excluded.difficulty,
  estimated_minutes = excluded.estimated_minutes,
  published = excluded.published;

-- Database Integration Lessons
insert into lessons (module_id, title, description, position, slug, difficulty, estimated_minutes, published) values
  -- Module 1: SQL Fundamentals Review
  ((select id from modules where title = 'SQL Fundamentals Review' and course_id = (select id from courses where slug = 'database-integration')),
   'Advanced SELECT and Filtering', 'Window functions, CTEs, and complex WHERE clauses', 1, 'advanced-select', 'intermediate', 35, true),
  ((select id from modules where title = 'SQL Fundamentals Review' and course_id = (select id from courses where slug = 'database-integration')),
   'JOINs and Subqueries', 'INNER, LEFT, RIGHT, FULL, lateral joins, and correlated subqueries', 2, 'joins-subqueries', 'intermediate', 35, true),
  ((select id from modules where title = 'SQL Fundamentals Review' and course_id = (select id from courses where slug = 'database-integration')),
   'Aggregation and Analytics', 'GROUP BY, HAVING, window functions, and pivoting', 3, 'aggregation-analytics', 'intermediate', 35, true),

  -- Module 2: ORMs and Query Builders
  ((select id from modules where title = 'ORMs and Query Builders' and course_id = (select id from courses where slug = 'database-integration')),
   'SQLAlchemy Patterns', 'Declarative models, relationships, and session management', 1, 'sqlalchemy-patterns', 'intermediate', 40, true),
  ((select id from modules where title = 'ORMs and Query Builders' and course_id = (select id from courses where slug = 'database-integration')),
   'Prisma and Drizzle', 'Type-safe query builders and modern ORM alternatives', 2, 'prisma-drizzle', 'intermediate', 35, true),
  ((select id from modules where title = 'ORMs and Query Builders' and course_id = (select id from courses where slug = 'database-integration')),
   'N+1 Problem and Eager Loading', 'Selectinload, joinedload, and query optimization', 3, 'nplus1-eager-loading', 'advanced', 35, true),

  -- Module 3: Migrations and Seeding
  ((select id from modules where title = 'Migrations and Seeding' and course_id = (select id from courses where slug = 'database-integration')),
   'Alembic and Migration Patterns', 'Version control, rollback, and zero-downtime migrations', 1, 'alembic-migrations', 'intermediate', 30, true),
  ((select id from modules where title = 'Migrations and Seeding' and course_id = (select id from courses where slug = 'database-integration')),
   'Test Data and Factories', 'Fixtures, factory_boy, and deterministic test data', 2, 'test-data-factories', 'intermediate', 30, true),

  -- Module 4: Query Optimization
  ((select id from modules where title = 'Query Optimization' and course_id = (select id from courses where slug = 'database-integration')),
   'Indexes and EXPLAIN', 'B-tree, hash, GIN, partial, and composite indexes', 1, 'indexes-explain', 'advanced', 35, true),
  ((select id from modules where title = 'Query Optimization' and course_id = (select id from courses where slug = 'database-integration')),
   'Connection Pooling', 'PgBouncer, pool sizing, and prepared statements', 2, 'connection-pooling', 'advanced', 30, true)
on conflict (module_id, slug) do update set
  title = excluded.title,
  description = excluded.description,
  position = excluded.position,
  difficulty = excluded.difficulty,
  estimated_minutes = excluded.estimated_minutes,
  published = excluded.published;

-- Authentication and Authorization Lessons
insert into lessons (module_id, title, description, position, slug, difficulty, estimated_minutes, published) values
  -- Module 1: Authentication Fundamentals
  ((select id from modules where title = 'Authentication Fundamentals' and course_id = (select id from courses where slug = 'auth-authorization')),
   'Password Security', 'Argon2, bcrypt, scrypt, and timing-safe comparison', 1, 'password-security', 'intermediate', 30, true),
  ((select id from modules where title = 'Authentication Fundamentals' and course_id = (select id from courses where slug = 'auth-authorization')),
   'JWT Deep Dive', 'Claims, signing algorithms, validation, and rotation', 2, 'jwt-deep-dive', 'intermediate', 35, true),
  ((select id from modules where title = 'Authentication Fundamentals' and course_id = (select id from courses where slug = 'auth-authorization')),
   'Session Management', 'Server-side sessions, Redis, and token revocation', 3, 'session-management', 'intermediate', 30, true),
  ((select id from modules where title = 'Authentication Fundamentals' and course_id = (select id from courses where slug = 'auth-authorization')),
   'Token Refresh and Rotation', 'Access tokens, refresh tokens, and silent renewal', 4, 'token-refresh', 'intermediate', 30, true),

  -- Module 2: Authorization Patterns
  ((select id from modules where title = 'Authorization Patterns' and course_id = (select id from courses where slug = 'auth-authorization')),
   'Role-Based Access Control', 'Roles, permissions, and hierarchical RBAC', 1, 'rbac', 'intermediate', 30, true),
  ((select id from modules where title = 'Authorization Patterns' and course_id = (select id from courses where slug = 'auth-authorization')),
   'Attribute-Based Access Control', 'Policies, OPA, and fine-grained authorization', 2, 'abac', 'advanced', 35, true),
  ((select id from modules where title = 'Authorization Patterns' and course_id = (select id from courses where slug = 'auth-authorization')),
   'Scopes and Resource Permissions', 'OAuth scopes, resource ownership, and contextual auth', 3, 'scopes-resource-perms', 'intermediate', 30, true),

  -- Module 3: OAuth and Social Login
  ((select id from modules where title = 'OAuth and Social Login' and course_id = (select id from courses where slug = 'auth-authorization')),
   'OAuth 2.0 and OIDC', 'Authorization code flow, PKCE, and token endpoint', 1, 'oauth-oidc', 'intermediate', 35, true),
  ((select id from modules where title = 'OAuth and Social Login' and course_id = (select id from courses where slug = 'auth-authorization')),
   'Social Provider Integration', 'Google, GitHub, Microsoft, and Apple Sign-In', 2, 'social-providers', 'intermediate', 30, true),
  ((select id from modules where title = 'OAuth and Social Login' and course_id = (select id from courses where slug = 'auth-authorization')),
   'PKCE for Public Clients', 'Proof Key for Code Exchange and mobile/SPA security', 3, 'pkce', 'advanced', 30, true),

  -- Module 4: API Security
  ((select id from modules where title = 'API Security' and course_id = (select id from courses where slug = 'auth-authorization')),
   'API Key Management', 'Generation, rotation, scoping, and revocation', 1, 'api-key-management', 'intermediate', 25, true),
  ((select id from modules where title = 'API Security' and course_id = (select id from courses where slug = 'auth-authorization')),
   'mTLS and Certificate Auth', 'Mutual TLS, SPIFFE, and service mesh auth', 2, 'mtls', 'advanced', 30, true),
  ((select id from modules where title = 'API Security' and course_id = (select id from courses where slug = 'auth-authorization')),
   'Zero-Trust Patterns', 'BeyondCorp, service identity, and policy enforcement', 3, 'zero-trust', 'advanced', 35, true)
on conflict (module_id, slug) do update set
  title = excluded.title,
  description = excluded.description,
  position = excluded.position,
  difficulty = excluded.difficulty,
  estimated_minutes = excluded.estimated_minutes,
  published = excluded.published;

-- API Testing Lessons
insert into lessons (module_id, title, description, position, slug, difficulty, estimated_minutes, published) values
  -- Module 1: Unit Testing APIs
  ((select id from modules where title = 'Unit Testing APIs' and course_id = (select id from courses where slug = 'api-testing')),
   'Testing HTTP Handlers', 'httptest, request/response verification, and table-driven tests', 1, 'testing-handlers', 'intermediate', 35, true),
  ((select id from modules where title = 'Unit Testing APIs' and course_id = (select id from courses where slug = 'api-testing')),
   'Mocking Dependencies', 'Interfaces, test doubles, and dependency injection', 2, 'mocking-dependencies', 'intermediate', 35, true),
  ((select id from modules where title = 'Unit Testing APIs' and course_id = (select id from courses where slug = 'api-testing')),
   'Fixtures and Test Helpers', 'Reusable setup, builders, and test data management', 3, 'fixtures-helpers', 'intermediate', 30, true),

  -- Module 2: Integration Testing
  ((select id from modules where title = 'Integration Testing' and course_id = (select id from courses where slug = 'api-testing')),
   'Test Databases', 'Testcontainers, migrations, and transactional tests', 1, 'test-databases', 'intermediate', 40, true),
  ((select id from modules where title = 'Integration Testing' and course_id = (select id from courses where slug = 'api-testing')),
   'Contract Testing', 'Pact, OpenAPI validation, and schema compatibility', 2, 'contract-testing', 'advanced', 35, true),
  ((select id from modules where title = 'Integration Testing' and course_id = (select id from courses where slug = 'api-testing')),
   'End-to-End API Tests', 'Full stack tests, test environments, and CI integration', 3, 'e2e-api-tests', 'advanced', 35, true),

  -- Module 3: Load and Chaos Testing
  ((select id from modules where title = 'Load and Chaos Testing' and course_id = (select id from courses where slug = 'api-testing')),
   'Load Testing with k6', 'Scenarios, thresholds, and result analysis', 1, 'k6-load-testing', 'advanced', 35, true),
  ((select id from modules where title = 'Load and Chaos Testing' and course_id = (select id from courses where slug = 'api-testing')),
   'Chaos Engineering', 'Failure injection, latency, and resilience patterns', 2, 'chaos-engineering', 'advanced', 35, true)
on conflict (module_id, slug) do update set
  title = excluded.title,
  description = excluded.description,
  position = excluded.position,
  difficulty = excluded.difficulty,
  estimated_minutes = excluded.estimated_minutes,
  published = excluded.published;

-- Production Backend Lessons
insert into lessons (module_id, title, description, position, slug, difficulty, estimated_minutes, published) values
  -- Module 1: Logging and Structured Logs
  ((select id from modules where title = 'Logging and Structured Logs' and course_id = (select id from courses where slug = 'production-backend')),
   'Structured Logging', 'JSON logs, fields, levels, and sampling', 1, 'structured-logging', 'intermediate', 30, true),
  ((select id from modules where title = 'Logging and Structured Logs' and course_id = (select id from courses where slug = 'production-backend')),
   'Correlation IDs and Request Tracing', 'Request IDs, baggage, and distributed context', 2, 'correlation-ids', 'intermediate', 30, true),
  ((select id from modules where title = 'Logging and Structured Logs' and course_id = (select id from courses where slug = 'production-backend')),
   'Log Aggregation', 'ELK, Loki, and querying structured logs', 3, 'log-aggregation', 'advanced', 35, true),

  -- Module 2: Metrics and Monitoring
  ((select id from modules where title = 'Metrics and Monitoring' and course_id = (select id from courses where slug = 'production-backend')),
   'Prometheus Metrics', 'Counters, gauges, histograms, and labels', 1, 'prometheus-metrics', 'intermediate', 35, true),
  ((select id from modules where title = 'Metrics and Monitoring' and course_id = (select id from courses where slug = 'production-backend')),
   'OpenTelemetry', 'Auto-instrumentation, custom spans, and context propagation', 2, 'opentelemetry', 'advanced', 40, true),
  ((select id from modules where title = 'Metrics and Monitoring' and course_id = (select id from courses where slug = 'production-backend')),
   'Alerting and SLOs', 'Alert rules, burn rate, and error budgets', 3, 'alerting-slos', 'advanced', 35, true),

  -- Module 3: Deployment Strategies
  ((select id from modules where title = 'Deployment Strategies' and course_id = (select id from courses where slug = 'production-backend')),
   'Blue-Green and Canary', 'Traffic shifting, health checks, and rollback', 1, 'blue-green-canary', 'intermediate', 35, true),
  ((select id from modules where title = 'Deployment Strategies' and course_id = (select id from courses where slug = 'production-backend')),
   'Feature Flags', 'LaunchDarkly, Unleash, and gradual rollouts', 2, 'feature-flags', 'intermediate', 30, true),
  ((select id from modules where title = 'Deployment Strategies' and course_id = (select id from courses where slug = 'production-backend')),
   'Rolling Updates and Kubernetes', 'Deployments, readiness, liveness, and pod disruption budgets', 3, 'kubernetes-rolling', 'advanced', 35, true),

  -- Module 4: Observability and Debugging
  ((select id from modules where title = 'Observability and Debugging' and course_id = (select id from courses where slug = 'production-backend')),
   'Distributed Tracing', 'Trace context, sampling, and trace analysis', 1, 'distributed-tracing', 'advanced', 35, true),
  ((select id from modules where title = 'Observability and Debugging' and course_id = (select id from courses where slug = 'production-backend')),
   'Profiling and Performance', 'Continuous profiling, flame graphs, and bottleneck detection', 2, 'profiling-performance', 'advanced', 35, true),
  ((select id from modules where title = 'Observability and Debugging' and course_id = (select id from courses where slug = 'production-backend')),
   'Incident Response', 'Runbooks, postmortems, and blameless culture', 3, 'incident-response', 'advanced', 30, true)
on conflict (module_id, slug) do update set
  title = excluded.title,
  description = excluded.description,
  position = excluded.position,
  difficulty = excluded.difficulty,
  estimated_minutes = excluded.estimated_minutes,
  published = excluded.published;

-- =====================================================================
-- DATABASE JOURNEY - Complete Curriculum
-- =====================================================================

-- Learning Path: Database Engineering
update learning_paths set
  published = true,
  description = 'Master relational databases, SQL, data modeling, and data engineering'
where slug = 'database-basics';

-- Update existing database courses
update courses set published = true where slug in ('sql-foundations', 'database-design');

-- Add new database courses
insert into courses (path_id, slug, name, description, published) values
  ((select id from learning_paths where slug = 'database-basics'), 'postgresql-advanced', 'Advanced PostgreSQL', 'Advanced PostgreSQL features, performance, and administration', true),
  ((select id from learning_paths where slug = 'database-basics'), 'data-modeling', 'Data Modeling and Design', 'Conceptual, logical, and physical data modeling', true),
  ((select id from learning_paths where slug = 'database-basics'), 'data-engineering', 'Data Engineering Fundamentals', 'ETL, pipelines, warehousing, and streaming', true),
  ((select id from learning_paths where slug = 'database-basics'), 'database-operations', 'Database Operations', 'Backup, recovery, replication, and maintenance', true)
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  published = excluded.published;

-- =====================================================================
-- MODULES FOR DATABASE COURSES
-- =====================================================================

-- Update existing SQL/Database modules
update modules set published = true where course_id = (select id from courses where slug = 'sql-foundations');
update modules set published = true where course_id = (select id from courses where slug = 'database-design');

-- Advanced PostgreSQL Modules
insert into modules (course_id, title, description, position, published) values
  ((select id from courses where slug = 'postgresql-advanced'), 'Advanced SQL', 'Window functions, CTEs, recursive queries, and lateral joins', 1, true),
  ((select id from courses where slug = 'postgresql-advanced'), 'PostgreSQL Internals', 'MVCC, WAL, vacuum, and storage architecture', 2, true),
  ((select id from courses where slug = 'postgresql-advanced'), 'Performance Tuning', 'Indexes, partitioning, parallel query, and caching', 3, true),
  ((select id from courses where slug = 'postgresql-advanced'), 'Advanced Features', 'JSONB, full-text search, extensions, and foreign data wrappers', 4, true)
on conflict (course_id, position) do nothing;

-- Data Modeling Modules
insert into modules (course_id, title, description, position, published) values
  ((select id from courses where slug = 'data-modeling'), 'Conceptual Modeling', 'ER diagrams, entities, relationships, and cardinality', 1, true),
  ((select id from courses where slug = 'data-modeling'), 'Logical Modeling', 'Normalization, 1NF-5NF, and denormalization tradeoffs', 2, true),
  ((select id from courses where slug = 'data-modeling'), 'Physical Modeling', 'Types, constraints, indexes, and partitioning strategies', 3, true),
  ((select id from courses where slug = 'data-modeling'), 'Schema Evolution', 'Migrations, versioning, and backward compatibility', 4, true)
on conflict (course_id, position) do nothing;

-- Data Engineering Modules
insert into modules (course_id, title, description, position, published) values
  ((select id from courses where slug = 'data-engineering'), 'ETL Fundamentals', 'Extract, transform, load patterns and tools', 1, true),
  ((select id from courses where slug = 'data-engineering'), 'Data Pipelines', 'Airflow, Dagster, scheduling, and orchestration', 2, true),
  ((select id from courses where slug = 'data-engineering'), 'Data Warehousing', 'Star schema, fact/dimension tables, and OLAP', 3, true),
  ((select id from courses where slug = 'data-engineering'), 'Streaming and Real-time', 'Kafka, Flink, CDC, and event-driven architecture', 4, true)
on conflict (course_id, position) do nothing;

-- Database Operations Modules
insert into modules (course_id, title, description, position, published) values
  ((select id from courses where slug = 'database-operations'), 'Backup and Recovery', 'pg_dump, pg_basebackup, PITR, and recovery testing', 1, true),
  ((select id from courses where slug = 'database-operations'), 'Replication and HA', 'Streaming replication, logical replication, and Patroni', 2, true),
  ((select id from courses where slug = 'database-operations'), 'Monitoring and Maintenance', 'Vacuum, statistics, bloat, and index maintenance', 3, true),
  ((select id from courses where slug = 'database-operations'), 'Security and Compliance', 'Encryption, auditing, row-level security, and GDPR', 4, true)
on conflict (course_id, position) do nothing;

-- =====================================================================
-- LESSONS FOR DATABASE
-- =====================================================================

-- Update existing SQL/Database Design lessons
update lessons set published = true, difficulty = 'beginner', estimated_minutes = 30
where module_id in (select id from modules where course_id = (select id from courses where slug = 'sql-foundations'));
update lessons set published = true, difficulty = 'intermediate', estimated_minutes = 35
where module_id in (select id from modules where course_id = (select id from courses where slug = 'database-design'));

-- Advanced PostgreSQL Lessons
insert into lessons (module_id, title, description, position, slug, difficulty, estimated_minutes, published) values
  -- Module 1: Advanced SQL
  ((select id from modules where title = 'Advanced SQL' and course_id = (select id from courses where slug = 'postgresql-advanced')),
   'Window Functions', 'ROW_NUMBER, RANK, LAG, LEAD, and frame clauses', 1, 'window-functions', 'intermediate', 40, true),
  ((select id from modules where title = 'Advanced SQL' and course_id = (select id from courses where slug = 'postgresql-advanced')),
   'Recursive CTEs', 'Hierarchical queries, graph traversal, and path finding', 2, 'recursive-ctes', 'advanced', 40, true),
  ((select id from modules where title = 'Advanced SQL' and course_id = (select id from courses where slug = 'postgresql-advanced')),
   'Lateral Joins', 'CROSS JOIN LATERAL, set-returning functions, and lateral subqueries', 3, 'lateral-joins', 'advanced', 35, true),
  ((select id from modules where title = 'Advanced SQL' and course_id = (select id from courses where slug = 'postgresql-advanced')),
   'Advanced Aggregation', 'GROUPING SETS, ROLLUP, CUBE, and percentile_cont', 4, 'advanced-aggregation', 'advanced', 35, true),

  -- Module 2: PostgreSQL Internals
  ((select id from modules where title = 'PostgreSQL Internals' and course_id = (select id from courses where slug = 'postgresql-advanced')),
   'MVCC and Transaction Isolation', 'Visibility, snapshots, and isolation levels', 1, 'mvcc-isolation', 'advanced', 35, true),
  ((select id from modules where title = 'PostgreSQL Internals' and course_id = (select id from courses where slug = 'postgresql-advanced')),
   'WAL and Crash Recovery', 'Write-ahead logging, checkpoints, and recovery', 2, 'wal-recovery', 'advanced', 30, true),
  ((select id from modules where title = 'PostgreSQL Internals' and course_id = (select id from courses where slug = 'postgresql-advanced')),
   'Vacuum and Bloat', 'Dead tuples, autovacuum, and bloat management', 3, 'vacuum-bloat', 'advanced', 30, true),

  -- Module 3: Performance Tuning
  ((select id from modules where title = 'Performance Tuning' and course_id = (select id from courses where slug = 'postgresql-advanced')),
   'Advanced Indexing', 'Partial, expression, BRIN, GIN, GiST, and covering indexes', 1, 'advanced-indexing', 'advanced', 40, true),
  ((select id from modules where title = 'Performance Tuning' and course_id = (select id from courses where slug = 'postgresql-advanced')),
   'Partitioning', 'Range, list, hash partitioning, and partition pruning', 2, 'partitioning', 'advanced', 35, true),
  ((select id from modules where title = 'Performance Tuning' and course_id = (select id from courses where slug = 'postgresql-advanced')),
   'Parallel Query and Caching', 'Parallel workers, shared buffers, and effective_cache_size', 3, 'parallel-query', 'advanced', 30, true),

  -- Module 4: Advanced Features
  ((select id from modules where title = 'Advanced Features' and course_id = (select id from courses where slug = 'postgresql-advanced')),
   'JSONB and Document Queries', 'Operators, indexing, and JSONPath', 1, 'jsonb-queries', 'intermediate', 35, true),
  ((select id from modules where title = 'Advanced Features' and course_id = (select id from courses where slug = 'postgresql-advanced')),
   'Full-Text Search', 'tsvector, tsquery, ranking, and dictionaries', 2, 'full-text-search', 'intermediate', 35, true),
  ((select id from modules where title = 'Advanced Features' and course_id = (select id from courses where slug = 'postgresql-advanced')),
   'Extensions and FDW', 'PostGIS, pg_stat_statements, hypopg, and postgres_fdw', 3, 'extensions-fdw', 'advanced', 30, true)
on conflict (module_id, slug) do update set
  title = excluded.title,
  description = excluded.description,
  position = excluded.position,
  difficulty = excluded.difficulty,
  estimated_minutes = excluded.estimated_minutes,
  published = excluded.published;

-- Data Modeling Lessons
insert into lessons (module_id, title, description, position, slug, difficulty, estimated_minutes, published) values
  -- Module 1: Conceptual Modeling
  ((select id from modules where title = 'Conceptual Modeling' and course_id = (select id from courses where slug = 'data-modeling')),
   'Entity-Relationship Diagrams', 'Entities, attributes, relationships, and Crow''s Foot notation', 1, 'er-diagrams', 'beginner', 30, true),
  ((select id from modules where title = 'Conceptual Modeling' and course_id = (select id from courses where slug = 'data-modeling')),
   'Cardinality and Participation', 'One-to-one, one-to-many, many-to-many, and optionality', 2, 'cardinality-participation', 'beginner', 25, true),
  ((select id from modules where title = 'Conceptual Modeling' and course_id = (select id from courses where slug = 'data-modeling')),
   'Weak Entities and Identifying Relationships', 'Dependent entities, composite keys, and existence dependency', 3, 'weak-entities', 'intermediate', 25, true),
  ((select id from modules where title = 'Conceptual Modeling' and course_id = (select id from courses where slug = 'data-modeling')),
   'Supertype/Subtype and Generalization', 'Inheritance, discriminators, and category entities', 4, 'supertype-subtype', 'intermediate', 30, true),

  -- Module 2: Logical Modeling
  ((select id from modules where title = 'Logical Modeling' and course_id = (select id from courses where slug = 'data-modeling')),
   'First Normal Form', 'Atomic values, repeating groups, and primary keys', 1, '1nf', 'beginner', 25, true),
  ((select id from modules where title = 'Logical Modeling' and course_id = (select id from courses where slug = 'data-modeling')),
   'Second and Third Normal Form', 'Partial dependencies, transitive dependencies, and 2NF/3NF', 2, '2nf-3nf', 'intermediate', 30, true),
  ((select id from modules where title = 'Logical Modeling' and course_id = (select id from courses where slug = 'data-modeling')),
   'BCNF and Higher Normal Forms', 'Boyce-Codd, 4NF, 5NF, and join dependencies', 3, 'bcnf-higher', 'advanced', 35, true),
  ((select id from modules where title = 'Logical Modeling' and course_id = (select id from courses where slug = 'data-modeling')),
   'Denormalization Strategies', 'When to denormalize, materialized views, and tradeoffs', 4, 'denormalization', 'advanced', 30, true),

  -- Module 3: Physical Modeling
  ((select id from modules where title = 'Physical Modeling' and course_id = (select id from courses where slug = 'data-modeling')),
   'Data Types and Constraints', 'Choosing types, CHECK constraints, and domain integrity', 1, 'data-types-constraints', 'intermediate', 30, true),
  ((select id from modules where title = 'Physical Modeling' and course_id = (select id from courses where slug = 'data-modeling')),
   'Indexing Strategies', 'Clustered vs non-clustered, covering indexes, and include columns', 2, 'indexing-strategies', 'intermediate', 35, true),
  ((select id from modules where title = 'Physical Modeling' and course_id = (select id from courses where slug = 'data-modeling')),
   'Partitioning Strategies', 'Horizontal, vertical, and functional partitioning', 3, 'partitioning-strategies', 'advanced', 30, true),

  -- Module 4: Schema Evolution
  ((select id from modules where title = 'Schema Evolution' and course_id = (select id from courses where slug = 'data-modeling')),
   'Additive Migrations', 'Adding columns, tables, and backward-compatible changes', 1, 'additive-migrations', 'intermediate', 25, true),
  ((select id from modules where title = 'Schema Evolution' and course_id = (select id from courses where slug = 'data-modeling')),
   'Destructive Migrations', 'Dropping columns, renaming, and data migration patterns', 2, 'destructive-migrations', 'advanced', 35, true),
  ((select id from modules where title = 'Schema Evolution' and course_id = (select id from courses where slug = 'data-modeling')),
   'Versioning and Tooling', 'Alembic, Flyway, Liquibase, and CI/CD integration', 3, 'versioning-tooling', 'intermediate', 30, true)
on conflict (module_id, slug) do update set
  title = excluded.title,
  description = excluded.description,
  position = excluded.position,
  difficulty = excluded.difficulty,
  estimated_minutes = excluded.estimated_minutes,
  published = excluded.published;

-- Data Engineering Lessons
insert into lessons (module_id, title, description, position, slug, difficulty, estimated_minutes, published) values
  -- Module 1: ETL Fundamentals
  ((select id from modules where title = 'ETL Fundamentals' and course_id = (select id from courses where slug = 'data-engineering')),
   'Extract Patterns', 'Database, API, file, and CDC extraction strategies', 1, 'extract-patterns', 'intermediate', 35, true),
  ((select id from modules where title = 'ETL Fundamentals' and course_id = (select id from courses where slug = 'data-engineering')),
   'Transform Patterns', 'Cleaning, enrichment, aggregation, and type conversion', 2, 'transform-patterns', 'intermediate', 35, true),
  ((select id from modules where title = 'ETL Fundamentals' and course_id = (select id from courses where slug = 'data-engineering')),
   'Load Patterns', 'Bulk insert, upsert, SCD types, and target optimization', 3, 'load-patterns', 'intermediate', 35, true),

  -- Module 2: Data Pipelines
  ((select id from modules where title = 'Data Pipelines' and course_id = (select id from courses where slug = 'data-engineering')),
   'Airflow DAGs', 'Operators, sensors, XComs, and task dependencies', 1, 'airflow-dags', 'intermediate', 40, true),
  ((select id from modules where title = 'Data Pipelines' and course_id = (select id from courses where slug = 'data-engineering')),
   'Dagster and Software-Defined Assets', 'Assets, partitions, and declarative pipelines', 2, 'dagster-assets', 'advanced', 35, true),
  ((select id from modules where title = 'Data Pipelines' and course_id = (select id from courses where slug = 'data-engineering')),
   'Scheduling and Monitoring', 'Cron, timetables, SLAs, and alerting', 3, 'scheduling-monitoring', 'intermediate', 30, true),

  -- Module 3: Data Warehousing
  ((select id from modules where title = 'Data Warehousing' and course_id = (select id from courses where slug = 'data-engineering')),
   'Dimensional Modeling', 'Fact tables, dimension tables, and star/snowflake schemas', 1, 'dimensional-modeling', 'intermediate', 35, true),
  ((select id from modules where title = 'Data Warehousing' and course_id = (select id from courses where slug = 'data-engineering')),
   'Slowly Changing Dimensions', 'SCD Type 0-4, effective dating, and history tracking', 2, 'scd-types', 'advanced', 35, true),
  ((select id from modules where title = 'Data Warehousing' and course_id = (select id from courses where slug = 'data-engineering')),
   'OLAP and Analytics', 'Cube operations, rollup, drill-down, and slice/dice', 3, 'olap-analytics', 'advanced', 30, true),

  -- Module 4: Streaming and Real-time
  ((select id from modules where title = 'Streaming and Real-time' and course_id = (select id from courses where slug = 'data-engineering')),
   'Kafka Fundamentals', 'Topics, partitions, producers, consumers, and consumer groups', 1, 'kafka-fundamentals', 'intermediate', 35, true),
  ((select id from modules where title = 'Streaming and Real-time' and course_id = (select id from courses where slug = 'data-engineering')),
   'Stream Processing', 'Flink, ksqlDB, windowing, and stateful operations', 2, 'stream-processing', 'advanced', 40, true),
  ((select id from modules where title = 'Streaming and Real-time' and course_id = (select id from courses where slug = 'data-engineering')),
   'Change Data Capture', 'Debezium, logical replication, and event sourcing', 3, 'cdc', 'advanced', 35, true)
on conflict (module_id, slug) do update set
  title = excluded.title,
  description = excluded.description,
  position = excluded.position,
  difficulty = excluded.difficulty,
  estimated_minutes = excluded.estimated_minutes,
  published = excluded.published;

-- Database Operations Lessons
insert into lessons (module_id, title, description, position, slug, difficulty, estimated_minutes, published) values
  -- Module 1: Backup and Recovery
  ((select id from modules where title = 'Backup and Recovery' and course_id = (select id from courses where slug = 'database-operations')),
   'Logical Backups', 'pg_dump, pg_dumpall, custom format, and parallel dump', 1, 'logical-backups', 'intermediate', 30, true),
  ((select id from modules where title = 'Backup and Recovery' and course_id = (select id from courses where slug = 'database-operations')),
   'Physical Backups and PITR', 'pg_basebackup, WAL archiving, and point-in-time recovery', 2, 'physical-backups-pitr', 'advanced', 35, true),
  ((select id from modules where title = 'Backup and Recovery' and course_id = (select id from courses where slug = 'database-operations')),
   'Recovery Testing and RTO/RPO', 'Testing restores, recovery objectives, and automation', 3, 'recovery-testing', 'advanced', 30, true),

  -- Module 2: Replication and HA
  ((select id from modules where title = 'Replication and HA' and course_id = (select id from courses where slug = 'database-operations')),
   'Streaming Replication', 'Primary/standby, synchronous, and cascading replication', 1, 'streaming-replication', 'advanced', 35, true),
  ((select id from modules where title = 'Replication and HA' and course_id = (select id from courses where slug = 'database-operations')),
   'Logical Replication', 'Publications, subscriptions, and selective replication', 2, 'logical-replication', 'advanced', 30, true),
  ((select id from modules where title = 'Replication and HA' and course_id = (select id from courses where slug = 'database-operations')),
   'Patroni and Automated Failover', 'DCS, leader election, and cluster management', 3, 'patroni-failover', 'advanced', 35, true),

  -- Module 3: Monitoring and Maintenance
  ((select id from modules where title = 'Monitoring and Maintenance' and course_id = (select id from courses where slug = 'database-operations')),
   'Vacuum and Autovacuum Tuning', 'Cost-based vacuum, freeze, and wraparound prevention', 1, 'vacuum-tuning', 'advanced', 30, true),
  ((select id from modules where title = 'Monitoring and Maintenance' and course_id = (select id from courses where slug = 'database-operations')),
   'Statistics and Query Planning', 'ANALYZE, pg_stat_statements, and plan stability', 2, 'statistics-planning', 'advanced', 30, true),
  ((select id from modules where title = 'Monitoring and Maintenance' and course_id = (select id from courses where slug = 'database-operations')),
   'Bloat and Index Maintenance', 'pg_repack, concurrent index rebuild, and monitoring', 3, 'bloat-index-maintenance', 'advanced', 30, true),

  -- Module 4: Security and Compliance
  ((select id from modules where title = 'Security and Compliance' and course_id = (select id from courses where slug = 'database-operations')),
   'Encryption at Rest and in Transit', 'TLS, pgcrypto, TDE, and key management', 1, 'encryption', 'advanced', 30, true),
  ((select id from modules where title = 'Security and Compliance' and course_id = (select id from courses where slug = 'database-operations')),
   'Auditing and pgaudit', 'Session, object, and DDL auditing', 2, 'auditing', 'advanced', 30, true),
  ((select id from modules where title = 'Security and Compliance' and course_id = (select id from courses where slug = 'database-operations')),
   'Row-Level Security and GDPR', 'RLS policies, data masking, and right to erasure', 3, 'rls-gdpr', 'advanced', 30, true)
on conflict (module_id, slug) do update set
  title = excluded.title,
  description = excluded.description,
  position = excluded.position,
  difficulty = excluded.difficulty,
  estimated_minutes = excluded.estimated_minutes,
  published = excluded.published;

-- =====================================================================
-- CONTENT BLOCKS FOR NEW LESSONS
-- =====================================================================

-- JavaScript Variables lesson content blocks
insert into content_blocks (lesson_id, type, title, content, block_type, block_data, position, published) values
  ((select id from lessons where slug = 'variables-and-data-types'), 'text', 'JavaScript Variables',
   '<p>JavaScript has three ways to declare variables: <code>var</code>, <code>let</code>, and <code>const</code>.</p><h3>Modern Best Practice</h3><p>Use <code>const</code> by default. Use <code>let</code> when you need to reassign. Avoid <code>var</code> in modern code.</p>',
   'paragraph', '{}', 1, true),
  ((select id from lessons where slug = 'variables-and-data-types'), 'code-example', 'Variable Declarations',
   'const name = "Alice";\nlet age = 25;\nconst isStudent = true;\n\n// const prevents reassignment\n// age = 30; // OK with let\n// name = "Bob"; // Error with const',
   'code', '{"language": "javascript"}', 2, true),
  ((select id from lessons where slug = 'variables-and-data-types'), 'text', 'Primitive Data Types',
   '<p>JavaScript has 7 primitive types:</p><ul><li><code>string</code> - Text: <code>"hello"</code></li><li><code>number</code> - Integers and floats: <code>42</code>, <code>3.14</code></li><li><code>bigint</code> - Large integers: <code>9007199254740991n</code></li><li><code>boolean</code> - true/false</li><li><code>undefined</code> - Uninitialized variable</li><li><code>null</code> - Intentional absence of value</li><li><code>symbol</code> - Unique identifiers</li></ul>',
   'paragraph', '{}', 3, true),
  ((select id from lessons where slug = 'variables-and-data-types'), 'knowledge-check', 'Quick Check',
   'What is the difference between <code>null</code> and <code>undefined</code>?',
   'paragraph', '{"answer": "undefined means a variable has been declared but not assigned. null is an explicit assignment meaning no value."}', 4, true);

-- Python Functions lesson content blocks (for python-basics course)
insert into content_blocks (lesson_id, type, title, content, block_type, block_data, position, published) values
  ((select id from lessons where slug = 'functions'), 'text', 'Defining and Calling Functions',
   '<p>A function is a block of code that performs a specific task. Functions help avoid repetition and make code reusable.</p><h3>Function Syntax:</h3><pre><code>def function_name(parameters):\n    # code block\n    return result</code></pre>',
   'paragraph', '{}', 1, true),
  ((select id from lessons where slug = 'functions'), 'code-example', 'Function Examples',
   '# Simple function\ndef greet(name):\n    return f"Hello, {name}!"\n\n# Function with default parameter\ndef greet(name, greeting="Hello"):\n    return f"{greeting}, {name}!"\n\n# Calling functions\nprint(greet("Alice"))\nprint(greet("Bob", "Hi"))',
   'code', '{"language": "python"}', 2, true),
  ((select id from lessons where slug = 'functions'), 'interactive-exercise', 'Python Hello World',
   '',
   'interactive-exercise', '{"challengeTitle": "Python Hello World"}', 3, true)
on conflict do nothing;

-- Update metadata for Python Hello World exercise
update content_blocks
set metadata = jsonb_build_object('challenge_id', (select id from challenges where title = 'Python Hello World' and lesson_id = (select id from lessons where slug = 'functions')))
where lesson_id = (select id from lessons where slug = 'functions')
  and type = 'interactive-exercise'
  and title = 'Python Hello World';

-- SQL SELECT Statement lesson content blocks (for sql-foundations course)
insert into content_blocks (lesson_id, type, title, content, block_type, block_data, position, published) values
  ((select id from lessons where slug = 'select-statement'), 'text', 'Basic SELECT Queries',
   '<p>The SELECT statement is used to select data from a database.</p><h3>Syntax:</h3><pre><code>SELECT column1, column2, ...\nFROM table_name;\n\n-- Select all columns\nSELECT * FROM table_name;</code></pre><h3>Common Clauses:</h3><ul><li><strong>WHERE</strong> - Filter records</li><li><strong>ORDER BY</strong> - Sort results</li><li><strong>LIMIT</strong> - Limit number of rows returned</li></ul>',
   'paragraph', '{}', 1, true),
  ((select id from lessons where slug = 'select-statement'), 'code-example', 'SELECT Examples',
   '-- Select specific columns\nSELECT first_name, last_name FROM users;\n\n-- Select all columns\nSELECT * FROM users;\n\n-- With WHERE clause\nSELECT * FROM users WHERE age > 18;\n\n-- With ORDER BY\nSELECT * FROM users ORDER BY last_name ASC;\n\n-- With LIMIT\nSELECT * FROM users LIMIT 10;',
   'code', '{"language": "sql"}', 2, true),
  ((select id from lessons where slug = 'select-statement'), 'interactive-exercise', 'Basic SELECT Query',
   '',
   'interactive-exercise', '{"challengeTitle": "Basic SELECT Query"}', 3, true)
on conflict do nothing;

-- Update metadata for Basic SELECT Query exercise
update content_blocks
set metadata = jsonb_build_object('challenge_id', (select id from challenges where title = 'Basic SELECT Query' and lesson_id = (select id from lessons where slug = 'select-statement')))
where lesson_id = (select id from lessons where slug = 'select-statement')
  and type = 'interactive-exercise'
  and title = 'Basic SELECT Query';

-- =====================================================================
-- NEW CHALLENGES FOR NEW LESSONS
-- =====================================================================

-- JavaScript Variables Challenge
insert into challenges (type, difficulty, domain_slug, title, description, starter_code, solution, lesson_id, exercise_type, position, published) values
  ('coding', 'beginner', 'frontend', 'JavaScript Variables', 'Create variables of different types and log them',
   '// Create variables of different types\n// TODO: Create a string, number, boolean, null, and undefined\nconst name = \nconst age = \nconst isActive = \nconst nothing = \nlet notDefined;\n\n// Log all variables\nconsole.log(name, age, isActive, nothing, notDefined);',
   'const name = "Alice";\nconst age = 25;\nconst isActive = true;\nconst nothing = null;\nlet notDefined;\n\nconsole.log(name, age, isActive, nothing, notDefined);',
   (select id from lessons where slug = 'variables-and-data-types'),
   'code', 1, true)
on conflict (lesson_id, title) do nothing;

-- JavaScript Functions Challenge
insert into challenges (type, difficulty, domain_slug, title, description, starter_code, solution, lesson_id, exercise_type, position, published) values
  ('coding', 'beginner', 'frontend', 'JavaScript Function', 'Write a function that greets a person by name',
   '// Write a function that takes a name and returns a greeting\n// TODO: Implement the greet function\nfunction greet(name) {\n  // return greeting\n}\n\nconsole.log(greet("Alice"));\nconsole.log(greet("Bob"));',
   'function greet(name) {\n  return `Hello, ${name}!`;\n}\n\nconsole.log(greet("Alice"));\nconsole.log(greet("Bob"));',
   (select id from lessons where slug = 'function-declarations'),
   'code', 1, true)
on conflict (lesson_id, title) do nothing;

-- JavaScript Array Methods Challenge
insert into challenges (type, difficulty, domain_slug, title, description, starter_code, solution, lesson_id, exercise_type, position, published) values
  ('coding', 'intermediate', 'frontend', 'Array Methods', 'Use map, filter, and reduce to process an array',
   'const numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];\n\n// TODO: Use map to double each number\nconst doubled = numbers.map();\n\n// TODO: Use filter to keep only even numbers\nconst evens = numbers.filter();\n\n// TODO: Use reduce to sum all numbers\nconst sum = numbers.reduce();\n\nconsole.log("Doubled:", doubled);\nconsole.log("Evens:", evens);\nconsole.log("Sum:", sum);',
   'const numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];\n\nconst doubled = numbers.map(n => n * 2);\nconst evens = numbers.filter(n => n % 2 === 0);\nconst sum = numbers.reduce((acc, n) => acc + n, 0);\n\nconsole.log("Doubled:", doubled);\nconsole.log("Evens:", evens);\nconsole.log("Sum:", sum);',
   (select id from lessons where slug = 'array-methods'),
   'code', 1, true)
on conflict (lesson_id, title) do nothing;

-- Python Control Flow Challenge
insert into challenges (type, difficulty, domain_slug, title, description, starter_code, solution, lesson_id, exercise_type, position, published) values
  ('coding', 'beginner', 'backend', 'Python Control Flow', 'Use if/elif/else to categorize a number',
   '# Categorize a number as negative, zero, or positive\n# TODO: Implement the categorize function\ndef categorize(n):\n    # return "negative", "zero", or "positive"\n    pass\n\n# Test cases\nprint(categorize(-5))\nprint(categorize(0))\nprint(categorize(42))',
   'def categorize(n):\n    if n < 0:\n        return "negative"\n    elif n == 0:\n        return "zero"\n    else:\n        return "positive"\n\nprint(categorize(-5))\nprint(categorize(0))\nprint(categorize(42))',
   (select id from lessons where slug = 'control-flow'),
   'code', 1, true)
on conflict (lesson_id, title) do nothing;

-- Python Loops Challenge
insert into challenges (type, difficulty, domain_slug, title, description, starter_code, solution, lesson_id, exercise_type, position, published) values
  ('coding', 'beginner', 'backend', 'Python Loops', 'Use for loops to process a list',
   '# TODO: Print each fruit with its index\nfruits = ["apple", "banana", "cherry", "date"]\n\n# Expected output:\n# 0: apple\n# 1: banana\n# 2: cherry\n# 3: date\n\nfor i, fruit in enumerate(fruits):\n    pass  # print here',
   'fruits = ["apple", "banana", "cherry", "date"]\n\nfor i, fruit in enumerate(fruits):\n    print(f"{i}: {fruit}")',
   (select id from lessons where slug = 'loops'),
   'code', 1, true)
on conflict (lesson_id, title) do nothing;

-- Python Hello World Challenge (for python-basics functions lesson)
insert into challenges (type, difficulty, domain_slug, title, description, starter_code, solution, lesson_id, exercise_type, position, published) values
  ('coding', 'beginner', 'backend', 'Python Hello World', 'Write a function that returns "Hello, World!" and call it',
   '# Write your solution here
def hello_world():
    # TODO: Return "Hello, World!"
    pass

# Call the function and print the result
print(hello_world())',
   'def hello_world():
    return "Hello, World!"

print(hello_world())',
   (select id from lessons where slug = 'functions'),
   'code', 1, true)
on conflict (lesson_id, title) do nothing;

-- SQL Basic SELECT Query Challenge (for sql-foundations select-statement lesson)
insert into challenges (type, difficulty, domain_slug, title, description, starter_code, solution, lesson_id, exercise_type, position, published) values
  ('coding', 'beginner', 'database', 'Basic SELECT Query', 'Write a SELECT query to get all users',
   '-- Write your SQL query here
-- Select all columns from the users table
',
   'SELECT * FROM users;',
   (select id from lessons where slug = 'select-statement'),
   'sql', 1, true)
on conflict (lesson_id, title) do nothing;

-- React useState Challenge
insert into challenges (type, difficulty, domain_slug, title, description, starter_code, solution, lesson_id, exercise_type, position, published) values
  ('coding', 'beginner', 'frontend', 'React useState Counter', 'Create a counter component with increment/decrement',
   'import { useState } from "react";\n\nfunction Counter() {\n  // TODO: Add useState for count\n  \n  return (\n    <div>\n      <p>Count: {count}</p>\n      <button onClick={() => setCount(count + 1)}>+</button>\n      <button onClick={() => setCount(count - 1)}>-</button>\n    </div>\n  );\n}',
   'import { useState } from "react";\n\nfunction Counter() {\n  const [count, setCount] = useState(0);\n  \n  return (\n    <div>\n      <p>Count: {count}</p>\n      <button onClick={() => setCount(count + 1)}>+</button>\n      <button onClick={() => setCount(count - 1)}>-</button>\n    </div>\n  );\n}',
   (select id from lessons where slug = 'usestate-hook'),
   'code', 1, true)
on conflict (lesson_id, title) do nothing;

-- React useEffect Challenge
insert into challenges (type, difficulty, domain_slug, title, description, starter_code, solution, lesson_id, exercise_type, position, published) values
  ('coding', 'intermediate', 'frontend', 'React useEffect Timer', 'Create a component that shows elapsed seconds',
   'import { useState, useEffect } from "react";\n\nfunction Timer() {\n  // TODO: Add state for seconds\n  // TODO: Add useEffect to increment every second\n  \n  return <p>Seconds elapsed: {seconds}</p>;\n}',
   'import { useState, useEffect } from "react";\n\nfunction Timer() {\n  const [seconds, setSeconds] = useState(0);\n  \n  useEffect(() => {\n    const interval = setInterval(() => {\n      setSeconds(s => s + 1);\n    }, 1000);\n    \n    return () => clearInterval(interval);\n  }, []);\n  \n  return <p>Seconds elapsed: {seconds}</p>;\n}',
   (select id from lessons where slug = 'useeffect-hook'),
   'code', 1, true)
on conflict (lesson_id, title) do nothing;

-- TypeScript Basic Types Challenge
insert into challenges (type, difficulty, domain_slug, title, description, starter_code, solution, lesson_id, exercise_type, position, published) values
  ('coding', 'beginner', 'frontend', 'TypeScript Basic Types', 'Add type annotations to variables',
   '// TODO: Add type annotations\nlet name = "Alice";\nlet age = 25;\nlet isActive = true;\nlet scores = [90, 85, 95];\nlet user = { name: "Alice", age: 25 };\n\n// Function with typed parameters\nfunction greet(person) {\n  return `Hello, ${person.name}!`;\n}\n\ngreet(user);',
   'let name: string = "Alice";\nlet age: number = 25;\nlet isActive: boolean = true;\nlet scores: number[] = [90, 85, 95];\nlet user: { name: string; age: number } = { name: "Alice", age: 25 };\n\nfunction greet(person: { name: string; age: number }) {\n  return `Hello, ${person.name}!`;\n}\n\ngreet(user);',
   (select id from lessons where slug = 'basic-types'),
   'code', 1, true)
on conflict (lesson_id, title) do nothing;

-- TypeScript Generics Challenge
insert into challenges (type, difficulty, domain_slug, title, description, starter_code, solution, lesson_id, exercise_type, position, published) values
  ('coding', 'intermediate', 'frontend', 'TypeScript Generics', 'Create a generic function that returns the first element',
   '// TODO: Make this function generic\nfunction getFirst(arr) {\n  return arr[0];\n}\n\nconst numbers = [1, 2, 3];\nconst strings = ["a", "b", "c"];\n\nconsole.log(getFirst(numbers)); // should be number\nconsole.log(getFirst(strings)); // should be string',
   'function getFirst<T>(arr: T[]): T | undefined {\n  return arr[0];\n}\n\nconst numbers = [1, 2, 3];\nconst strings = ["a", "b", "c"];\n\nconsole.log(getFirst(numbers));\nconsole.log(getFirst(strings));',
   (select id from lessons where slug = 'generics'),
   'code', 1, true)
on conflict (lesson_id, title) do nothing;

-- HTTP Status Codes Challenge
insert into challenges (type, difficulty, domain_slug, title, description, starter_code, solution, lesson_id, exercise_type, position, published) values
  ('quiz', 'beginner', 'backend', 'HTTP Status Codes', 'Match status codes to their meanings',
   '// Match each status code to its category\n// 200, 201, 400, 401, 404, 500\n\n// TODO: Complete the object\nconst statusCategories = {\n  200: ,\n  201: ,\n  400: ,\n  401: ,\n  404: ,\n  500: \n};',
   'const statusCategories = {\n  200: "success",\n  201: "success",\n  400: "client_error",\n  401: "client_error",\n  404: "client_error",\n  500: "server_error"\n};',
   (select id from lessons where slug = 'http-request-response'),
   'quiz', 1, true)
on conflict (lesson_id, title) do nothing;

-- SQL Window Functions Challenge
insert into challenges (type, difficulty, domain_slug, title, description, starter_code, solution, lesson_id, exercise_type, position, published) values
  ('sql', 'intermediate', 'database', 'Window Functions', 'Rank users by age using ROW_NUMBER',
   '-- TODO: Write a query that ranks users by age (oldest first)\n-- Include: id, first_name, last_name, age, and rank\n\nSELECT \nFROM users\nORDER BY age DESC;',
   'SELECT \n  id,\n  first_name,\n  last_name,\n  age,\n  ROW_NUMBER() OVER (ORDER BY age DESC) as rank\nFROM users\nORDER BY age DESC;',
   (select id from lessons where slug = 'window-functions'),
   'sql', 1, true)
on conflict (lesson_id, title) do nothing;

-- SQL Recursive CTE Challenge
insert into challenges (type, difficulty, domain_slug, title, description, starter_code, solution, lesson_id, exercise_type, position, published) values
  ('sql', 'advanced', 'database', 'Recursive CTE', 'Generate a sequence of numbers 1-10',
   '-- TODO: Write a recursive CTE to generate numbers 1 to 10\n-- Output column: n\n\nWITH RECURSIVE\nSELECT \nFROM \nWHERE ;',
   'WITH RECURSIVE numbers(n) AS (\n  SELECT 1\n  UNION ALL\n  SELECT n + 1 FROM numbers WHERE n < 10\n)\nSELECT n FROM numbers;',
   (select id from lessons where slug = 'recursive-ctes'),
   'sql', 1, true)
on conflict (lesson_id, title) do nothing;

-- PostgreSQL JSONB Challenge
insert into challenges (type, difficulty, domain_slug, title, description, starter_code, solution, lesson_id, exercise_type, position, published) values
  ('sql', 'intermediate', 'database', 'JSONB Queries', 'Query users with JSONB metadata',
   '-- Given a users table with metadata JSONB column\n-- TODO: Find users where metadata->>premium = true\n\nSELECT id, first_name, metadata\nFROM users\nWHERE ;',
   'SELECT id, first_name, metadata\nFROM users\nWHERE metadata->>''premium'' = ''true'';',
   (select id from lessons where slug = 'jsonb-queries'),
   'sql', 1, true)
on conflict (lesson_id, title) do nothing;

-- =====================================================================
-- CHALLENGE TESTS FOR NEW CHALLENGES
-- =====================================================================

-- JavaScript Variables Tests
insert into challenge_tests (challenge_id, description, input, expected) values
  ((select id from challenges where title = 'JavaScript Variables' and lesson_id = (select id from lessons where slug = 'variables-and-data-types')),
   'Variables logged correctly',
   '{}'::jsonb,
   '{"stdout": "Alice 25 true null undefined\\n"}'::jsonb)
on conflict (challenge_id, description) do nothing;

-- JavaScript Function Tests
insert into challenge_tests (challenge_id, description, input, expected) values
  ((select id from challenges where title = 'JavaScript Function' and lesson_id = (select id from lessons where slug = 'function-declarations')),
   'Greets correctly',
   '{}'::jsonb,
   '{"stdout": "Hello, Alice!\\nHello, Bob!\\n"}'::jsonb)
on conflict (challenge_id, description) do nothing;

-- JavaScript Array Methods Tests
insert into challenge_tests (challenge_id, description, input, expected) values
  ((select id from challenges where title = 'Array Methods' and lesson_id = (select id from lessons where slug = 'array-methods')),
   'Map, filter, reduce work correctly',
   '{}'::jsonb,
   '{"stdout": "Doubled: 2,4,6,8,10,12,14,16,18,20\\nEvens: 2,4,6,8,10\\nSum: 55\\n"}'::jsonb)
on conflict (challenge_id, description) do nothing;

-- Python Control Flow Tests
insert into challenge_tests (challenge_id, description, input, expected) values
  ((select id from challenges where title = 'Python Control Flow' and lesson_id = (select id from lessons where slug = 'control-flow')),
   'Categorizes correctly',
   '{}'::jsonb,
   '{"stdout": "negative\\nzero\\npositive\\n"}'::jsonb)
on conflict (challenge_id, description) do nothing;

-- Python Loops Tests
insert into challenge_tests (challenge_id, description, input, expected) values
  ((select id from challenges where title = 'Python Loops' and lesson_id = (select id from lessons where slug = 'loops')),
   'Enumerates correctly',
   '{}'::jsonb,
   '{"stdout": "0: apple\\n1: banana\\n2: cherry\\n3: date\\n"}'::jsonb)
on conflict (challenge_id, description) do nothing;

-- Python Hello World Tests
insert into challenge_tests (challenge_id, description, input, expected) values
  ((select id from challenges where title = 'Python Hello World' and lesson_id = (select id from lessons where slug = 'functions')),
   'Output matches Hello World',
   '{}'::jsonb,
   '{"stdout": "Hello, World!\\n"}'::jsonb)
on conflict (challenge_id, description) do nothing;

-- SQL Basic SELECT Query Tests
insert into challenge_tests (challenge_id, description, input, expected) values
  ((select id from challenges where title = 'Basic SELECT Query' and lesson_id = (select id from lessons where slug = 'select-statement')),
   'Returns all users',
   '{}'::jsonb,
   '[{"id":1,"first_name":"Alice","last_name":"Smith","email":"alice@example.com","age":25},{"id":2,"first_name":"Bob","last_name":"Johnson","email":"bob@example.com","age":30},{"id":3,"first_name":"Charlie","last_name":"Williams","email":"charlie@example.com","age":35}]'::jsonb)
on conflict (challenge_id, description) do nothing;

-- React useState Tests
insert into challenge_tests (challenge_id, description, input, expected) values
  ((select id from challenges where title = 'React useState Counter' and lesson_id = (select id from lessons where slug = 'usestate-hook')),
   'Counter renders and updates',
   '{}'::jsonb,
   '{"rendered": true, "initialCount": 0, "incrementWorks": true, "decrementWorks": true}'::jsonb)
on conflict (challenge_id, description) do nothing;

-- React useEffect Tests
insert into challenge_tests (challenge_id, description, input, expected) values
  ((select id from challenges where title = 'React useEffect Timer' and lesson_id = (select id from lessons where slug = 'useeffect-hook')),
   'Timer increments',
   '{}'::jsonb,
   '{"rendered": true, "initialSeconds": 0, "incrementsAfter1s": true}'::jsonb)
on conflict (challenge_id, description) do nothing;

-- TypeScript Basic Types Tests
insert into challenge_tests (challenge_id, description, input, expected) values
  ((select id from challenges where title = 'TypeScript Basic Types' and lesson_id = (select id from lessons where slug = 'basic-types')),
   'Types compile and function works',
   '{}'::jsonb,
   '{"stdout": "Hello, Alice!\\n", "typesValid": true}'::jsonb)
on conflict (challenge_id, description) do nothing;

-- TypeScript Generics Tests
insert into challenge_tests (challenge_id, description, input, expected) values
  ((select id from challenges where title = 'TypeScript Generics' and lesson_id = (select id from lessons where slug = 'generics')),
   'Generic function works',
   '{}'::jsonb,
   '{"stdout": "1\\na\\n", "typesValid": true}'::jsonb)
on conflict (challenge_id, description) do nothing;

-- HTTP Status Codes Tests
insert into challenge_tests (challenge_id, description, input, expected) values
  ((select id from challenges where title = 'HTTP Status Codes' and lesson_id = (select id from lessons where slug = 'http-request-response')),
   'All status codes categorized',
   '{}'::jsonb,
   '{"correct": true}'::jsonb)
on conflict (challenge_id, description) do nothing;

-- SQL Window Functions Tests
insert into challenge_tests (challenge_id, description, input, expected) values
  ((select id from challenges where title = 'Window Functions' and lesson_id = (select id from lessons where slug = 'window-functions')),
   'Ranks users by age',
   '{}'::jsonb,
   '[{"id":3,"first_name":"Charlie","last_name":"Williams","age":35,"rank":1},{"id":2,"first_name":"Bob","last_name":"Johnson","age":30,"rank":2},{"id":1,"first_name":"Alice","last_name":"Smith","age":25,"rank":3}]'::jsonb)
on conflict (challenge_id, description) do nothing;

-- SQL Recursive CTE Tests
insert into challenge_tests (challenge_id, description, input, expected) values
  ((select id from challenges where title = 'Recursive CTE' and lesson_id = (select id from lessons where slug = 'recursive-ctes')),
   'Generates 1-10',
   '{}'::jsonb,
   '[{"n":1},{"n":2},{"n":3},{"n":4},{"n":5},{"n":6},{"n":7},{"n":8},{"n":9},{"n":10}]'::jsonb)
on conflict (challenge_id, description) do nothing;

-- SQL JSONB Tests
insert into challenge_tests (challenge_id, description, input, expected) values
  ((select id from challenges where title = 'JSONB Queries' and lesson_id = (select id from lessons where slug = 'jsonb-queries')),
   'Finds premium users',
   '{}'::jsonb,
   '[{"id":1,"first_name":"Alice","metadata":{"premium":"true"}},{"id":2,"first_name":"Bob","metadata":{"premium":"true"}}]'::jsonb)
on conflict (challenge_id, description) do nothing;

-- =====================================================================
-- LESSON PREREQUISITES
-- =====================================================================

-- JavaScript fundamentals prerequisites
insert into lesson_prerequisites (lesson_id, prerequisite_lesson_id) values
  -- Functions requires variables
  ((select id from lessons where slug = 'function-declarations'), (select id from lessons where slug = 'variables-and-data-types')),
  -- Control flow requires variables
  ((select id from lessons where slug = 'control-flow'), (select id from lessons where slug = 'variables-and-data-types')),
  -- Loops requires control flow
  ((select id from lessons where slug = 'loops'), (select id from lessons where slug = 'control-flow')),
  -- Array methods requires functions
  ((select id from lessons where slug = 'array-methods'), (select id from lessons where slug = 'function-declarations')),
  -- DOM requires functions
  ((select id from lessons where slug = 'selecting-elements'), (select id from lessons where slug = 'function-declarations')),
  -- Events requires DOM
  ((select id from lessons where slug = 'event-handling'), (select id from lessons where slug = 'selecting-elements')),
  -- Async requires events
  ((select id from lessons where slug = 'promises-async-await'), (select id from lessons where slug = 'event-handling')),
  -- Fetch requires async
  ((select id from lessons where slug = 'fetch-api'), (select id from lessons where slug = 'promises-async-await')),

  -- React prerequisites
  ((select id from lessons where slug = 'props-composition'), (select id from lessons where slug = 'first-component')),
  ((select id from lessons where slug = 'lists-and-keys'), (select id from lessons where slug = 'props-composition')),
  ((select id from lessons where slug = 'conditional-rendering'), (select id from lessons where slug = 'lists-and-keys')),
  ((select id from lessons where slug = 'usestate-hook'), (select id from lessons where slug = 'conditional-rendering')),
  ((select id from lessons where slug = 'useeffect-hook'), (select id from lessons where slug = 'usestate-hook')),
  ((select id from lessons where slug = 'derived-state-memo'), (select id from lessons where slug = 'useeffect-hook')),
  ((select id from lessons where slug = 'controlled-components'), (select id from lessons where slug = 'derived-state-memo')),
  ((select id from lessons where slug = 'form-validation'), (select id from lessons where slug = 'controlled-components')),
  ((select id from lessons where slug = 'event-patterns'), (select id from lessons where slug = 'controlled-components')),
  ((select id from lessons where slug = 'custom-hooks'), (select id from lessons where slug = 'form-validation')),
  ((select id from lessons where slug = 'context-api'), (select id from lessons where slug = 'custom-hooks')),
  ((select id from lessons where slug = 'reducer-pattern'), (select id from lessons where slug = 'context-api')),

  -- TypeScript prerequisites
  ((select id from lessons where slug = 'interfaces-type-aliases'), (select id from lessons where slug = 'basic-types')),
  ((select id from lessons where slug = 'type-inference'), (select id from lessons where slug = 'interfaces-type-aliases')),
  ((select id from lessons where slug = 'union-intersection'), (select id from lessons where slug = 'type-inference')),
  ((select id from lessons where slug = 'typed-functions'), (select id from lessons where slug = 'union-intersection')),
  ((select id from lessons where slug = 'generics'), (select id from lessons where slug = 'typed-functions')),
  ((select id from lessons where slug = 'utility-types'), (select id from lessons where slug = 'generics')),

  -- HTTP Fundamentals prerequisites
  ((select id from lessons where slug = 'headers-content-negotiation'), (select id from lessons where slug = 'http-request-response')),
  ((select id from lessons where slug = 'cookies-sessions'), (select id from lessons where slug = 'headers-content-negotiation')),
  ((select id from lessons where slug = 'resource-design'), (select id from lessons where slug = 'http-request-response')),
  ((select id from lessons where slug = 'http-semantics'), (select id from lessons where slug = 'resource-design')),
  ((select id from lessons where slug = 'api-versioning'), (select id from lessons where slug = 'http-semantics')),

  -- Database Integration prerequisites
  ((select id from lessons where slug = 'joins-subqueries'), (select id from lessons where slug = 'advanced-select')),
  ((select id from lessons where slug = 'aggregation-analytics'), (select id from lessons where slug = 'joins-subqueries')),
  ((select id from lessons where slug = 'sqlalchemy-patterns'), (select id from lessons where slug = 'aggregation-analytics')),
  ((select id from lessons where slug = 'nplus1-eager-loading'), (select id from lessons where slug = 'sqlalchemy-patterns')),

  -- Auth prerequisites
  ((select id from lessons where slug = 'jwt-deep-dive'), (select id from lessons where slug = 'password-security')),
  ((select id from lessons where slug = 'session-management'), (select id from lessons where slug = 'jwt-deep-dive')),
  ((select id from lessons where slug = 'token-refresh'), (select id from lessons where slug = 'session-management')),
  ((select id from lessons where slug = 'rbac'), (select id from lessons where slug = 'token-refresh')),
  ((select id from lessons where slug = 'abac'), (select id from lessons where slug = 'rbac')),

  -- Database advanced prerequisites
  ((select id from lessons where slug = 'recursive-ctes'), (select id from lessons where slug = 'window-functions')),
  ((select id from lessons where slug = 'lateral-joins'), (select id from lessons where slug = 'recursive-ctes')),
  ((select id from lessons where slug = 'advanced-aggregation'), (select id from lessons where slug = 'lateral-joins')),
  ((select id from lessons where slug = 'partitioning'), (select id from lessons where slug = 'advanced-indexing')),

  -- Data Modeling prerequisites
  ((select id from lessons where slug = 'cardinality-participation'), (select id from lessons where slug = 'er-diagrams')),
  ((select id from lessons where slug = 'weak-entities'), (select id from lessons where slug = 'cardinality-participation')),
  ((select id from lessons where slug = '2nf-3nf'), (select id from lessons where slug = '1nf')),
  ((select id from lessons where slug = 'bcnf-higher'), (select id from lessons where slug = '2nf-3nf')),
  ((select id from lessons where slug = 'denormalization'), (select id from lessons where slug = 'bcnf-higher')),
  ((select id from lessons where slug = 'indexing-strategies'), (select id from lessons where slug = 'data-types-constraints')),
  ((select id from lessons where slug = 'destructive-migrations'), (select id from lessons where slug = 'additive-migrations')),

  -- Data Engineering prerequisites
  ((select id from lessons where slug = 'transform-patterns'), (select id from lessons where slug = 'extract-patterns')),
  ((select id from lessons where slug = 'load-patterns'), (select id from lessons where slug = 'transform-patterns')),
  ((select id from lessons where slug = 'dagster-assets'), (select id from lessons where slug = 'airflow-dags')),
  ((select id from lessons where slug = 'scd-types'), (select id from lessons where slug = 'dimensional-modeling')),
  ((select id from lessons where slug = 'stream-processing'), (select id from lessons where slug = 'kafka-fundamentals')),
  ((select id from lessons where slug = 'cdc'), (select id from lessons where slug = 'stream-processing'))
on conflict do nothing;

-- =====================================================================
-- UPDATE EXISTING CHALLENGES WITH POSITION AND PUBLISHED
-- =====================================================================
update challenges set position = 1, published = true where lesson_id is not null and position = 0;

-- Update content_blocks published for existing ones
update content_blocks set published = true where lesson_id in (select id from lessons where published = true);
