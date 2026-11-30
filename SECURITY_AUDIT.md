# Atlas Platform - Security Audit Checklist

## Overview

This checklist covers the security audit requirements for the Atlas platform before production launch.

**Audit Date**: \_\_\_\_\_\_\_\_
**Auditor**: \_\_\_\_\_\_\_\_
**Status**: ☐ Not Started ☐ In Progress ☐ Complete ☐ Remediation Required

---

## 1. Authentication & Authorization

### 1.1 Authentication
- [ ] **Multi-factor Authentication (MFA)** - MFA enabled for admin accounts
- [ ] **Password Policy** - Minimum 12 chars, complexity requirements, breach checking
- [ ] **Session Management** - Secure, HttpOnly, SameSite cookies; short expiry; rotation
- [ ] **Brute Force Protection** - Rate limiting on auth endpoints (5 req/min)
- [ ] **Account Lockout** - Temporary lockout after failed attempts
- [ ] **Password Reset** - Time-limited, single-use tokens; secure delivery
- [ ] **OAuth Providers** - Verified redirect URIs; PKCE for public clients
- [ ] **Magic Links** - Time-limited (15 min); single-use; secure delivery

### 1.2 Authorization
- [ ] **Role-Based Access Control (RBAC)** - Owner, Admin, Moderator, Member, Guest roles
- [ ] **Resource-Level Permissions** - Users can only access own data unless explicitly shared
- [ ] **API Authorization** - All endpoints verify permissions before data access
- [ ] **Row Level Security (RLS)** - Enabled on all Supabase tables with correct policies
- [ ] **Privilege Escalation Prevention** - No path to elevate privileges
- [ ] **Admin Actions Audit** - All admin actions logged with user, action, timestamp

### 1.3 Session Security
- [ ] **Secure Cookies** - `Secure`, `HttpOnly`, `SameSite=Strict` in production
- [ ] **Session Invalidation** - On password change, security events, logout
- [ ] **Concurrent Session Limits** - Max 5 sessions per user
- [ ] **Device Fingerprinting** - Optional for high-security accounts

---

## 2. Data Protection

### 2.1 Encryption
- [ ] **TLS 1.3** - Enforced for all connections (Vercel + Supabase)
- [ ] **Data at Rest** - Supabase encrypts at rest (AES-256)
- [ ] **Secrets Management** - No secrets in code; use Vercel/Supabase env vars
- [ ] **API Keys** - Rotated quarterly; least privilege scopes
- [ ] **Database Encryption** - Transparent encryption enabled

### 2.2 PII Handling
- [ ] **Data Minimization** - Only collect necessary data
- [ ] **PII Classification** - Documented data inventory with sensitivity levels
- [ ] **Data Retention** - Automated cleanup per retention policies
- [ ] **Right to Erasure** - GDPR deletion endpoint implemented
- [ ] **Data Portability** - GDPR export endpoint implemented
- [ ] **Consent Management** - Granular consent tracking with audit trail

### 2.3 Data Loss Prevention
- [ ] **Backup Strategy** - Daily automated backups; point-in-time recovery
- [ ] **Backup Encryption** - Backups encrypted at rest
- [ ] **Backup Access** - Restricted to authorized personnel only
- [ ] **Disaster Recovery** - RTO < 4 hours, RPO < 1 hour

---

## 3. Application Security

### 3.1 Input Validation
- [ ] **Zod Schemas** - All API inputs validated with Zod
- [ ] **SQL Injection Prevention** - Parameterized queries only (Supabase ORM)
- [ ] **XSS Prevention** - CSP headers; React auto-escaping; sanitization
- [ ] **File Upload Security** - Type validation; size limits; virus scanning; isolated storage
- [ ] **Path Traversal** - Input sanitization for file paths
- [ ] **Command Injection** - No shell commands with user input

### 3.2 Output Encoding
- [ ] **HTML Encoding** - React handles automatically
- [ ] **JSON Encoding** - Proper content-type headers
- [ ] **URL Encoding** - For redirect parameters

### 3.3 Security Headers
- [ ] **Content-Security-Policy** - Strict policy; nonce for inline scripts
- [ ] **X-Frame-Options: DENY** - Prevents clickjacking
- [ ] **X-Content-Type-Options: nosniff** - Prevents MIME sniffing
- [ ] **Referrer-Policy: strict-origin-when-cross-origin**
- [ ] **Permissions-Policy** - Restricted camera, microphone, geolocation
- [ ] **Strict-Transport-Security** - max-age=31536000; includeSubDomains; preload
- [ ] **Cross-Origin-Opener-Policy: same-origin**
- [ ] **Cross-Origin-Resource-Policy: same-origin**

### 3.4 Rate Limiting
- [ ] **Token Bucket Algorithm** - Implemented with Redis backing
- [ ] **Per-Endpoint Limits** - Auth: 5/min, API: 100/min, AI: 20/min
- [ ] **Distributed Rate Limiting** - Shared across instances
- [ ] **Rate Limit Headers** - `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `Retry-After`
- [ ] **DDoS Protection** - Vercel Edge Network + custom limits

---

## 4. API Security

### 4.1 REST API
- [ ] **Authentication Required** - All endpoints except public health/metrics
- [ ] **Authorization Checks** - Every endpoint verifies permissions
- [ ] **Input Validation** - Zod schemas on all inputs
- [ ] **Output Filtering** - No sensitive data in responses
- [ ] **Error Handling** - Generic error messages; no stack traces in production
- [ ] **API Versioning** - URL versioning (`/api/v1/`)

### 4.2 WebSocket/Realtime
- [ ] **Connection Authentication** - Token validated on connect
- [ ] **Channel Authorization** - Users only join authorized channels
- [ ] **Message Validation** - Schema validation on all messages
- [ ] **Rate Limiting** - Per-connection message limits
- [ ] **Connection Limits** - Max connections per user/IP

### 4.3 Third-Party Integrations
- [ ] **Anthropic API** - Server-side only; key rotation; usage monitoring
- [ ] **OpenAI API** - Server-side only; key rotation; usage monitoring
- [ ] **Supabase** - Service role key server-only; RLS for client access
- [ ] **Webhooks** - Signature verification; idempotency keys

---

## 5. Infrastructure Security

### 5.1 Network
- [ ] **VPC/Network Isolation** - Supabase in private network
- [ ] **Firewall Rules** - Only necessary ports open
- [ ] **DDoS Protection** - Vercel Edge + Cloudflare (if used)
- [ ] **CDN Security** - Vercel Edge Network with security headers

### 5.2 Compute
- [ ] **Serverless Functions** - Vercel (isolated, ephemeral)
- [ ] **Function Permissions** - Least privilege IAM roles
- [ ] **Environment Isolation** - Separate staging/production environments
- [ ] **Secrets Rotation** - Automated quarterly rotation

### 5.3 Database (Supabase)
- [ ] **RLS Enabled** - All tables
- [ ] **Connection Pooling** - PgBouncer configured
- [ ] **Audit Logging** - Enabled for all data access
- [ ] **Vacuum/Analyze** - Automated maintenance
- [ ] **Extensions** - Only necessary extensions installed

### 5.4 Monitoring & Logging
- [ ] **Structured Logging** - JSON format; correlation IDs
- [ ] **Security Events** - Auth failures, permission denied, rate limits logged
- [ ] **Log Retention** - 90 days minimum; encrypted
- [ ] **Alerting** - On anomaly detection (failed logins, errors, latency)
- [ ] **SIEM Integration** - Ready for Splunk/Datadog/Sentry

---

## 6. Client-Side Security

### 6.1 Browser Security
- [ ] **CSP** - Strict policy; report-only mode for testing
- [ ] **Subresource Integrity** - For external scripts
- [ ] **Trusted Types** - Enforced for DOM sinks
- [ ] **Cookie Security** - Secure, HttpOnly, SameSite
- [ ] **Storage Security** - No sensitive data in localStorage/sessionStorage

### 6.2 Dependency Security
- [ ] **Dependency Scanning** - `pnpm audit` in CI; Snyk/GitHub Dependabot
- [ ] **Lockfile Integrity** - `pnpm-lock.yaml` committed
- [ ] **Supply Chain** - Only trusted registries; signature verification
- [ ] **Unused Dependencies** - Regular cleanup

---

## 7. Operational Security

### 7.1 Access Control
- [ ] **Principle of Least Privilege** - All access roles documented
- [ ] **Access Reviews** - Quarterly review of all access
- [ ] **Offboarding** - Immediate access revocation
- [ ] **Break-glass Procedures** - Documented emergency access

### 7.2 Incident Response
- [ ] **Runbook** - Documented in DEPLOYMENT.md
- [ ] **Escalation Contacts** - Updated and tested
- [ ] **Communication Plan** - Internal and external templates
- [ ] **Forensics Readiness** - Logs preserved; chain of custody

### 7.3 Vulnerability Management
- [ ] **Scanning Schedule** - Weekly automated; monthly manual
- [ ] **Patch Management** - Critical patches within 24 hours
- [ ] **Penetration Testing** - Annual third-party; quarterly internal
- [ ] **Bug Bounty** - Program established (optional)

---

## 8. Compliance

### 8.1 GDPR (EU)
- [ ] **Lawful Basis** - Documented for each processing activity
- [ ] **Data Protection Impact Assessment** - Completed for high-risk processing
- [ ] **Data Processing Agreements** - With all subprocessors (Supabase, Vercel, Anthropic, OpenAI)
- [ ] **Data Subject Rights** - Export, deletion, rectification, restriction, portability
- [ ] **Privacy Policy** - Updated and accessible
- [ ] **Cookie Consent** - Granular; prior consent for non-essential
- [ ] **Data Transfer** - SCCs for international transfers
- [ ] **Records of Processing** - Maintained (Article 30)

### 8.2 SOC 2 / ISO 27001 Readiness
- [ ] **Access Control** - Formal policy; quarterly reviews
- [ ] **Change Management** - PR reviews; automated testing; deployment logs
- [ ] **Monitoring** - 24/7 alerting; incident response
- [ ] **Risk Assessment** - Annual formal assessment
- [ ] **Vendor Management** - Security reviews for all vendors
- [ ] **Employee Training** - Annual security awareness

### 8.3 Industry Standards
- [ ] **OWASP Top 10** - All mitigated
- [ ] **OWASP ASVS** - Level 2 compliance target
- [ ] **NIST CSF** - Aligned

---

## 9. Testing & Verification

### 9.1 Automated Testing
- [ ] **SAST** - GitHub CodeQL in CI
- [ ] **DAST** - OWASP ZAP in staging
- [ ] **Dependency Scan** - `pnpm audit` + Snyk in CI
- [ ] **Container Scan** - N/A (serverless)
- [ ] **IaC Scan** - N/A (Vercel managed)

### 9.2 Manual Testing
- [ ] **Penetration Test** - Annual third-party
- [ ] **Code Review** - All PRs reviewed; security-focused review for auth/payments
- [ ] **Threat Modeling** - Completed for major features
- [ ] **Red Team Exercise** - Annual (optional)

### 9.3 Regression Testing
- [ ] **Auth Tests** - Login, logout, MFA, password reset, OAuth
- [ ] **Authorization Tests** - RBAC matrix; resource isolation
- [ ] **Input Validation Tests** - XSS, SQLi, path traversal, file upload
- [ ] **Rate Limit Tests** - All limiters verified
- [ ] **Security Header Tests** - All headers present and correct

---

## 10. Documentation

### 10.1 Security Documentation
- [ ] **Architecture Diagram** - With trust boundaries
- [ ] **Data Flow Diagram** - Showing all data movements
- [ ] **Threat Model** - STRIDE analysis for each component
- [ ] **Security Controls Matrix** - Mapping requirements to implementations

### 10.2 Operational Documentation
- [ ] **Incident Response Plan** - In DEPLOYMENT.md
- [ ] **Runbooks** - For common scenarios
- [ ] **Disaster Recovery Plan** - Tested annually
- [ ] **Business Continuity Plan** - Documented

---

## Audit Summary

### Findings

| ID | Severity | Category | Description | Status | Owner | Due Date |
|----|----------|----------|-------------|--------|-------|----------|
| SEC-001 | Critical | Auth | Missing MFA for admin | ☐ Open | | |
| SEC-002 | High | Data | PII in logs | ☐ Open | | |
| SEC-003 | Medium | API | Missing rate limit on endpoint | ☐ Open | | |
| SEC-004 | Low | Headers | CSP report-only mode | ☐ Open | | |

### Risk Assessment

| Risk Level | Count | Acceptable? |
|------------|-------|-------------|
| Critical | 0 | ☐ Yes ☐ No |
| High | 0 | ☐ Yes ☐ No |
| Medium | 0 | ☐ Yes ☐ No |
| Low | 0 | ☐ Yes ☐ No |

### Sign-off

**Security Auditor**: \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_ Date: \_\_\_\_\_\_\_\_

**Engineering Lead**: \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_ Date: \_\_\_\_\_\_\_\_

**Product Owner**: \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_ Date: \_\_\_\_\_\_\_\_

**DPO (if applicable)**: \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_ Date: \_\_\_\_\_\_\_\_

---

## Remediation Tracking

| Finding | Action | Owner | Target Date | Verified |
|---------|--------|-------|-------------|----------|
| SEC-001 | Implement TOTP MFA | | | ☐ |
| SEC-002 | Add PII scrubber to logger | | | ☐ |
| SEC-003 | Add rate limiter to endpoint | | | ☐ |
| SEC-004 | Enable CSP enforcement | | | ☐ |

---

*Checklist Version: 1.0*
*Based on: OWASP ASVS 4.0, NIST 800-53, GDPR, SOC 2*
*Last Review: 2024-01-15*