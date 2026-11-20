# Atlas Security Documentation

## Security Architecture

Atlas follows a defense-in-depth approach with multiple layers of security:

1. **Authentication Layer**: Supabase Auth with JWT
2. **Authorization Layer**: Role-Based Access Control (RBAC)
3. **Database Layer**: Row Level Security (RLS)
4. **Application Layer**: Input validation and output encoding
5. **Execution Layer**: Browser sandbox isolation

## Authentication

### Supabase Auth
- JWT-based authentication
- Email/password with password hashing
- Optional OAuth providers (GitHub, Google)
- Secure session management

### Session Management
- JWT tokens stored in HTTP-only cookies
- Token refresh on activity
- Automatic session expiration

## Authorization

### Role-Based Access Control

| Role | Permissions |
|------|-------------|
| Student | View content, save progress, create projects |
| Instructor | Create/edit content, review assessments |
| Admin | Full system access |

### Row Level Security (RLS)

All database tables have RLS policies to ensure data isolation:

```sql
-- Example: User can only see their own progress
create policy "lesson_progress_own" on lesson_progress
for all using (auth.uid() = user_id);
```

## Input Validation

All user inputs are validated using Zod schemas:

```typescript
const workspaceFileSchema = z.object({
  path: z.string().max(255),
  content: z.string().max(100000),
  language: z.enum(['javascript', 'typescript', 'python', 'sql', 'html', 'css']),
});
```

## Output Encoding

All user-generated content is sanitized before rendering:
- HTML content is sanitized with DOMPurify
- Markdown is rendered with safe defaults
- URLs are validated before use

## Execution Sandbox Security

### Browser-Based Execution
Code execution happens entirely in the browser:
- **No server-side code execution**
- **Web Worker isolation** from main thread
- **Message passing** for communication
- **Resource limits** (memory, execution time)

### Isolation Boundaries
```
Main Thread ──postMessage──► Web Worker ──postMessage──► Pyodide/PGlite
    │                            │
    │                    ┌───────┴───────┐
    │                    │   Isolated    │
    │                    │   Runtime     │
    │                    │               │
    │                    │ • No DOM      │
    │                    │ • No network  │
    │                    │ • Limited     │
    │                    │   memory      │
    │                    └───────────────┘
```

### Security Limitations
- **Not a security boundary**: Browser-based execution cannot be considered a security boundary
- **No network isolation**: User code could theoretically make network requests
- **Resource limits**: Enforced but not guaranteed
- **Documentation**: Clearly documented limitations

## Content Security Policy

```
Content-Security-Policy:
  default-src 'self';
  script-src 'self' 'unsafe-inline' 'unsafe-eval';
  style-src 'self' 'unsafe-inline';
  img-src 'self' data: https:;
  connect-src 'self' https://*.supabase.co wss://*.supabase.co;
  worker-src 'self' blob:;
```

## Data Protection

### Private Data
- User workspace files (RLS-protected)
- Assessment answers (RLS-protected)
- Grading keys (server-side only)
- Unpublished content (admin-only)
- Personal profile information (user-controlled visibility)

### Secrets Management
- No secrets in browser code
- Environment variables for server-side configuration
- Service role keys never exposed to client

## Rate Limiting

Rate limiting is applied at the API gateway level:
- Authentication attempts: 5 per minute per IP
- Content submissions: 10 per minute per user
- File uploads: 5 per minute per user

## Security Testing

### Automated Tests
- RLS policy verification tests
- Input validation tests
- XSS prevention tests
- Authentication flow tests

### Manual Review
- Security code review for all new features
- Penetration testing before release
- Dependency vulnerability scanning

## Incident Response

1. **Detection**: Automated monitoring for suspicious activity
2. **Containment**: Immediate isolation of affected systems
3. **Investigation**: Root cause analysis
4. **Recovery**: Data restoration and system hardening
5. **Communication**: User notification if data exposed
