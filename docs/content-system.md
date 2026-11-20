# Atlas Content System

## Content Hierarchy

Atlas organizes learning content in a hierarchical structure:

```
Domain → Technology → Learning Path → Course → Module → Lesson → Content Block
```

## Content Block Types

### Video
Instructional video content.
```json
{
  "type": "video",
  "title": "Introduction to HTML",
  "content": "https://youtube.com/watch?v=example",
  "metadata": {
    "duration": 300,
    "provider": "youtube"
  }
}
```

### Text
Written explanations in Markdown.
```json
{
  "type": "text",
  "title": "What is HTML?",
  "content": "# What is HTML?\n\nHTML is..."
}
```

### Diagram
Animated or static diagrams.
```json
{
  "type": "diagram",
  "title": "HTTP Request Flow",
  "content": "<svg>...</svg>",
  "metadata": {
    "animated": true
  }
}
```

### Code Example
Syntax-highlighted code examples.
```json
{
  "type": "code-example",
  "title": "Basic HTML Structure",
  "content": "<!DOCTYPE html>\n<html>...",
  "metadata": {
    "language": "html",
    "highlight": "line 3"
  }
}
```

### Interactive Exercise
Interactive coding exercises.
```json
{
  "type": "interactive-exercise",
  "title": "Try It Yourself",
  "content": "Create a heading element",
  "metadata": {
    "language": "html",
    "expected": "<h1>"
  }
}
```

### Knowledge Check
Multiple-choice or true/false questions.
```json
{
  "type": "knowledge-check",
  "title": "Quick Quiz",
  "content": "What does HTML stand for?",
  "metadata": {
    "options": ["Hyper Text Markup Language", "High Tech Modern Language"],
    "correct": 0
  }
}
```

### Assignment
Practical assignments with requirements.
```json
{
  "type": "assignment",
  "title": "Build a Landing Page",
  "content": "Create a landing page with a hero section and features",
  "metadata": {
    "difficulty": "beginner",
    "estimatedTime": 60
  }
}
```

## Content Management

### Authoring Workflow

1. **Create** - Authors create content in the admin studio
2. **Draft** - Content is saved as draft
3. **Review** - Instructors review content
4. **Publish** - Content is published to the platform
5. **Version** - Version history is maintained

### Licensing

Each piece of content has a license record:
- Original content: Platform license
- External content: Verified usage permission required
- Attribution: Required for all external content

### Quality Checks

Before publishing:
- Technical accuracy review
- Pedagogical review
- Accessibility review
- Licensing verification
