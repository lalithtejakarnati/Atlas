# Atlas Assessment System

## Assessment Philosophy

Atlas assessments measure practical competency, not merely lesson completion. The system uses evidence-based evaluation with meaningful competency labels.

## Assessment Types

### Knowledge Checks
Quick quizzes embedded in lessons to verify understanding.

### Coding Challenges
Practical coding exercises with automated test verification.

### Debugging Challenges
Find and fix bugs in existing code.

### Technical Explanations
Write detailed explanations of engineering concepts.

### Project Evaluations
Assess completed projects against rubric criteria.

### Scenario Simulations
Real-world engineering scenarios requiring practical decisions.

### Practical Assessments
Comprehensive evaluations of engineering capability.

## Competency Labels

| Label | Meaning |
|-------|---------|
| Demonstrated | Can independently perform the skill |
| Developing | Can perform with guidance and practice |
| Needs Practice | Requires focused practice to develop |
| Not Yet Assessed | No evidence available yet |

Course completion badges are NOT presented as proof of independent engineering proficiency.

## Rubric-Based Evaluation

Each assessment uses a rubric with weighted criteria:

```json
{
  "rubric": [
    {
      "id": "1",
      "name": "Code Quality",
      "description": "Clean, readable, well-structured code",
      "weight": 0.3
    },
    {
      "id": "2",
      "name": "Functionality",
      "description": "Meets all requirements",
      "weight": 0.4
    },
    {
      "id": "3",
      "name": "Testing",
      "description": "Includes appropriate tests",
      "weight": 0.3
    }
  ]
}
```

## Evidence-Based Assessment

Competency is determined by:
1. Practical project work
2. Challenge completions
3. Assessment submissions
4. Code review participation
5. Technical explanations

## Security

- Answer keys and grading logic are protected server-side
- Unpublished assessment data is not accessible to students
- Browser-submitted scores are validated server-side
- Row Level Security prevents unauthorized access

## Assessment History

Students can review:
- All completed assessments
- Competency progression over time
- Evidence supporting each competency
- Areas for improvement
