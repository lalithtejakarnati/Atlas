import { test, expect } from '@playwright/test';

// Test credentials
const USER_A = { email: 'usera@example.com', password: 'password123' };
const USER_B = { email: 'userb@example.com', password: 'password123' };

// Target lessons: Control Flow requires Variables and Data Types in JavaScript Fundamentals
const PREREQUISITE_LESSON_ID = 'c44d524e-09fc-4be9-953a-eb16990cce58'; // variables-and-data-types
const LOCKED_LESSON_ID = '290dff88-c78d-44c6-9138-bed0a88a90f4';        // control-flow

async function signIn(page, email, password) {
  const response = await page.request.post('/api/auth/signin', {
    data: { email, password },
  });

  expect(response.status()).toBe(200);
  const data = await response.json();
  expect(data.success).toBe(true);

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
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
}

async function resetProgress(page, lessonIds: string[]) {
  for (const id of lessonIds) {
    await page.request.post('/api/progress', {
      data: { lesson_id: id, completed: false },
    });
  }
}

test.describe('Prerequisite Enforcement & Security', () => {
  test.describe.configure({ mode: 'serial' });
  test.setTimeout(90000);

  test.afterEach(async ({ page }) => {
    await signOut(page);
  });

  test('Prerequisite gating: locked notice, content exclusion, and API 403 - requires seed data', async ({ page }) => {
    // 1. Sign in as User A
    await signIn(page, USER_A.email, USER_A.password);

    // Ensure prerequisite is incomplete
    await resetProgress(page, [PREREQUISITE_LESSON_ID, LOCKED_LESSON_ID]);

    // 2. Navigate directly to the locked lesson URL
    await page.goto('/learning/frontend/javascript-fundamentals/control-flow');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1')).toContainText('Control Flow');

    // 3. Verify Prerequisite Lock Notice is displayed
    await expect(page.locator('text=Lesson Locked')).toBeVisible();
    await expect(page.locator('text=Complete prerequisite lessons first')).toBeVisible();
    await expect(page.locator('text=Variables and Data Types').first()).toBeVisible();

    // 4. Verify Server-Side Content Gating (no instructional content in DOM or page body)
    await expect(page.locator('[data-testid="locked-lesson-content"]')).toBeVisible();
    await expect(page.locator('text=Content Locked')).toBeVisible();

    // Verify instructional content blocks are completely omitted from the page
    await expect(page.locator('text=Conditional Execution with If-Else and Switch')).not.toBeVisible();
    await expect(page.locator('text=Guard Clauses and Switch Refactoring')).not.toBeVisible();
    await expect(page.locator('text=Practice: Refactor Nested Discounts')).not.toBeVisible();

    // Verify Mark Complete button is locked/disabled
    const lockedButton = page.locator('button:has-text("Locked")');
    await expect(lockedButton).toBeVisible();
    await expect(lockedButton).toBeDisabled();

    // 5. Verify Progress API returns HTTP 403 Forbidden when attempting to complete a locked lesson
    const progressResponse = await page.request.post('/api/progress', {
      data: { lesson_id: LOCKED_LESSON_ID, completed: true },
    });
    expect(progressResponse.status()).toBe(403);
    const progressError = await progressResponse.json();
    expect(progressError.error).toBe('Prerequisites not met');
  });

  test('Unlocking lesson: completing prerequisite enables access, progress API, and unmarking - requires seed data', async ({ page }) => {
    // 1. Sign in as User A
    await signIn(page, USER_A.email, USER_A.password);

    // Complete the prerequisite lesson via progress API
    const prereqRes = await page.request.post('/api/progress', {
      data: { lesson_id: PREREQUISITE_LESSON_ID, completed: true },
    });
    expect(prereqRes.status()).toBe(200);

    // 2. Navigate to previously locked lesson
    await page.goto('/learning/frontend/javascript-fundamentals/control-flow');
    await page.waitForLoadState('networkidle');

    // 3. Verify lock notices are no longer displayed
    await expect(page.locator('text=Lesson Locked')).not.toBeVisible();
    await expect(page.locator('[data-testid="locked-lesson-content"]')).not.toBeVisible();

    // 4. Verify instructional content is now rendered and visible
    await expect(page.locator('text=Conditional Execution with If-Else and Switch')).toBeVisible();
    await expect(page.locator('text=Practice: Refactor Nested Discounts')).toBeVisible();

    // 5. Verify Mark Complete button is now available and enabled
    const markCompleteBtn = page.locator('button:has-text("Mark Complete")');
    await expect(markCompleteBtn).toBeVisible();
    await expect(markCompleteBtn).toBeEnabled();

    // 6. Complete the lesson via progress API
    const completeRes = await page.request.post('/api/progress', {
      data: { lesson_id: LOCKED_LESSON_ID, completed: true },
    });
    expect(completeRes.status()).toBe(200);

    // 7. Reload and verify "Completed" button appears and supports unmarking
    await page.reload();
    await page.waitForLoadState('networkidle');
    const completedBtn = page.locator('button:has-text("Completed")');
    await expect(completedBtn).toBeVisible();
    await expect(completedBtn).toBeEnabled();

    // Click Completed to unmark completion
    await completedBtn.click();
    await page.waitForLoadState('networkidle');

    // After unmarking, button should revert to "Mark Complete"
    await expect(page.locator('button:has-text("Mark Complete")')).toBeVisible();
  });

  test('Cross-user prerequisite isolation: User B cannot access User A unlocked lesson - requires seed data', async ({ page }) => {
    // 1. Sign in as User A and ensure User A has completed prerequisite
    await signIn(page, USER_A.email, USER_A.password);
    await page.request.post('/api/progress', {
      data: { lesson_id: PREREQUISITE_LESSON_ID, completed: true },
    });
    await signOut(page);

    // 2. Sign in as User B (who has NOT completed the prerequisite)
    await signIn(page, USER_B.email, USER_B.password);
    await resetProgress(page, [PREREQUISITE_LESSON_ID, LOCKED_LESSON_ID]);

    // 3. User B navigates to control-flow
    await page.goto('/learning/frontend/javascript-fundamentals/control-flow');
    await page.waitForLoadState('networkidle');

    // 4. Must still be locked for User B
    await expect(page.locator('text=Lesson Locked')).toBeVisible();
    await expect(page.locator('[data-testid="locked-lesson-content"]')).toBeVisible();
    await expect(page.locator('text=Conditional Execution with If-Else and Switch')).not.toBeVisible();

    // 5. Progress API for User B must return 403 Forbidden
    const userBRes = await page.request.post('/api/progress', {
      data: { lesson_id: LOCKED_LESSON_ID, completed: true },
    });
    expect(userBRes.status()).toBe(403);
    const userBError = await userBRes.json();
    expect(userBError.error).toBe('Prerequisites not met');

    // Cleanup for both users
    await resetProgress(page, [PREREQUISITE_LESSON_ID, LOCKED_LESSON_ID]);
    await signOut(page);

    await signIn(page, USER_A.email, USER_A.password);
    await resetProgress(page, [PREREQUISITE_LESSON_ID, LOCKED_LESSON_ID]);
  });
});
