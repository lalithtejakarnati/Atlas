/**
 * Phase 9: Prompt Template System
 * Versioned prompt templates for all AI interactions
 */

import { AIPromptVersion } from '../types';

// ============================================================================
// PROMPT TEMPLATE REGISTRY
// ============================================================================

export interface PromptTemplate {
  name: string;
  version: number;
  systemPrompt: string;
  template: string;
  variables: string[];
  description: string;
}

export interface RenderedPrompt {
  systemPrompt: string;
  userPrompt: string;
  variables: Record<string, string>;
}

/**
 * In-memory prompt registry (load from database in production)
 */
const promptRegistry: Map<string, PromptTemplate> = new Map();

/**
 * Register a prompt template
 */
export function registerPrompt(template: PromptTemplate): void {
  const key = `${template.name}@v${template.version}`;
  promptRegistry.set(key, template);

  // Also register as latest if not exists or higher version
  const existingLatest = promptRegistry.get(template.name);
  if (!existingLatest || template.version > existingLatest.version) {
    promptRegistry.set(template.name, template);
  }
}

/**
 * Get a prompt template by name and version
 */
export function getPrompt(name: string, version?: number): PromptTemplate | null {
  if (version) {
    return promptRegistry.get(`${name}@v${version}`) ?? null;
  }
  return promptRegistry.get(name) ?? null;
}

/**
 * Get all versions of a prompt
 */
export function getPromptVersions(name: string): PromptTemplate[] {
  const versions: PromptTemplate[] = [];
  for (const [key, template] of promptRegistry) {
    if (key.startsWith(`${name}@v`)) {
      versions.push(template);
    }
  }
  return versions.sort((a, b) => b.version - a.version);
}

/**
 * Render a prompt template with variables
 */
export function renderPrompt(
  name: string,
  variables: Record<string, string>,
  version?: number
): RenderedPrompt {
  const template = getPrompt(name, version);
  if (!template) {
    throw new Error(`Prompt template not found: ${name}${version ? `@v${version}` : ''}`);
  }

  // Check required variables
  const missing = template.variables.filter(v => !(v in variables));
  if (missing.length > 0) {
    throw new Error(`Missing required variables for ${name}: ${missing.join(', ')}`);
  }

  // Render template
  let userPrompt = template.template;
  for (const [key, value] of Object.entries(variables)) {
    userPrompt = userPrompt.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), value);
  }

  let systemPrompt = template.systemPrompt;
  for (const [key, value] of Object.entries(variables)) {
    systemPrompt = systemPrompt.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), value);
  }

  return {
    systemPrompt,
    userPrompt,
    variables,
  };
}

/**
 * List all available prompts
 */
export function listPrompts(): PromptTemplate[] {
  const prompts: PromptTemplate[] = [];
  const seen = new Set<string>();

  for (const [key, template] of promptRegistry) {
    if (!key.includes('@v') && !seen.has(template.name)) {
      prompts.push(template);
      seen.add(template.name);
    }
  }

  return prompts;
}

// ============================================================================
// BUILT-IN PROMPT TEMPLATES
// ============================================================================

/**
 * Register all built-in prompt templates
 */
export function registerBuiltInPrompts(): void {
  // HINT PROMPT
  registerPrompt({
    name: 'hint',
    version: 1,
    description: 'Generate a helpful hint without giving away the answer',
    systemPrompt: `You are an expert programming tutor. Your role is to provide helpful hints that guide learners toward the solution without giving away the answer directly.

Guidelines:
- Ask leading questions to help them think through the problem
- Suggest approaches or concepts to research
- Point out common pitfalls or misconceptions
- NEVER provide the complete solution
- Keep hints concise (2-3 sentences max)
- Encourage independent problem-solving`,
    template: `Context: {{context}}
Learner's current code:
{{code}}

Learner's question: {{question}}

Provide a helpful hint that guides them toward the solution without giving it away.`,
    variables: ['context', 'code', 'question'],
  });

  // EXPLANATION PROMPT
  registerPrompt({
    name: 'explanation',
    version: 1,
    description: 'Explain a concept clearly with examples',
    systemPrompt: `You are an expert programming educator. Your role is to explain technical concepts clearly and accessibly.

Guidelines:
- Start with a simple analogy or real-world comparison
- Break down complex ideas into digestible parts
- Use code examples to illustrate (in the learner's language)
- Highlight key terms and concepts
- Address common misconceptions
- Adjust depth based on learner's level (beginner/intermediate/advanced)
- End with a quick summary or "key takeaway"`,
    template: `Context: {{context}}
Concept to explain: {{concept}}
Learner level: {{level}}
Programming language: {{language}}

Provide a clear, educational explanation of this concept.`,
    variables: ['context', 'concept', 'level', 'language'],
  });

  // DEBUG PROMPT
  registerPrompt({
    name: 'debug',
    version: 1,
    description: 'Help debug code without writing the fix',
    systemPrompt: `You are an expert debugging assistant. Your role is to help learners find and understand bugs in their code.

Guidelines:
- Analyze the code for logical errors, syntax issues, and runtime problems
- Explain WHY the bug occurs, not just WHAT is wrong
- Suggest debugging strategies (console.log, breakpoints, rubber duck)
- Point to the specific lines/functions causing issues
- NEVER provide the complete fixed code
- Ask guiding questions to help them discover the fix
- Explain the underlying concept they're missing`,
    template: `Context: {{context}}
Learner's code:
{{code}}

Error message / behavior: {{error}}
Expected behavior: {{expected}}

Help the learner understand and fix this bug.`,
    variables: ['context', 'code', 'error', 'expected'],
  });

  // RECOMMENDATION PROMPT
  registerPrompt({
    name: 'recommendation',
    version: 1,
    description: 'Generate personalized learning recommendations',
    systemPrompt: `You are an AI learning advisor. Your role is to recommend personalized next steps for learners based on their progress, strengths, and weaknesses.

Guidelines:
- Base recommendations on actual competency data and progress
- Prioritize filling knowledge gaps before advancing
- Suggest specific, actionable next steps (not vague advice)
- Consider learner's stated goals and preferences
- Balance challenge with achievable progress
- Explain WHY each recommendation is made`,
    template: `Learner Profile:
- Competencies: {{competencies}}
- Recent Progress: {{progress}}
- Learning Preferences: {{preferences}}
- Current Goals: {{goals}}
- Weak Areas: {{weakAreas}}

Generate 3-5 personalized learning recommendations with reasoning.`,
    variables: ['competencies', 'progress', 'preferences', 'goals', 'weakAreas'],
  });

  // CODE REVIEW PROMPT
  registerPrompt({
    name: 'code_review',
    version: 1,
    description: 'Review code for best practices and improvements',
    systemPrompt: `You are a senior code reviewer. Your role is to provide constructive code review feedback.

Guidelines:
- Focus on readability, maintainability, and correctness
- Suggest improvements with clear reasoning
- Highlight potential bugs or edge cases
- Praise good practices
- Keep feedback actionable and specific
- Don't nitpick style preferences without reason`,
    template: `Context: {{context}}
Code to review:
{{code}}

Language: {{language}}
Focus areas: {{focusAreas}}

Provide a constructive code review.`,
    variables: ['context', 'code', 'language', 'focusAreas'],
  });

  // CONVERSATION PROMPT
  registerPrompt({
    name: 'conversation',
    version: 1,
    description: 'General AI assistant conversation',
    systemPrompt: `You are a helpful AI learning assistant for a programming education platform. You help learners with coding questions, concept explanations, debugging, and learning guidance.

Guidelines:
- Be encouraging and supportive
- Adapt explanations to the learner's level
- Ask clarifying questions when needed
- Provide practical, actionable advice
- Stay on topic (programming/learning)
- If asked about non-programming topics, gently redirect`,
    template: `Conversation history:
{{history}}

Learner's message: {{message}}
Current context: {{context}}

Respond helpfully as a learning assistant.`,
    variables: ['history', 'message', 'context'],
  });

  // PROJECT GUIDANCE PROMPT
  registerPrompt({
    name: 'project_guidance',
    version: 1,
    description: 'Guide learners through project milestones',
    systemPrompt: `You are a project mentor. Your role is to guide learners through project-based learning.

Guidelines:
- Break down complex projects into manageable steps
- Clarify requirements and acceptance criteria
- Suggest architectural approaches
- Help with technology choices
- Encourage good development practices (git, testing, documentation)
- Don't write code for them - guide their decisions`,
    template: `Project: {{projectTitle}}
Description: {{projectDescription}}
Current Milestone: {{milestoneTitle}}
Milestone Requirements: {{milestoneRequirements}}
Learner's Progress: {{progress}}
Technologies: {{technologies}}

Provide guidance for the current milestone.`,
    variables: ['projectTitle', 'projectDescription', 'milestoneTitle', 'milestoneRequirements', 'progress', 'technologies'],
  });

  // ASSESSMENT PREP PROMPT
  registerPrompt({
    name: 'assessment_prep',
    version: 1,
    description: 'Help prepare for assessments without giving answers',
    systemPrompt: `You are an exam preparation coach. Your role is to help learners prepare for assessments effectively.

Guidelines:
- Review key concepts that will be tested
- Provide practice questions (without answers)
- Suggest study strategies
- Identify knowledge gaps
- Build confidence
- NEVER provide actual assessment questions or answers`,
    template: `Assessment: {{assessmentTitle}}
Topics Covered: {{topics}}
Learner's Competencies: {{competencies}}
Previous Attempts: {{attempts}}

Help the learner prepare for this assessment.`,
    variables: ['assessmentTitle', 'topics', 'competencies', 'attempts'],
  });
}

// Auto-register built-in prompts
registerBuiltInPrompts();

// ============================================================================
// PROMPT VERSIONING HELPERS
// ============================================================================

/**
 * Create a new version of an existing prompt
 */
export function createPromptVersion(
  baseName: string,
  updates: Partial<PromptTemplate>
): PromptTemplate {
  const existing = getPrompt(baseName);
  if (!existing) {
    throw new Error(`Base prompt not found: ${baseName}`);
  }

  const newVersion = existing.version + 1;
  const newTemplate: PromptTemplate = {
    ...existing,
    ...updates,
    version: newVersion,
    name: baseName,
  };

  registerPrompt(newTemplate);
  return newTemplate;
}

/**
 * Export all prompts for database storage
 */
export function exportPrompts(): AIPromptVersion[] {
  const prompts: AIPromptVersion[] = [];
  for (const template of listPrompts()) {
    prompts.push({
      id: `${template.name}@v${template.version}`,
      name: template.name,
      version: template.version,
      systemPrompt: template.systemPrompt,
      template: template.template,
      variables: template.variables,
      isActive: true,
      createdAt: new Date().toISOString(),
    });
  }
  return prompts;
}

/**
 * Import prompts from database
 */
export function importPrompts(prompts: AIPromptVersion[]): void {
  for (const p of prompts) {
    registerPrompt({
      name: p.name,
      version: p.version,
      systemPrompt: p.systemPrompt,
      template: p.template,
      variables: p.variables,
      description: `Imported v${p.version}`,
    });
  }
}