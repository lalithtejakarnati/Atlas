/**
 * Phase 8: Projects & Portfolio
 * Server-side project validation execution and recording
 */

import { cookies } from 'next/headers';

import { createServerClient } from '@/lib/server/supabase-server';

export type ValidationType = 'automated' | 'manual' | 'ai_assisted';
export type ValidationStatus = 'pending' | 'running' | 'passed' | 'failed' | 'error';

export interface ValidationRule {
  id: string;
  name: string;
  description: string;
  type: 'required_file' | 'required_function' | 'forbidden_pattern' | 'syntax' | 'custom';
  config: Record<string, any>;
  severity: 'error' | 'warning' | 'info';
}

export interface ValidationCheckResult {
  id: string;
  name: string;
  description: string;
  passed: boolean;
  severity: 'error' | 'warning' | 'info';
  details?: string;
  evidence?: Record<string, any>;
}

export interface ValidationResult {
  valid: boolean;
  checks: ValidationCheckResult[];
  summary: {
    total: number;
    passed: number;
    failed: number;
    warnings: number;
  };
}

export interface ProjectValidationRecord {
  id: string;
  learner_project_id: string;
  submission_id?: string;
  validation_type: ValidationType;
  status: ValidationStatus;
  validation_rules: ValidationRule[];
  results: ValidationCheckResult[];
  evidence: Record<string, any>;
  error_message?: string;
  started_at?: string;
  completed_at?: string;
  created_at: string;
  updated_at: string;
}

/**
 * Get validation rules for a project
 */
export async function getProjectValidationRules(projectId: string): Promise<ValidationRule[]> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const { data: project } = await supabase
    .from('projects')
    .select('validation_rules')
    .eq('id', projectId)
    .single();

  // Default validation rules if none configured
  const defaultRules: ValidationRule[] = [
    {
      id: 'required-files',
      name: 'Required Files Present',
      description: 'All required files are included in submission',
      type: 'required_file',
      config: { requiredFiles: project?.validation_rules?.requiredFiles || [] },
      severity: 'error',
    },
    {
      id: 'required-functions',
      name: 'Required Functions Implemented',
      description: 'All required functions are implemented',
      type: 'required_function',
      config: { requiredFunctions: project?.validation_rules?.requiredFunctions || [] },
      severity: 'error',
    },
    {
      id: 'forbidden-patterns',
      name: 'No Forbidden Patterns',
      description: 'Code does not contain forbidden patterns',
      type: 'forbidden_pattern',
      config: { forbiddenPatterns: project?.validation_rules?.forbiddenPatterns || [] },
      severity: 'error',
    },
  ];

  // Merge with project-specific rules if any
  if (project?.validation_rules?.customRules && Array.isArray(project.validation_rules.customRules)) {
    return [...defaultRules, ...project.validation_rules.customRules];
  }

  return defaultRules;
}

/**
 * Execute validation checks against submitted files
 */
export function executeValidation(
  files: Array<{ path: string; content: string; language: string; sizeBytes?: number }>,
  rules: ValidationRule[]
): ValidationResult {
  const checks: ValidationCheckResult[] = [];

  for (const rule of rules) {
    try {
      const checkResults = executeSingleRule(files, rule);
      checks.push(...checkResults);
    } catch (error) {
      checks.push({
        id: rule.id,
        name: rule.name,
        description: rule.description,
        passed: false,
        severity: 'error',
        details: `Validation execution error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      });
    }
  }

  const passed = checks.filter(c => c.passed).length;
  const failed = checks.filter(c => !c.passed && c.severity === 'error').length;
  const warnings = checks.filter(c => !c.passed && c.severity === 'warning').length;

  return {
    valid: failed === 0,
    checks,
    summary: {
      total: checks.length,
      passed,
      failed,
      warnings,
    },
  };
}

/**
 * Execute a single validation rule
 */
function executeSingleRule(
  files: Array<{ path: string; content: string; language: string; sizeBytes?: number }>,
  rule: ValidationRule
): ValidationCheckResult[] {
  switch (rule.type) {
    case 'required_file':
      return checkRequiredFiles(files, rule);
    case 'required_function':
      return checkRequiredFunctions(files, rule);
    case 'forbidden_pattern':
      return checkForbiddenPatterns(files, rule);
    case 'syntax':
      return checkSyntax(files, rule);
    case 'custom':
      return checkCustom(files, rule);
    default:
      return [{
        id: rule.id,
        name: rule.name,
        description: rule.description,
        passed: false,
        severity: 'error',
        details: `Unknown validation rule type: ${rule.type}`,
      }];
  }
}

/**
 * Check required files are present
 */
function checkRequiredFiles(
  files: Array<{ path: string; content: string; language: string; sizeBytes?: number }>,
  rule: ValidationRule
): ValidationCheckResult[] {
  const { requiredFiles } = rule.config;
  if (!requiredFiles || !Array.isArray(requiredFiles)) {
    return [{
      id: rule.id,
      name: rule.name,
      description: rule.description,
      passed: true,
      severity: 'info',
      details: 'No required files configured',
    }];
  }

  const submittedPaths = new Set(files.map(f => f.path));
  const results: ValidationCheckResult[] = [];

  for (const requiredPath of requiredFiles) {
    const passed = submittedPaths.has(requiredPath);
    results.push({
      id: `${rule.id}-${requiredPath}`,
      name: `${rule.name}: ${requiredPath}`,
      description: `Required file ${requiredPath} must be present`,
      passed,
      severity: rule.severity,
      details: passed ? undefined : `Missing required file: ${requiredPath}`,
      evidence: { requiredPath, found: passed },
    });
  }

  return results;
}

/**
 * Check required functions are implemented
 */
function checkRequiredFunctions(
  files: Array<{ path: string; content: string; language: string; sizeBytes?: number }>,
  rule: ValidationRule
): ValidationCheckResult[] {
  const { requiredFunctions } = rule.config;
  if (!requiredFunctions || !Array.isArray(requiredFunctions)) {
    return [{
      id: rule.id,
      name: rule.name,
      description: rule.description,
      passed: true,
      severity: 'info',
      details: 'No required functions configured',
    }];
  }

  const codeFiles = files.filter(f =>
    f.language === 'python' || f.language === 'javascript' || f.language === 'typescript'
  );

  const results: ValidationCheckResult[] = [];

  for (const funcName of requiredFunctions) {
    let found = false;
    let foundIn = '';

    for (const file of codeFiles) {
      // Simple check - look for function definition patterns
      const patterns = [
        new RegExp(`\\bdef\\s+${funcName}\\s*\\(`),
        new RegExp(`\\bfunction\\s+${funcName}\\s*\\(`),
        new RegExp(`\\bconst\\s+${funcName}\\s*=`),
        new RegExp(`\\b${funcName}\\s*:\\s*function`),
      ];

      for (const pattern of patterns) {
        if (pattern.test(file.content)) {
          found = true;
          foundIn = file.path;
          break;
        }
      }
      if (found) break;
    }

    results.push({
      id: `${rule.id}-${funcName}`,
      name: `${rule.name}: ${funcName}`,
      description: `Function ${funcName} must be implemented`,
      passed: found,
      severity: rule.severity,
      details: found ? undefined : `Function ${funcName} not found`,
      evidence: { functionName: funcName, foundIn: found ? foundIn : null },
    });
  }

  return results;
}

/**
 * Check for forbidden patterns
 */
function checkForbiddenPatterns(
  files: Array<{ path: string; content: string; language: string; sizeBytes?: number }>,
  rule: ValidationRule
): ValidationCheckResult[] {
  const { forbiddenPatterns } = rule.config;
  if (!forbiddenPatterns || !Array.isArray(forbiddenPatterns)) {
    return [{
      id: rule.id,
      name: rule.name,
      description: rule.description,
      passed: true,
      severity: 'info',
      details: 'No forbidden patterns configured',
    }];
  }

  const results: ValidationCheckResult[] = [];

  for (const pattern of forbiddenPatterns) {
    let found = false;
    let foundIn = '';
    let matchContext = '';

    for (const file of files) {
      const index = file.content.indexOf(pattern);
      if (index !== -1) {
        found = true;
        foundIn = file.path;
        // Get context around match
        const start = Math.max(0, index - 50);
        const end = Math.min(file.content.length, index + pattern.length + 50);
        matchContext = file.content.slice(start, end);
        break;
      }
    }

    results.push({
      id: `${rule.id}-${pattern.replace(/[^a-zA-Z0-9]/g, '_')}`,
      name: `${rule.name}: "${pattern}"`,
      description: `Pattern "${pattern}" should not be used`,
      passed: !found,
      severity: rule.severity,
      details: found ? `Found in ${foundIn}: ...${matchContext}...` : undefined,
      evidence: { pattern, foundIn: found ? foundIn : null, context: found ? matchContext : null },
    });
  }

  return results;
}

/**
 * Check syntax validity
 */
function checkSyntax(
  files: Array<{ path: string; content: string; language: string; sizeBytes?: number }>,
  rule: ValidationRule
): ValidationCheckResult[] {
  const { pythonSyntax, javascriptSyntax, typescriptSyntax } = rule.config;
  const results: ValidationCheckResult[] = [];

  if (pythonSyntax) {
    const pythonFiles = files.filter(f => f.language === 'python');
    for (const file of pythonFiles) {
      // In a real implementation, this would use a Python parser (pyodide)
      // For now, we'll do a basic check
      try {
        // Basic syntax checks
        let hasSyntaxError = false;
        let errorDetail = '';

        // Check for unmatched parentheses/brackets
        const openParens = (file.content.match(/\(/g) || []).length;
        const closeParens = (file.content.match(/\)/g) || []).length;
        const openBrackets = (file.content.match(/\[/g) || []).length;
        const closeBrackets = (file.content.match(/\]/g) || []).length;
        const openBraces = (file.content.match(/\{/g) || []).length;
        const closeBraces = (file.content.match(/\}/g) || []).length;

        if (openParens !== closeParens || openBrackets !== closeBrackets || openBraces !== closeBraces) {
          hasSyntaxError = true;
          errorDetail = 'Unmatched brackets/parentheses/braces';
        }

        results.push({
          id: `${rule.id}-python-${file.path}`,
          name: `${rule.name}: ${file.path}`,
          description: 'Valid Python syntax',
          passed: !hasSyntaxError,
          severity: rule.severity,
          details: hasSyntaxError ? errorDetail : undefined,
          evidence: { path: file.path, check: 'basic_syntax' },
        });
      } catch (e) {
        results.push({
          id: `${rule.id}-python-${file.path}`,
          name: `${rule.name}: ${file.path}`,
          description: 'Valid Python syntax',
          passed: false,
          severity: 'error',
          details: `Syntax check failed: ${e instanceof Error ? e.message : 'Unknown error'}`,
        });
      }
    }
  }

  if (javascriptSyntax || typescriptSyntax) {
    const jsFiles = files.filter(f => f.language === 'javascript' || f.language === 'typescript');
    for (const file of jsFiles) {
      // Basic JS/TS syntax check
      try {
        let hasSyntaxError = false;
        let errorDetail = '';

        // Check for unmatched brackets
        const openParens = (file.content.match(/\(/g) || []).length;
        const closeParens = (file.content.match(/\)/g) || []).length;
        const openBrackets = (file.content.match(/\[/g) || []).length;
        const closeBrackets = (file.content.match(/\]/g) || []).length;
        const openBraces = (file.content.match(/\{/g) || []).length;
        const closeBraces = (file.content.match(/\}/g) || []).length;

        if (openParens !== closeParens || openBrackets !== closeBrackets || openBraces !== closeBraces) {
          hasSyntaxError = true;
          errorDetail = 'Unmatched brackets/parentheses/braces';
        }

        // Check for basic syntax issues
        if (file.content.includes('const ') && !file.content.includes('=')) {
          // Could be incomplete declaration
        }

        results.push({
          id: `${rule.id}-${file.language}-${file.path}`,
          name: `${rule.name}: ${file.path}`,
          description: `Valid ${file.language} syntax`,
          passed: !hasSyntaxError,
          severity: rule.severity,
          details: hasSyntaxError ? errorDetail : undefined,
          evidence: { path: file.path, check: 'basic_syntax' },
        });
      } catch (e) {
        results.push({
          id: `${rule.id}-${file.language}-${file.path}`,
          name: `${rule.name}: ${file.path}`,
          description: `Valid ${file.language} syntax`,
          passed: false,
          severity: 'error',
          details: `Syntax check failed: ${e instanceof Error ? e.message : 'Unknown error'}`,
        });
      }
    }
  }

  return results;
}

/**
 * Execute custom validation rules
 */
function checkCustom(
  files: Array<{ path: string; content: string; language: string; sizeBytes?: number }>,
  rule: ValidationRule
): ValidationCheckResult[] {
  // Custom rules can be extended with specific logic
  // For now, return a placeholder
  return [{
    id: rule.id,
    name: rule.name,
    description: rule.description,
    passed: true,
    severity: 'info',
    details: 'Custom validation not implemented',
  }];
}

/**
 * Create a new validation record in the database
 */
export async function createValidationRecord(
  learnerProjectId: string,
  validationType: ValidationType,
  validationRules: ValidationRule[],
  submissionId?: string
): Promise<string> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const { data, error } = await supabase
    .from('project_validations')
    .insert({
      learner_project_id: learnerProjectId,
      submission_id: submissionId || null,
      validation_type: validationType,
      status: 'pending',
      validation_rules: validationRules,
      results: [],
      evidence: {},
    })
    .select('id')
    .single();

  if (error) {
    console.error('Error creating validation record:', error);
    throw new Error('Failed to create validation record');
  }

  return data.id;
}

/**
 * Update validation record with running status
 */
export async function updateValidationRunning(validationId: string): Promise<void> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  await supabase
    .from('project_validations')
    .update({
      status: 'running',
      started_at: new Date().toISOString(),
    })
    .eq('id', validationId);
}

/**
 * Update validation record with results
 */
export async function updateValidationResults(
  validationId: string,
  results: ValidationResult,
  status: ValidationStatus,
  errorMessage?: string
): Promise<void> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  await supabase
    .from('project_validations')
    .update({
      status,
      results: results.checks,
      evidence: { summary: results.summary },
      error_message: errorMessage || null,
      completed_at: new Date().toISOString(),
    })
    .eq('id', validationId);
}

/**
 * Run full validation for a learner project
 */
export async function runValidation(
  learnerProjectId: string,
  files: Array<{ path: string; content: string; language: string; sizeBytes?: number }>,
  validationType: ValidationType = 'automated',
  submissionId?: string,
  projectId?: string
): Promise<ValidationResult> {
  // Get learner project to find project_id (if not provided)
  let finalProjectId = projectId;

  if (!finalProjectId) {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    const { data: learnerProject } = await supabase
      .from('learner_projects')
      .select('project_id')
      .eq('id', learnerProjectId)
      .single();

    if (!learnerProject) {
      throw new Error('Learner project not found');
    }

    finalProjectId = learnerProject.project_id;
  }

  // Get validation rules
  const rules = await getProjectValidationRules(finalProjectId!);

  // Create validation record
  const validationId = await createValidationRecord(learnerProjectId, validationType, rules, submissionId);

  // Update to running
  await updateValidationRunning(validationId);

  // Execute validation
  const results = executeValidation(files, rules);

  // Update with results
  await updateValidationResults(validationId, results, results.valid ? 'passed' : 'failed');

  return results;
}

/**
 * Get validation history for a learner project
 */
export async function getValidationHistory(learnerProjectId: string): Promise<ProjectValidationRecord[]> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const { data, error } = await supabase
    .from('project_validations')
    .select('*')
    .eq('learner_project_id', learnerProjectId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching validation history:', error);
    return [];
  }

  return data || [];
}

/**
 * Get validation for a specific submission
 */
export async function getValidationForSubmission(submissionId: string): Promise<ProjectValidationRecord | null> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const { data, error } = await supabase
    .from('project_validations')
    .select('*')
    .eq('submission_id', submissionId)
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  if (error) {
    return null;
  }

  return data;
}