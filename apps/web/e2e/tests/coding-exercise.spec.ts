// E2E tests for Phase 4: Interactive Coding Environment
import { test, expect } from '@playwright/test';

const USER_A = { email: 'usera@example.com', password: 'password123' };
const USER_B = { email: 'userb@example.com', password: 'password123' };

// Helper to sign in using the API route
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
  await page.context().clearCookies();
  // Also clear localStorage/sessionStorage which might have auth state
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  // Navigate to home to ensure clean state
  await page.goto('/');
  await page.waitForLoadState('networkidle');
}

// Run tests sequentially to avoid cookie conflicts
test.describe.configure({ mode: 'serial' });

test.describe('Coding Exercise - Python', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page, USER_A.email, USER_A.password);
  });

  test.afterEach(async ({ page }) => {
    await signOut(page);
  });

  // Increase timeout for Pyodide initialization
  test.setTimeout(120000);

  test('Python exercise: load, run, validate', async ({ page }) => {
    // Navigate to the lesson with Python exercise
    await page.goto('/learning/backend/python-basics/functions');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1')).toContainText('Functions');

    // Find the interactive exercise (coding exercise)
    const exerciseCard = page.locator('text=Python Hello World').first();
    await expect(exerciseCard).toBeVisible({ timeout: 10000 });

    // Wait for editor to load
    await page.waitForSelector('.monaco-editor', { timeout: 15000 });

    // Set solution code via Monaco API
    await page.evaluate(() => {
      const win = window as any;
      if (win.monaco && win.monaco.editor) {
        const editors = win.monaco.editor.getEditors();
        if (editors.length > 0) {
          editors[0].setValue('def hello_world():\n    return "Hello, World!"\n\nprint(hello_world())');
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

    // Check output
    await expect(page.locator('text=Execution succeeded - Click to view output')).toBeVisible({ timeout: 60000 });
    await page.click('text=Execution succeeded - Click to view output');
    await expect(page.locator('div:has-text("Hello, World!")').first()).toBeVisible();

    // Check validation passed
    await expect(page.locator('text=Output matches expected result!')).toBeVisible({ timeout: 60000 });

    // Check for Solved badge (wait longer for state to persist)
    await page.waitForTimeout(5000);
    await expect(page.locator('text=Solved')).toBeVisible({ timeout: 20000 });
  });
});

// SQL test runs sequentially
test.describe('Coding Exercise - SQL', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page, USER_A.email, USER_A.password);
    // Reset PGlite state to ensure clean database
    await page.evaluate(() => {
      (window as any).PGlite = null;
    });
    // Also clear any cached exercise state in localStorage
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
  });

  test.afterEach(async ({ page }) => {
    await signOut(page);
  });

  // Increase timeout for PGlite initialization
  test.setTimeout(120000);

  test('SQL exercise: load, run, validate', async ({ page }) => {
    // Navigate to the lesson with SQL exercise
    await page.goto('/learning/database/sql-foundations/select-statement');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1')).toContainText('SELECT Statement');

    // Find the interactive exercise
    const exerciseCard = page.locator('text=Basic SELECT Query').first();
    await expect(exerciseCard).toBeVisible({ timeout: 10000 });

    // Wait for editor to load
    await page.waitForSelector('.monaco-editor', { timeout: 15000 });

    // Set SQL query via Monaco API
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

    // Wait for execution to complete - now validation passes with correct message
    await page.waitForSelector('text=Execution succeeded', { timeout: 60000 });

    // Check validation passed (the validation message when correct)
    await expect(page.locator('text=Query result matches expected output!')).toBeVisible({ timeout: 60000 });

    // Wait for exercise state to be saved and Solved badge to appear
    await expect(page.locator('text=Solved')).toBeVisible({ timeout: 30000 });

    // Verify exercise state via API request for the real challenge ID
    const stateRes = await page.request.get('/api/exercise-state?challenge_id=34fa60a1-f54d-4cac-a3dc-e0b79b44f025');
    expect(stateRes.status()).toBe(200);
    const stateData = await stateRes.json();
    expect(stateData.state?.solved).toBe(true);
  });
});

test.describe('Cross-User Exercise Isolation', () => {
  test.setTimeout(120000);

  test('User B cannot access User A exercise state', async ({ page }) => {
    // First, sign in as User A and solve an exercise
    await signIn(page, USER_A.email, USER_A.password);
    await page.goto('/learning/backend/python-basics/functions');
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('.monaco-editor', { timeout: 15000 });

    // Set solution code
    await page.evaluate(() => {
      const win = window as any;
      if (win.monaco && win.monaco.editor) {
        const editors = win.monaco.editor.getEditors();
        if (editors.length > 0) {
          editors[0].setValue('def hello_world():\n    return "Hello, World!"\n\nprint(hello_world())');
        }
      }
    });

    await page.locator('button[aria-label="Run code"]').first().click();
    await page.waitForSelector('text=Execution succeeded', { timeout: 60000 });
    await page.waitForTimeout(3000);
    await expect(page.locator('text=Solved')).toBeVisible({ timeout: 20000 });

    await signOut(page);

    // Now sign in as User B
    await signIn(page, USER_B.email, USER_B.password);

    // Navigate to same exercise
    await page.goto('/learning/backend/python-basics/functions');
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('.monaco-editor', { timeout: 15000 });

    // Exercise should NOT be solved for User B
    await expect(page.locator('text=Solved')).not.toBeVisible();

    // Editor should show starter code, not User A's solution
    const editorContent = await page.locator('.monaco-editor .view-lines').textContent();
    expect(editorContent).not.toContain('Hello, World!');
  });
});
