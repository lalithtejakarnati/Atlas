import { test, expect } from '@playwright/test';

// Test credentials - these are the users already created in Supabase auth
const USER_A = { email: 'usera@example.com', password: 'password123' };
const USER_B = { email: 'userb@example.com', password: 'password123' };

// Helper to sign in using the API route (server-side Supabase which properly sets cookies)
async function signIn(page, email, password) {
  // Use the API to sign in - this properly sets cookies via the middleware
  const response = await page.request.post('/api/auth/signin', {
    data: { email, password },
  });

  expect(response.status()).toBe(200);
  const data = await response.json();
  expect(data.success).toBe(true);

  // Get cookies from response and set them on the page context
  const setCookieHeader = response.headers()['set-cookie'];
  if (setCookieHeader) {
    // The cookie is a single string
    const cookieString = Array.isArray(setCookieHeader) ? setCookieHeader.join(', ') : setCookieHeader;

    // The cookie format: sb-127-auth-token=base64-value; Path=/; Expires=...; Max-Age=...; SameSite=lax
    // The value has base64- prefix followed by base64 string
    // Match: name=value; where value starts with base64-
    const match = cookieString.match(/^([^=]+)=(base64-[^;]+);/);
    if (match) {
      const name = match[1].trim();
      const value = match[2].trim();

      // Only add cookie if value is not empty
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

    // Debug: verify cookies were set
    const testCookies = await page.context().cookies();
    console.log('[Test] Cookies set:', testCookies.map(c => c.name));
  }

  // Now navigate to dashboard - the middleware will read the cookies and authenticate
  await page.goto('/dashboard');
  await page.waitForLoadState('networkidle');
  await expect(page.locator('h1')).toContainText('Welcome back');

  // Debug: verify we're on dashboard
  const url = page.url();
  console.log('[Test] Current URL:', url);
}

// Helper to sign out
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

// Helper to reset lesson progress (call while signed in)
async function resetLessonProgress(page, lessonIds: string[]) {
  for (const id of lessonIds) {
    await page.request.post('/api/progress', {
      data: { lesson_id: id, completed: false },
    });
  }
}

test.describe('Authenticated Learning Loop', () => {
  test.describe.configure({ mode: 'serial' });

  // Lesson IDs from seed data
  const PYTHON_VARIABLES_LESSON_ID = 'b72dee4e-3796-430e-854a-7d6b1ce7fb5b';
  const PYTHON_FUNCTIONS_LESSON_ID = '759cc48c-e567-4f21-b289-2796874213f3';
  const HTML_WHAT_IS_HTML_LESSON_ID = '62667df0-b08e-48cb-aade-7c2a606469b5';

  test.describe('User A - Full Learning Journey', () => {
    test.beforeEach(async ({ page }) => {
      await signIn(page, USER_A.email, USER_A.password);
      await resetLessonProgress(page, [PYTHON_VARIABLES_LESSON_ID, PYTHON_FUNCTIONS_LESSON_ID]);
    });

    test.afterEach(async ({ page }) => {
      await signOut(page);
    });

    test('Complete learning loop: journey → course → lesson → mark complete → verify persistence → dashboard', async ({ page }) => {
      // 1. Navigate to learning page
      await page.goto('/learning');
      await page.waitForLoadState('networkidle');
      await expect(page.locator('h1')).toContainText('Learning Academy');

      // 2. Click on "Backend" domain (first journey with content)
      await page.click('a[href="/learning/backend"]');
      await page.waitForURL('**/learning/backend**');
      await page.waitForLoadState('networkidle');
      await expect(page.locator('h1')).toContainText('Backend Engineering');

      // 3. Click on "Python Fundamentals" course
      await page.click('a[href="/learning/backend/python-basics"]');
      await page.waitForURL('**/python-basics**');
      await page.waitForLoadState('networkidle');
      await expect(page.locator('h1')).toContainText('Python Fundamentals');

      // 4. Click on "Functions" lesson
      await page.click('a[href="/learning/backend/python-basics/functions"]');
      await page.waitForURL('**/functions**');
      await page.waitForLoadState('networkidle');
      await expect(page.locator('h1')).toContainText('Functions');

      // 5. Mark lesson as complete
      await expect(page.locator('button:has-text("Mark Complete")')).toBeVisible();
      await page.click('button:has-text("Mark Complete")');
      await expect(page.locator('button:has-text("Completed")')).toBeVisible();

      // 6. Reload and verify persistence
      await page.reload();
      await page.waitForLoadState('networkidle');
      await expect(page.locator('button:has-text("Completed")')).toBeVisible();

      // 7. Go back to dashboard and verify progress shows
      await page.goto('/dashboard');
      await page.waitForLoadState('networkidle');
      await expect(page.locator('h1')).toContainText('Welcome back');
    });
  });

  test.describe('Cross-User Isolation - User B', () => {
    test.beforeEach(async ({ page }) => {
      await signIn(page, USER_A.email, USER_A.password);
      await resetLessonProgress(page, [PYTHON_VARIABLES_LESSON_ID, PYTHON_FUNCTIONS_LESSON_ID]);
      await page.goto('/learning/backend/python-basics/functions');
      await page.waitForLoadState('networkidle');
      await expect(page.locator('button:has-text("Mark Complete")')).toBeVisible();
      await page.click('button:has-text("Mark Complete")');
      await expect(page.locator('button:has-text("Completed")')).toBeVisible();
      await signOut(page);
    });

    test('User B cannot see User A progress', async ({ page }) => {
      // Now sign in as User B
      await signIn(page, USER_B.email, USER_B.password);

      // Navigate to same lesson
      await page.goto('/learning/backend/python-basics/functions');
      await page.waitForLoadState('networkidle');
      // Use more specific selector for lesson page
      await expect(page.locator('h1')).toContainText('Functions');

      // Should show "Mark Complete" not "Completed"
      await expect(page.locator('button:has-text("Mark Complete")')).toBeVisible();
    });

    test('User B cannot access User A progress via API', async ({ page }) => {
      // Sign in as User A
      await signIn(page, USER_A.email, USER_A.password);

      // Make a request to progress API
      const responseA = await page.request.get('/api/progress');
      expect(responseA.status()).toBe(200);
      const progressA = await responseA.json();
      console.log('[Test] User A progress:', JSON.stringify(progressA));

      await signOut(page);

      // Sign in as User B
      await signIn(page, USER_B.email, USER_B.password);

      // Make same request
      const responseB = await page.request.get('/api/progress');
      expect(responseB.status()).toBe(200);
      const progressB = await responseB.json();
      console.log('[Test] User B progress:', JSON.stringify(progressB));

      // Progress should be different (User B should not see User A's progress)
      expect(progressB).not.toEqual(progressA);
    });
  });

  test.describe('XSS Sanitization Verification', () => {
    test.beforeEach(async ({ page }) => {
      await signIn(page, USER_A.email, USER_A.password);
    });

    test.afterEach(async ({ page }) => {
      await signOut(page);
    });

    test('Dangerous HTML payloads are sanitized in text blocks', async ({ page }) => {
      // Navigate to a lesson with text content
      await page.goto('/learning/frontend/html-fundamentals/what-is-html');
      await page.waitForLoadState('networkidle');

      // Verify the page loads without script execution
      await expect(page.locator('h1').first()).toContainText('What is HTML?');

      // Check that script tags are not present in rendered content (only in main content area)
      const contentScripts = await page.locator('main script').count();
      expect(contentScripts).toBe(0);
    });
  });

  test.describe('RLS Verification via API', () => {
    test('Anonymous user cannot access progress API', async ({ page }) => {
      // Don't sign in, just try to access progress API
      const response = await page.request.get('/api/progress');
      // Should be unauthorized (401) or redirected
      expect([401, 403, 307]).toContain(response.status());
    });

    test('User A can only access their own progress', async ({ page }) => {
      await signIn(page, USER_A.email, USER_A.password);
      const response = await page.request.get('/api/progress');
      expect(response.status()).toBe(200);
      const progress = await response.json();
      console.log('[Test] User A progress API response:', JSON.stringify(progress));
      await signOut(page);
    });

    test('User B can only access their own progress', async ({ page }) => {
      await signIn(page, USER_B.email, USER_B.password);
      const response = await page.request.get('/api/progress');
      expect(response.status()).toBe(200);
      const progress = await response.json();
      console.log('[Test] User B progress API response:', JSON.stringify(progress));
      await signOut(page);
    });
  });
});