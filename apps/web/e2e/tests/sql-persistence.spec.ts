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
  // Supabase uses sb-<project-ref>-auth-token format
  const setCookieHeader = response.headers()['set-cookie'];
  if (setCookieHeader) {
    const cookieString = Array.isArray(setCookieHeader) ? setCookieHeader.join(', ') : setCookieHeader;
    console.log('[Test] Set-Cookie header:', cookieString);

    // Look for the Supabase auth cookie (format: sb-<project-ref>-auth-token)
    const authCookieMatch = cookieString.match(/sb-[^-]+-auth-token=([^;]+);/);
    if (authCookieMatch) {
      const value = authCookieMatch[1].trim();
      console.log('[Test] Found auth cookie, length:', value.length);

      await page.context().addCookies([{
        name: 'sb-127-auth-token', // hardcoded project ref for local dev
        value,
        domain: 'localhost',
        path: '/',
        httpOnly: false,
        secure: false,
        sameSite: 'Lax',
      }]);
      console.log('[Test] Added auth cookie');
    }

    // Also add all other cookies from the response
    const allCookies = cookieString.split(', ').map(c => c.trim());
    for (const cookie of allCookies) {
      const [nameValue, ...attrs] = cookie.split(';');
      const [name, value] = nameValue.split('=');
      if (name && value && name !== 'sb-127-auth-token') {
        await page.context().addCookies([{
          name: name.trim(),
          value: value.trim(),
          domain: 'localhost',
          path: '/',
          httpOnly: false,
          secure: false,
          sameSite: 'Lax',
        }]);
      }
    }
  }

  // Debug: verify cookies were set
  const testCookies = await page.context().cookies();
  console.log('[Test] Cookies set:', testCookies.map(c => c.name));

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
    // Capture console logs
    page.on('console', msg => {
      if (msg.type() === 'error' || msg.text().includes('[CodingExercise]')) {
        console.log('[Browser Console]', msg.type(), msg.text());
      }
    });

    await signIn(page, USER_A.email, USER_A.password);
    // Reset PGlite IndexedDB so each test starts from a clean database
    await page.evaluate(() => new Promise<void>((resolve) => {
      const request = indexedDB.deleteDatabase('atlas-coding-exercises');
      request.onsuccess = () => resolve();
      request.onerror = () => resolve();
      request.onblocked = () => resolve();
      setTimeout(() => resolve(), 5000);
    }));
    // Also clear any cached exercise state in localStorage
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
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

    // Wait for save to complete (isSaving state in component)
    await page.waitForTimeout(3000);

    // Verify state is saved by checking API within authenticated browser context (Basic SELECT Query)
    // Wait for API to reflect solved state (saveState is async)
    // Use page.request which has the proper cookie context
    await expect.poll(async () => {
      const response = await page.request.get('/api/exercise-state?challenge_id=31668f01-0d39-4773-903a-2825d17f9542');
      const data = await response.json();
      console.log('[Test] API response:', { status: response.status(), solved: data.state?.solved });
      return response.status() === 200 && data.state?.solved === true;
    }, { timeout: 20000, intervals: [1000, 2000, 3000] }).toBe(true);

    const stateResponse = await page.request.get('/api/exercise-state?challenge_id=31668f01-0d39-4773-903a-2825d17f9542');
    const stateData = { status: stateResponse.status(), data: await stateResponse.json() };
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

    // Wait for exercise state to load and Solved badge to appear
    // The component fetches state on mount, so we need to wait for that
    await expect(page.locator('text=Solved')).toBeVisible({ timeout: 20000 });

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
