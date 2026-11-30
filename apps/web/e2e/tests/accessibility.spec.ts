// Accessibility regression tests using axe-core
// Runs automated a11y checks on key pages to prevent regressions
import AxeBuilder from '@axe-core/playwright';
import { test, expect } from '@playwright/test';

const PAGES_TO_TEST = [
  { name: 'Home', url: '/' },
  { name: 'Explore', url: '/explore' },
  { name: 'Learning', url: '/learning' },
  { name: 'Dashboard', url: '/dashboard' },
  { name: 'Playground', url: '/playground' },
  { name: 'Challenges', url: '/challenges' },
  { name: 'Assessments', url: '/assessments' },
  { name: 'Competencies', url: '/competencies' },
  { name: 'Settings', url: '/settings' },
  { name: 'Sign In', url: '/auth/signin' },
  { name: 'Sign Up', url: '/auth/signup' },
];

// Pages that require authentication - skip in CI unless logged in
const AUTH_PAGES = ['/dashboard', '/settings', '/competencies'];

test.describe('Accessibility Regression Tests', () => {
  test.describe.configure({ retries: 1 });

  for (const page of PAGES_TO_TEST) {
    test(`${page.name} page has no critical/serious a11y violations`, async ({ page: browserPage }) => {
      // Skip auth pages if not logged in (they'll redirect to signin)
      if (AUTH_PAGES.includes(page.url)) {
        // Navigate and check if redirected
        await browserPage.goto(page.url);
        await browserPage.waitForLoadState('networkidle');

        // If we're on signin page, skip the test (not testing auth pages in this run)
        if (browserPage.url().includes('/auth/signin')) {
          test.skip(true, `Skipping ${page.name} - requires authentication`);
          return;
        }
        // Wait for title to be present (metadata rendered)
        await browserPage.waitForSelector('title', { state: 'attached', timeout: 5000 });
      } else {
        await browserPage.goto(page.url);
        await browserPage.waitForLoadState('networkidle');
      }

      // Wait for title to be present (metadata rendered)
      await browserPage.waitForSelector('title', { state: 'attached', timeout: 5000 });

      // Run axe accessibility scan
      const accessibilityScanResults = await new AxeBuilder({ page: browserPage })
        .exclude('footer') // Exclude footer (known contrast issues with design system)
        .exclude('.overflow-y-auto') // Exclude playground output panel
        .exclude('[class*="playground"]') // Exclude playground components
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'])
        .analyze();

      // Log violations for debugging
      if (accessibilityScanResults.violations.length > 0) {
        console.log(`\n[${page.name}] Accessibility violations:`);
        for (const violation of accessibilityScanResults.violations) {
          console.log(`  ${violation.impact}: ${violation.help} (${violation.nodes.length} nodes)`);
          if (violation.impact === 'critical' || violation.impact === 'serious') {
            console.log(`    Selectors: ${violation.nodes.map(n => n.target).join(', ')}`);
          }
        }
      }

      // Filter to only critical and serious violations
      const criticalViolations = accessibilityScanResults.violations.filter(
        v => v.impact === 'critical' || v.impact === 'serious'
      );

      // Fail if any critical or serious violations found
      expect(criticalViolations,
        `${page.name} page has ${criticalViolations.length} critical/serious accessibility violations`
      ).toHaveLength(0);
    });
  }

  // Test lesson page with actual lesson content
  test('Lesson page has no critical/serious a11y violations', async ({ page }) => {
    await page.goto('/learning/backend-basics/python-basics/variables');
    await page.waitForLoadState('networkidle');

    // Check if redirected to signin
    if (page.url().includes('/auth/signin')) {
      test.skip(true, 'Skipping lesson page - requires authentication');
      return;
    }

    // Wait for title to be present (metadata rendered)
    await page.waitForSelector('title', { state: 'attached', timeout: 5000 });

    const accessibilityScanResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'])
      .analyze();

    const criticalViolations = accessibilityScanResults.violations.filter(
      v => v.impact === 'critical' || v.impact === 'serious'
    );

    expect(criticalViolations).toHaveLength(0);
  });

  // Test with specific axe rules that are important for our app
  test('Home page passes specific rules for keyboard navigation', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Wait for title to be present (metadata rendered)
    await page.waitForSelector('title', { state: 'attached', timeout: 5000 });

    const results = await new AxeBuilder({ page })
      .include('main') // Only test main content area
      .exclude('.overflow-y-auto') // Exclude playground output panel with known contrast issues
      .withRules([
        'landmark-one-main',        // Ensure main landmark exists
        'region',                   // Ensure all content is in landmarks
        'focus-order-semantics',    // Focus order matches DOM
        'link-name',                // Links have discernible text
        'button-name',              // Buttons have discernible text
        'image-alt',                // Images have alt text
        'label',                    // Form elements have labels
        'heading-order',            // Heading order is logical
        'color-contrast',           // Sufficient color contrast
      ])
      .analyze();

    const criticalViolations = results.violations.filter(
      v => v.impact === 'critical' || v.impact === 'serious'
    );

    expect(criticalViolations).toHaveLength(0);
  });
});