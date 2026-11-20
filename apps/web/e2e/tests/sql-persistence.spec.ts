// SQL Persistence and Validation E2E Test
import { test, expect } from '@playwright/test';

const USER_A = { email: 'usera@example.com', password: 'password123' };

async function signIn(page, email, password) {
  const response = await page.request.post('/api/auth/signin', {
    data: { email, password },
  });

  expect(response.status()).toBe(200);
  const data = await response.json();
  expect(data.success).toBe(true);

  // Get cookies from response and set them on the page context
  const setCookieHeader = response.headers()['set-cookie'];
  if (setCookieHeader) {
    const cookieString = Array.isArray(setCookieHeader) ? setCookieHeader.join(', ') : setCookieHeader;
    const match = cookieString.match(/^([^=]+)=(base64-[^;]+);/);
    if (match) {
      const name = match[1].trim();
      const value = match[2].trim();

      if (value && value.length > 0) {
        await page.context().addCookies([{
          name,
          value,
          domain: 'localhost',
          path: '/',
          httpOnly: false,
          secure: false,
          sameSite: 'Lax',
        }]);
      }
    }
  }

  await page.goto('/dashboard');
  await page.waitForLoadState('networkidle');
  await expect(page.locator('h1')).toContainText('Welcome back');
}

async function signOut(page) {
  await page.request.post('/api/auth/signout');
}

test.describe('SQL Exercise - Complete Flow', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeEach(async ({ page }) => {
    await signIn(page, USER_A.email, USER_A.password);
  });

  test.afterEach(async ({ page }) => {
    await signOut(page);
  });

  test.setTimeout(120000);

  test('SQL exercise: load, run, validate, persist, reload', async ({ page }) => {
    // Navigate to the lesson with SQL exercise
    await page.goto('/learning/database/sql-foundations/select-statement');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1')).toContainText('SELECT Statement');

    // Find the interactive exercise
    const exerciseCard = page.locator('text=Basic SELECT Query').first();
    await expect(exerciseCard).toBeVisible({ timeout: 10000 });

    // Wait for editor to load
    await page.waitForSelector('.monaco-editor', { timeout: 15000 });

    // Set correct SQL query via Monaco API
    await page.evaluate(() => {
      const win = window as any;
      if (win.monaco && win.monaco.editor) {
        const editors = win.monaco.editor.getEditors();
        if (editors.length > 0) {
          editors[0].setValue('SELECT * FROM users;');
          console.log('Set value via Monaco API');
        }
      }
    });

    // Click Run button
    const runButton = page.locator('button[aria-label="Run code"]').first();
    await expect(runButton).toBeVisible();
    await runButton.click();

    // Wait for execution to complete
    await page.waitForSelector('text=Execution succeeded', { timeout: 60000 });

    // Check validation passed
    await expect(page.locator('text=Query result matches expected output!')).toBeVisible({ timeout: 60000 });

    // Check for Solved badge
    await page.waitForTimeout(2000);
    await expect(page.locator('text=Solved')).toBeVisible({ timeout: 15000 });

    // Verify state is saved by checking API within authenticated browser context
    const stateData = await page.evaluate(async () => {
      const res = await fetch('/api/exercise-state?challenge_id=34fa60a1-f54d-4cac-a3dc-e0b79b44f025', { credentials: 'include' });
      return { status: res.status, data: await res.json() };
    });
    expect(stateData.status).toBe(200);
    expect(stateData.data.state).toBeTruthy();
    expect(stateData.data.state.solved).toBe(true);
    expect(stateData.data.state.source_code).toContain('SELECT * FROM users');

    // Reload the page
    await page.reload();
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1')).toContainText('SELECT Statement');

    // Wait for editor to load
    await page.waitForSelector('.monaco-editor', { timeout: 15000 });

    // Verify Solved badge persists
    await expect(page.locator('text=Solved')).toBeVisible({ timeout: 10000 });

    // Verify editor shows the saved solution
    const editorContent = await page.locator('.monaco-editor .view-lines').textContent();
    // Monaco may render spaces as non-breaking spaces
    expect(editorContent).toMatch(/SELECT\s+\*\s+FROM\s+users/);
  });

  test('SQL exercise: incorrect solution fails validation', async ({ page }) => {
    // Navigate to the lesson with SQL exercise
    await page.goto('/learning/database/sql-foundations/select-statement');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1')).toContainText('SELECT Statement');

    // Find the interactive exercise
    const exerciseCard = page.locator('text=Basic SELECT Query').first();
    await expect(exerciseCard).toBeVisible({ timeout: 10000 });

    // Wait for editor to load
    await page.waitForSelector('.monaco-editor', { timeout: 15000 });

    // Set INCORRECT SQL query (wrong columns)
    await page.evaluate(() => {
      const win = window as any;
      if (win.monaco && win.monaco.editor) {
        const editors = win.monaco.editor.getEditors();
        if (editors.length > 0) {
          editors[0].setValue('SELECT id FROM users;');
          console.log('Set incorrect value via Monaco API');
        }
      }
    });

    // Click Run button
    const runButton = page.locator('button[aria-label="Run code"]').first();
    await expect(runButton).toBeVisible();
    await runButton.click();

    // Wait for execution to complete (execution succeeds but validation fails)
    await page.waitForSelector('text=Execution succeeded', { timeout: 60000 });

    // Check validation failed
    await expect(page.locator('text=Query result does not match expected output')).toBeVisible({ timeout: 60000 });

    // Solved badge should NOT appear
    await page.waitForTimeout(2000);
    await expect(page.locator('text=Solved')).not.toBeVisible({ timeout: 5000 });
  });
});
