#!/usr/bin/env node
/**
 * Phase 17: Accessibility Audit Script
 * Automated WCAG 2.1 AA compliance checking
 * Run with: pnpm exec tsx scripts/accessibility-audit.ts
 */

import { resolve } from 'path';

import { config } from 'dotenv';
import { chromium, Browser, Page } from 'playwright';

config({ path: resolve(process.cwd(), '.env.local') });
config({ path: resolve(process.cwd(), '.env') });

interface A11yViolation {
  id: string;
  impact: 'critical' | 'serious' | 'moderate' | 'minor';
  description: string;
  help: string;
  helpUrl: string;
  nodes: Array<{
    target: string[];
    html: string;
    failureSummary: string;
  }>;
}

interface AuditResult {
  url: string;
  timestamp: string;
  violations: A11yViolation[];
  passes: number;
  incomplete: number;
  score: number;
}

const BASE_URL = process.env.AUDIT_BASE_URL || 'http://localhost:3000';

const PAGES_TO_AUDIT = [
  { path: '/', name: 'Home' },
  { path: '/auth/signin', name: 'Sign In' },
  { path: '/auth/signup', name: 'Sign Up' },
  { path: '/rooms', name: 'Rooms List' },
  { path: '/assessments', name: 'Assessments' },
  { path: '/profile', name: 'Profile' },
  { path: '/settings', name: 'Settings' },
];

async function injectAxe(page: Page): Promise<void> {
  await page.addScriptTag({
    url: 'https://cdnjs.cloudflare.com/ajax/libs/axe-core/4.8.4/axe.min.js',
  });
}

async function runAxeAudit(page: Page): Promise<AuditResult> {
  const result = await page.evaluate(async () => {
    // @ts-expect-error - axe is injected globally
    const axe = window.axe;

    const results = await axe.run(document, {
      runOnly: {
        type: 'tag',
        values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'],
      },
      rules: {
        // Disable rules that are too noisy for SPA
        'region': { enabled: false },
        'landmark-one-main': { enabled: false }, // We check this manually
      },
    });

    return results;
  });

  return {
    url: page.url(),
    timestamp: new Date().toISOString(),
    violations: result.violations,
    passes: result.passes.length,
    incomplete: result.incomplete.length,
    score: Math.max(0, 100 - result.violations.reduce((sum: number, v: A11yViolation) => {
      const weights = { critical: 10, serious: 5, moderate: 2, minor: 1 };
      return sum + v.nodes.length * (weights[v.impact] || 1);
    }, 0)),
  };
}

async function auditPage(browser: Browser, pageConfig: { path: string; name: string }): Promise<AuditResult> {
  const page = await browser.newPage();

  try {
    console.log(`🔍 Auditing ${pageConfig.name} (${pageConfig.path})...`);

    await page.goto(`${BASE_URL}${pageConfig.path}`, {
      waitUntil: 'networkidle',
      timeout: 30000,
    });

    // Wait for hydration
    await page.waitForTimeout(1000);

    await injectAxe(page);
    const result = await runAxeAudit(page);

    console.log(`   Score: ${result.score}/100`);
    console.log(`   Violations: ${result.violations.length} (${result.violations.filter(v => v.impact === 'critical').length} critical, ${result.violations.filter(v => v.impact === 'serious').length} serious)`);

    return result;
  } finally {
    await page.close();
  }
}

async function generateReport(results: AuditResult[]): Promise<void> {
  const totalViolations = results.reduce((sum, r) => sum + r.violations.length, 0);
  const criticalViolations = results.reduce((sum, r) =>
    sum + r.violations.filter(v => v.impact === 'critical').length, 0);
  const seriousViolations = results.reduce((sum, r) =>
    sum + r.violations.filter(v => v.impact === 'serious').length, 0);

  console.log('\n📊 Accessibility Audit Report');
  console.log('==============================');
  console.log(`Date: ${new Date().toISOString()}`);
  console.log(`Base URL: ${BASE_URL}`);
  console.log(`Pages Audited: ${results.length}`);
  console.log(`Total Violations: ${totalViolations}`);
  console.log(`  Critical: ${criticalViolations}`);
  console.log(`  Serious: ${seriousViolations}`);
  console.log('==============================\n');

  // Detailed violations
  for (const result of results) {
    if (result.violations.length === 0) {
      console.log(`✅ ${result.url} - No violations`);
      continue;
    }

    console.log(`\n❌ ${result.url} (${result.violations.length} violations):`);

    for (const violation of result.violations) {
      console.log(`  [${violation.impact.toUpperCase()}] ${violation.id}: ${violation.description}`);
      console.log(`    Help: ${violation.help}`);
      console.log(`    URL: ${violation.helpUrl}`);

      for (const node of violation.nodes.slice(0, 3)) {
        console.log(`    Element: ${node.target.join(' > ')}`);
        console.log(`    Issue: ${node.failureSummary}`);
      }
      if (violation.nodes.length > 3) {
        console.log(`    ... and ${violation.nodes.length - 3} more elements`);
      }
      console.log('');
    }
  }

  // Save JSON report
  const fs = await import('fs');
  const reportPath = resolve(process.cwd(), 'accessibility-report.json');
  fs.writeFileSync(reportPath, JSON.stringify(results, null, 2));
  console.log(`📄 Full report saved to: ${reportPath}`);

  // Generate HTML report
  const htmlReport = generateHtmlReport(results);
  const htmlPath = resolve(process.cwd(), 'accessibility-report.html');
  fs.writeFileSync(htmlPath, htmlReport);
  console.log(`📄 HTML report saved to: ${htmlPath}`);

  // Exit with error code if critical violations found
  if (criticalViolations > 0) {
    console.error('\n❌ Audit failed: Critical accessibility violations found!');
    process.exit(1);
  }

  if (seriousViolations > 0) {
    console.warn('\n⚠️  Audit passed with warnings: Serious violations found');
    process.exit(0);
  }

  console.log('\n✅ Audit passed: No critical or serious violations!');
  process.exit(0);
}

function generateHtmlReport(results: AuditResult[]): string {
  const totalViolations = results.reduce((sum, r) => sum + r.violations.length, 0);
  const criticalViolations = results.reduce((sum, r) =>
    sum + r.violations.filter(v => v.impact === 'critical').length, 0);
  const seriousViolations = results.reduce((sum, r) =>
    sum + r.violations.filter(v => v.impact === 'serious').length, 0);

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Accessibility Audit Report</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 1200px; margin: 0 auto; padding: 2rem; line-height: 1.6; }
    .summary { background: #f5f5f5; padding: 1.5rem; border-radius: 8px; margin-bottom: 2rem; }
    .score { font-size: 2rem; font-weight: bold; }
    .score.pass { color: #22c55e; }
    .score.warn { color: #f59e0b; }
    .score.fail { color: #ef4444; }
    .violation { border: 1px solid #e5e7eb; border-radius: 8px; margin-bottom: 1rem; padding: 1rem; }
    .violation.critical { border-left: 4px solid #ef4444; }
    .violation.serious { border-left: 4px solid #f59e0b; }
    .violation.moderate { border-left: 4px solid #3b82f6; }
    .violation.minor { border-left: 4px solid #22c55e; }
    .impact { text-transform: uppercase; font-size: 0.75rem; font-weight: bold; padding: 0.25rem 0.5rem; border-radius: 4px; }
    .impact.critical { background: #fee2e2; color: #991b1b; }
    .impact.serious { background: #fef3c7; color: #92400e; }
    .impact.moderate { background: #dbeafe; color: #1e40af; }
    .impact.minor { background: #dcfce7; color: #166534; }
    .node { background: #f9fafb; padding: 0.5rem; margin: 0.5rem 0; border-radius: 4px; font-family: monospace; font-size: 0.875rem; }
    h1, h2, h3 { color: #111827; }
    .metadata { color: #6b7280; font-size: 0.875rem; }
  </style>
</head>
<body>
  <h1>🔍 Accessibility Audit Report</h1>
  <div class="metadata">Generated: ${new Date().toISOString()} | Base URL: ${BASE_URL}</div>

  <div class="summary">
    <h2>Summary</h2>
    <div>Pages Audited: ${results.length}</div>
    <div>Total Violations: ${totalViolations}</div>
    <div>Critical: ${criticalViolations} | Serious: ${seriousViolations}</div>
    <div class="score ${criticalViolations > 0 ? 'fail' : seriousViolations > 0 ? 'warn' : 'pass'}">
      Status: ${criticalViolations > 0 ? 'FAIL' : seriousViolations > 0 ? 'WARN' : 'PASS'}
    </div>
  </div>

  ${results.map(result => `
    <h2>${new URL(result.url).pathname} (Score: ${result.score}/100)</h2>
    ${result.violations.length === 0
      ? '<p class="score pass">✅ No violations found</p>'
      : result.violations.map(v => `
        <div class="violation ${v.impact}">
          <div style="display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.5rem;">
            <span class="impact ${v.impact}">${v.impact}</span>
            <strong>${v.id}</strong>: ${v.description}
          </div>
          <div><strong>Help:</strong> ${v.help}</div>
          <div><strong>Reference:</strong> <a href="${v.helpUrl}" target="_blank">${v.helpUrl}</a></div>
          <div><strong>Affected Elements:</strong></div>
          ${v.nodes.slice(0, 5).map(node => `
            <div class="node">
              <div>Selector: ${node.target.join(' > ')}</div>
              <div>HTML: ${node.html.slice(0, 200)}...</div>
              <div>Issue: ${node.failureSummary}</div>
            </div>
          `).join('')}
          ${v.nodes.length > 5 ? `<p>... and ${v.nodes.length - 5} more elements</p>` : ''}
        </div>
      `).join('')}
    }
  `).join('')}

  <hr style="margin: 2rem 0;">
  <p class="metadata">Report generated by Atlas Accessibility Audit Script</p>
</body>
</html>
  `;
}

async function main(): Promise<void> {
  console.log('🚀 Starting Accessibility Audit');
  console.log(`📍 Base URL: ${BASE_URL}`);
  console.log(`📄 Pages to audit: ${PAGES_TO_AUDIT.length}\n`);

  const browser = await chromium.launch({ headless: true });
  const results: AuditResult[] = [];

  try {
    for (const pageConfig of PAGES_TO_AUDIT) {
      const result = await auditPage(browser, pageConfig);
      results.push(result);
    }
  } finally {
    await browser.close();
  }

  await generateReport(results);
}

main().catch((error) => {
  console.error('❌ Audit failed:', error);
  process.exit(1);
});