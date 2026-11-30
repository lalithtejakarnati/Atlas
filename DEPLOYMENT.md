# Atlas Platform - Deployment Guide

## Overview

This guide covers deploying the Atlas platform to production. The application is a Next.js 15 application with Supabase backend, deployed on Vercel.

## Prerequisites

- Node.js 20.x
- pnpm 9.x
- Vercel account
- Supabase project
- Anthropic API key
- OpenAI API key
- GitHub repository with Actions enabled

## Environment Variables

### Required (Production)

| Variable | Description | Example |
|----------|-------------|---------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | `https://xxx.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anonymous key | `eyJ...` |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key (server-only) | `eyJ...` |
| `NEXTAUTH_SECRET` | NextAuth.js secret (32+ chars) | `openssl rand -base64 32` |
| `NEXTAUTH_URL` | Production callback URL | `https://app.example.com` |
| `ANTHROPIC_API_KEY` | Anthropic API key | `sk-ant-...` |
| `OPENAI_API_KEY` | OpenAI API key | `sk-...` |

### Optional

| Variable | Description | Default |
|----------|-------------|---------|
| `NEXT_PUBLIC_APP_URL` | Public app URL | `NEXTAUTH_URL` |
| `APP_VERSION` | Application version | `1.0.0` |
| `LOG_LEVEL` | Log level | `info` |
| `SENTRY_DSN` | Sentry error tracking | - |
| `REDIS_URL` | Redis for rate limiting | - |
| `AWS_ACCESS_KEY_ID` | AWS for file uploads | - |
| `AWS_SECRET_ACCESS_KEY` | AWS secret | - |
| `AWS_REGION` | AWS region | `us-east-1` |
| `S3_BUCKET_NAME` | S3 bucket | - |
| `SMTP_HOST` | Email SMTP host | - |
| `SMTP_PORT` | Email SMTP port | `587` |
| `SMTP_USER` | Email username | - |
| `SMTP_PASSWORD` | Email password | - |
| `EMAIL_FROM` | From email address | - |
| `ENABLE_AI_FEATURES` | Enable AI features | `true` |
| `ENABLE_COLLABORATION` | Enable real-time collab | `true` |
| `ENABLE_WHITEBOARD` | Enable whiteboard | `true` |

## Local Development

```bash
# Install dependencies
pnpm install

# Copy environment template
cp .env.example .env.local

# Fill in your values in .env.local

# Run development server
pnpm dev

# Run tests
pnpm test
pnpm test:e2e

# Type check
pnpm typecheck

# Lint
pnpm lint
```

## Database Setup

### Supabase Migration

```bash
# Install Supabase CLI
pnpm add -g supabase

# Login
supabase login

# Link to project
supabase link --project-ref YOUR_PROJECT_REF

# Push migrations
supabase db push

# Or apply specific migration
supabase migration up
```

### Required Database Extensions

```sql
-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "vector"; -- For embeddings
```

### Row Level Security

All tables have RLS enabled. Policies are defined in migrations.

## Build Process

```bash
# Production build
pnpm build

# Output is in .next/
# Static assets in .next/static/
# Serverless functions in .next/server/
```

## Vercel Deployment

### Automatic (via GitHub Actions)

1. Connect repository to Vercel
2. Configure environment variables in Vercel dashboard
3. Push to main branch triggers deployment

### Manual

```bash
# Install Vercel CLI
pnpm add -g vercel

# Login
vercel login

# Deploy
vercel --prod
```

### Vercel Configuration

The `vercel.json` is not needed - Next.js 15 auto-detects configuration.

**Important**: Set `NEXTAUTH_URL` to your production URL in Vercel environment variables.

## Health Checks

### Endpoints

- `GET /api/health` - Full health check
- `GET /api/health?probe=live` - Liveness probe (Kubernetes)
- `GET /api/health?probe=ready` - Readiness probe (Kubernetes)

### Expected Responses

**Healthy (200):**
```json
{
  "status": "healthy",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "version": "1.0.0",
  "uptime": 3600,
  "checks": {
    "database": { "status": "healthy", "latency": 45 },
    "auth": { "status": "healthy", "latency": 32 },
    "storage": { "status": "healthy", "latency": 28 },
    "realtime": { "status": "healthy", "latency": 15 },
    "ai": { "status": "healthy", "latency": 0 }
  }
}
```

**Degraded (200):**
```json
{
  "status": "degraded",
  "checks": {
    "ai": { "status": "degraded", "message": "OPENAI_API_KEY not configured" }
  }
}
```

**Unhealthy (503):**
```json
{
  "status": "unhealthy",
  "checks": {
    "database": { "status": "unhealthy", "error": "Connection timeout" }
  }
}
```

## Monitoring

### Metrics Endpoint

- `GET /api/metrics` - Prometheus format
- `GET /api/metrics?format=json` - JSON format

### Key Metrics

| Metric | Type | Description |
|--------|------|-------------|
| `http_requests_total` | Counter | Total HTTP requests |
| `http_request_duration_seconds` | Histogram | Request latency |
| `auth_attempts_total` | Counter | Auth attempts by provider/status |
| `db_queries_total` | Counter | Database queries |
| `db_query_duration_seconds` | Histogram | Query latency |
| `active_users` | Gauge | Active users by period |
| `ai_requests_total` | Counter | AI API requests |
| `ai_tokens_used_total` | Counter | AI tokens consumed |
| `rate_limit_blocked_total` | Counter | Blocked requests |
| `errors_total` | Counter | Application errors |

### Alerting Rules (Prometheus)

```yaml
groups:
  - name: atlas-alerts
    rules:
      - alert: HighErrorRate
        expr: rate(errors_total[5m]) > 0.1
        for: 2m
        labels:
          severity: critical
        annotations:
          summary: "High error rate detected"

      - alert: HighLatency
        expr: histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m])) > 2
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "High API latency"

      - alert: DatabaseDown
        expr: up{job="atlas"} == 0
        for: 1m
        labels:
          severity: critical
        annotations:
          summary: "Database unavailable"

      - alert: RateLimitExceeded
        expr: rate(rate_limit_blocked_total[5m]) > 10
        for: 1m
        labels:
          severity: warning
        annotations:
          summary: "High rate limit hits"
```

## Security

### Headers

The application sets the following security headers:

- `Content-Security-Policy` - Restricts resource loading
- `X-Frame-Options: DENY` - Prevents clickjacking
- `X-Content-Type-Options: nosniff` - Prevents MIME sniffing
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy` - Restricts browser features
- `Strict-Transport-Security` - Enforces HTTPS (production)
- `Cross-Origin-Opener-Policy: same-origin`
- `Cross-Origin-Resource-Policy: same-origin`

### Rate Limiting

Pre-configured limiters:
- `auth` - 5 req/min (login, signup)
- `api` - 100 req/min (general API)
- `read` - 200 req/min (GET requests)
- `write` - 50 req/min (POST/PUT/DELETE)
- `ai` - 20 req/min (AI endpoints)
- `websocket` - 30 connections/min
- `upload` - 10 req/min (file uploads)

### CSP Directives

```
default-src 'self';
script-src 'self' 'unsafe-inline' 'unsafe-eval' https://vercel.live;
style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
font-src 'self' data: https://fonts.gstatic.com;
img-src 'self' data: https: blob:;
connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.anthropic.com https://api.openai.com;
frame-ancestors 'none';
base-uri 'self';
form-action 'self';
```

## Rollback Procedure

### Automatic Rollback

GitHub Actions CD pipeline includes automatic rollback on production deployment failure.

### Manual Rollback

```bash
# List deployments
vercel ls

# Rollback to previous deployment
vercel rollback [deployment-url]

# Or promote previous deployment
vercel promote [previous-deployment-url]
```

### Database Rollback

```bash
# List migrations
supabase migration list

# Rollback last migration
supabase migration down

# Or reset to specific version
supabase db reset --version 20240115000000
```

## Troubleshooting

### Build Failures

1. Check Node.js version: `node --version` (must be 20.x)
2. Clear cache: `pnpm store prune && rm -rf .next node_modules && pnpm install`
3. Check TypeScript errors: `pnpm typecheck`

### Runtime Errors

1. Check health endpoint: `curl https://app.example.com/api/health`
2. Check Vercel function logs in dashboard
3. Check Supabase logs in dashboard

### Database Connection Issues

1. Verify `NEXT_PUBLIC_SUPABASE_URL` and keys
2. Check Supabase project is not paused
3. Verify IP allowlist in Supabase dashboard

### Auth Issues

1. Verify `NEXTAUTH_SECRET` is set and consistent
2. Check `NEXTAUTH_URL` matches deployment URL
3. Verify Supabase Auth providers configured

### AI Features Not Working

1. Verify `ANTHROPIC_API_KEY` and `OPENAI_API_KEY`
2. Check API quota in provider dashboards
3. Check `/api/health` for AI provider status

## Maintenance

### Daily

- Monitor health checks
- Check error rates in logs
- Review rate limit metrics

### Weekly

- Review dependency updates: `pnpm outdated`
- Check security advisories: `pnpm audit`
- Review Supabase usage and costs

### Monthly

- Rotate API keys
- Review and update dependencies
- Run full test suite
- Review access logs

### Data Retention Cleanup

Run daily via cron:
```bash
# At 2 AM UTC
0 2 * * * /usr/bin/node /path/to/scripts/data-retention-cleanup.ts
```

## Support Contacts

- **Platform Team**: platform@example.com
- **Security**: security@example.com
- **On-call**: Check PagerDuty schedule

## Runbook: Production Incident

### Severity Levels

- **SEV-1**: Complete outage, data loss, security breach
- **SEV-2**: Major feature down, degraded performance
- **SEV-3**: Minor issue, workaround available

### SEV-1 Response

1. **Acknowledge** within 5 minutes
2. **Assess** impact and scope
3. **Communicate** to stakeholders (Slack #incidents)
4. **Mitigate** - rollback, scale, failover
5. **Resolve** - root cause fix
6. **Postmortem** within 48 hours

### Common Incidents

| Symptom | Likely Cause | Action |
|---------|-------------|--------|
| 503 from health check | Database down | Check Supabase status, restart connections |
| High latency | DB query overload | Check slow queries, add indexes |
| Auth failures | Expired keys | Rotate NEXTAUTH_SECRET, Supabase keys |
| AI timeouts | Provider issues | Check Anthropic/OpenAI status pages |
| Rate limit spikes | Bot traffic | Enable WAF, adjust limiters |

## Compliance

### GDPR

- Data export: `POST /api/compliance/export`
- Data deletion: `POST /api/compliance/delete`
- Consent management: `POST /api/compliance/consent`
- Automated cleanup: Daily cron job

### Security Audit

Run quarterly:
```bash
# Dependency scan
pnpm audit

# SAST
pnpm exec sonar-scanner

# Penetration test (external)
# Schedule with security team
```

---

*Last updated: 2024-01-15*
*Version: 1.0.0*