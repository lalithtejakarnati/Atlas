# Atlas API Documentation

## Overview

Atlas uses Supabase for backend services. All API endpoints are server-side functions that interact with PostgreSQL via the Supabase client.

## Authentication

All API endpoints require authentication via Supabase Auth JWT tokens.

```
Authorization: Bearer <JWT_TOKEN>
```

## Content API

### Get Domains
```
GET /api/domains
```
Returns all engineering domains.

### Get Technologies by Domain
```
GET /api/domains/:domain/technologies
```
Returns technologies within a domain.

### Get Learning Path
```
GET /api/paths/:pathId
```
Returns a learning path with its courses.

### Get Course
```
GET /api/courses/:courseId
```
Returns a course with its modules.

### Get Module
```
GET /api/modules/:moduleId
```
Returns a module with its lessons.

### Get Lesson
```
GET /api/lessons/:lessonId
```
Returns a lesson with its content blocks.

## Progress API

### Update Lesson Progress
```
POST /api/progress/lesson
```
Updates progress for a specific lesson.

### Get Course Progress
```
GET /api/progress/course/:courseId
```
Returns aggregated progress for a course.

## Workspace API

### Save Workspace File
```
POST /api/workspace/files
```
Saves a file to a workspace.

### Get Workspace Files
```
GET /api/workspace/:workspaceId/files
```
Returns all files in a workspace.

## Assessment API

### Submit Assessment
```
POST /api/assessments/:assessmentId/submit
```
Submits an assessment.

### Get Competency
```
GET /api/competency/:domain
```
Returns competency level for a domain.

## Projects API

### Create Project
```
POST /api/projects
```
Creates a new project.

### Save Project File
```
POST /api/projects/:projectId/files
```
Saves a file to a project.

## Achievements API

### Get Achievements
```
GET /api/achievements
```
Returns all achievements for the current user.

## Portfolio API

### Get Portfolio
```
GET /api/portfolio
```
Returns the current user's portfolio.

### Update Portfolio
```
PUT /api/portfolio
```
Updates the user's portfolio.

## Error Responses

All API endpoints return consistent error responses:

```json
{
  "error": "Error message",
  "code": "ERROR_CODE"
}
```

Common error codes:
- `UNAUTHORIZED` - Authentication required
- `FORBIDDEN` - Insufficient permissions
- `NOT_FOUND` - Resource not found
- `VALIDATION_ERROR` - Invalid input
- `RATE_LIMITED` - Too many requests
- `SERVER_ERROR` - Internal server error
