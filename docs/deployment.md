# Atlas Deployment Guide

## Prerequisites

- Node.js 18+
- pnpm 8+
- Supabase account
- Vercel account (for deployment)

## Local Development

### 1. Install Dependencies
```bash
pnpm install
```

### 2. Set Up Environment Variables
Create `.env.local` in `apps/web/`:
```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
```

### 3. Start Supabase Locally (Optional)
```bash
supabase start
```

### 4. Run Database Migrations
```bash
supabase db reset
```

### 5. Start Development Server
```bash
pnpm dev
```

## Production Deployment

### 1. Push to GitHub
```bash
git add .
git commit -m "Initial commit"
git push origin main
```

### 2. Connect to Vercel
- Import the GitHub repository in Vercel
- Configure environment variables
- Deploy

### 3. Configure Supabase
- Run migrations on production database
- Set up authentication providers
- Configure storage buckets
- Set up RLS policies

### 4. Environment Variables in Vercel
```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
```

## Free Tier Limitations

### Supabase Free Tier
- 500MB database
- 1GB file storage
- 50MB file upload size
- 2GB bandwidth/month
- 50,000 monthly active users

### Vercel Free Tier
- 100GB bandwidth/month
- 100GB-hours serverless execution
- 1,000 serverless invocations/day
- Automatic HTTPS
- Custom domains

### Optimization for Free Tier
- Use browser-side execution (Pyodide, PGlite)
- Minimize serverless function calls
- Use ISR for static content
- Compress images and assets

## CI/CD Pipeline

GitHub Actions workflow:
1. Install dependencies
2. Run linting
3. Run type checking
4. Run tests
5. Build application
6. Deploy to preview (on PR)
7. Deploy to production (on merge to main)

## Monitoring

- Vercel Analytics for performance
- Supabase Dashboard for database metrics
- Custom logging for application events
