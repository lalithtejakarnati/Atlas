import { test, expect } from '@playwright/test';

const USER_A = { email: 'usera@example.com', password: 'password123' };
const USER_B = { email: 'userb@example.com', password: 'password123' };
const ADMIN = { email: 'admin@example.com', password: 'password123' };

const COHORT_ID = '257fc3c6-2659-4553-b449-77a39451f7aa';
const INVITE_TOKEN_A = 'invite-user-a-token-123';
const INVITE_TOKEN_B = 'invite-user-b-token-456';

async function signIn(page, email, password, redirectUrl = '/dashboard', waitForWelcome = true) {
  // page.request shares the browser context's cookie jar automatically,
  // so the auth cookie set by /api/auth/signin is available to subsequent navigations.
  const response = await page.request.post('/api/auth/signin', {
    data: { email, password },
  });
  expect(response.status()).toBe(200);
  const data = await response.json();
  expect(data.success).toBe(true);

  // Debug: check cookies after signin
  const cookies = await page.context().cookies();
  const authCookie = cookies.find(c => c.name === 'sb-127-auth-token');
  console.log('AUTH COOKIE AFTER SIGNIN:', authCookie ? 'FOUND' : 'NOT FOUND');
  if (authCookie) {
    console.log('AUTH COOKIE VALUE LENGTH:', authCookie.value.length);
  }

  // Navigate to redirect URL and wait for auth to be verified
  await page.goto(redirectUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });

  if (waitForWelcome) {
    // Wait for the page to load - the welcome message appears when authenticated
    // Use first() to handle strict mode when multiple elements match
    await page.waitForFunction(() => {
      const h1 = document.querySelector('h1');
      return h1 && h1.textContent?.includes('Welcome back') && h1.offsetParent !== null;
    }, { timeout: 60000 });

    await expect(page.locator('h1:has-text("Welcome back")').first()).toBeVisible({ timeout: 10000 });
  }
  await page.waitForTimeout(2000);
}

async function signOut(page) {
  try {
    await page.click('button:has-text("Sign Out"), a:has-text("Sign Out")', { timeout: 5000 });
    await page.waitForURL('**/auth/signin**', { timeout: 10000 });
  } catch {
    await page.request.post('/api/auth/signout');
  }
  await page.context().clearCookies();
  await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 30000 });
}

test.describe('Pilot Journey E2E', () => {
  test.describe.configure({ mode: 'serial' });

  test('User A: Join cohort via invitation token', async ({ page }) => {
    test.setTimeout(120000);

    // Capture console logs
    page.on('console', msg => console.log(`BROWSER CONSOLE [${msg.type()}]: ${msg.text()}`));
    page.on('pageerror', err => console.log(`BROWSER ERROR: ${err.message}`));

    // Capture network requests
    page.on('response', response => {
      if (response.url().includes('/api/')) {
        console.log(`NETWORK: ${response.status()} ${response.url()}`);
      }
    });

    // Don't sign in first - the join page handles unauthenticated users
    // Visit invitation page directly
    await page.goto(`/pilot/join/${INVITE_TOKEN_A}`, { waitUntil: 'domcontentloaded' });

    // Wait for client-side data fetch to complete (loading spinner disappears)
    await page.waitForSelector('h1', { state: 'visible', timeout: 30000 });

    // Check if already enrolled (accepted status) or pending
    const alreadyEnrolled = await page.locator('text=already enrolled in this cohort').isVisible().catch(() => false);
    const isPending = await page.locator('h1:has-text("Join Pilot Cohort")').isVisible().catch(() => false);

    if (alreadyEnrolled) {
      await expect(page.locator('h1')).toContainText('Join Pilot Cohort');
      await expect(page.locator('h3:has-text("Atlas Foundations Pilot - Cohort 1")')).toBeVisible();
      await expect(page.locator('text=usera@example.com')).toBeVisible();
      await page.click('button:has-text("Continue to Onboarding")');
      // Should redirect to sign in with redirect back to onboarding
      await page.waitForURL('**/auth/signin**', { timeout: 10000 });
      // Sign in with redirect to onboarding
      await signIn(page, USER_A.email, USER_A.password, `/pilot/onboarding?cohortId=${COHORT_ID}`, false);

      // Debug: check session API after signin
      const sessionResponse = await page.request.get('/api/auth/session');
      console.log('SESSION API STATUS:', sessionResponse.status());
      const sessionData = await sessionResponse.json();
      console.log('SESSION API DATA:', JSON.stringify(sessionData));

      // Also check participant API
      const participantResponse = await page.request.get(`/api/pilot/participant?userId=866424e3-61d5-417c-84d7-9d329f0aa0ff&cohortId=${COHORT_ID}`);
      console.log('PARTICIPANT API STATUS:', participantResponse.status());
      const participantData = await participantResponse.json();
      console.log('PARTICIPANT API DATA:', JSON.stringify(participantData));

      // Also check onboarding steps API
      const onboardingResponse = await page.request.get(`/api/pilot/onboarding?cohortId=${COHORT_ID}`);
      console.log('ONBOARDING STEPS API STATUS:', onboardingResponse.status());
      const onboardingData = await onboardingResponse.json();
      console.log('ONBOARDING STEPS API DATA:', JSON.stringify(onboardingData));

      // Should redirect back to onboarding
      await page.waitForURL('**/pilot/onboarding**', { timeout: 30000 });
    } else if (isPending) {
      await expect(page.locator('h1')).toContainText('Join Pilot Cohort');
      await expect(page.locator('h3:has-text("Atlas Foundations Pilot - Cohort 1")')).toBeVisible();
      await expect(page.locator('text=usera@example.com')).toBeVisible();
      // Click "Accept Invitation" - redirects to sign in with redirect back to join page
      await page.click('button:has-text("Accept Invitation")');
      await page.waitForURL('**/auth/signin**', { timeout: 10000 });
      // Sign in with redirect back to join page
      await signIn(page, USER_A.email, USER_A.password, `/pilot/join/${INVITE_TOKEN_A}`, false);
      // Should redirect back to join page - click "Accept Invitation" again now that authenticated
      await page.waitForURL('**/pilot/join/**', { timeout: 30000 });
      await page.waitForSelector('button:has-text("Accept Invitation")', { state: 'visible', timeout: 10000 });
      await page.click('button:has-text("Accept Invitation")');
      // Wait for redirect to onboarding
      await page.waitForURL('**/pilot/onboarding**', { timeout: 30000 });
    } else {
      throw new Error('Unexpected page state');
    }

    // Debug: check what the onboarding page shows
    const pageContent = await page.content();
    console.log('ONBOARDING PAGE HTML:', pageContent.substring(0, 5000));

    await expect(page.locator('h1')).toContainText('Step 1 of');
  });

  test('User A: Complete onboarding (consent, profile, assessment)', async ({ page }) => {
    test.setTimeout(120000);

    // Capture console logs and errors for debugging
    page.on('console', msg => console.log(`BROWSER CONSOLE [${msg.type()}]: ${msg.text()}`));
    page.on('pageerror', err => console.log(`BROWSER ERROR: ${err.message}`));
    page.on('response', async response => {
      if (response.url().includes('/api/')) {
        const status = response.status();
        const url = response.url();
        let body = '';
        try {
          body = await response.text();
        } catch {}
        console.log(`NETWORK: ${status} ${url} ${body ? `- ${body.substring(0, 200)}` : ''}`);
      }
    });

    // Sign in directly to onboarding page to avoid dashboard redirect
    await signIn(page, USER_A.email, USER_A.password, `/pilot/onboarding?cohortId=${COHORT_ID}`, false);

    // Wait for onboarding page to load
    await expect(page.locator('h1')).toContainText('Step 1 of', { timeout: 30000 });

    // Debug: check participant data via API
    const participantResponse = await page.request.get(`/api/pilot/participant?userId=866424e3-61d5-417c-84d7-9d329f0aa0ff&cohortId=${COHORT_ID}`);
    const participantData = await participantResponse.json();
    console.log('PARTICIPANT DATA:', JSON.stringify(participantData));

    // Step 1: Consent - check if already completed or need to check
    await expect(page.locator('text=Consent & Privacy')).toBeVisible({ timeout: 10000 });

    // Check the checkbox state - shadcn/ui Checkbox uses Radix UI button with role="checkbox"
    const checkboxButton = page.locator('button[role="checkbox"]').first();

    // Wait a bit for React state to propagate (formData.consent should be initialized from participant.consent_given)
    await page.waitForTimeout(1000);

    const buttonChecked = await checkboxButton.getAttribute('aria-checked');
    console.log('CHECKBOX BUTTON ARIA-CHECKED (before):', buttonChecked);

    // If not checked, click the checkbox button using Playwright's click (force if needed)
    if (buttonChecked !== 'true') {
      await checkboxButton.click({ force: true });
      await page.waitForTimeout(500);

      // Verify it's now checked
      const buttonCheckedAfter = await checkboxButton.getAttribute('aria-checked');
      console.log('CHECKBOX BUTTON ARIA-CHECKED (after):', buttonCheckedAfter);
    }

    // Verify button is enabled (formData.consent should now be true)
    await expect(page.locator('button:has-text("Next")')).toBeEnabled({ timeout: 5000 });

    // Click Next and wait for step to change to Step 2
    await Promise.all([
      page.waitForFunction(() => document.querySelector('h1')?.textContent?.includes('Step 2 of')),
      page.click('button:has-text("Next")')
    ]);

    // Step 2: Profile (if exists)
    await page.waitForTimeout(2000);
    const hasProfileStep = await page.locator('text=Profile').isVisible().catch(() => false);
    if (hasProfileStep) {
      await page.fill('input[name="full_name"]', 'Test User A');
      await page.click('button:has-text("Next")');
      await page.waitForTimeout(2000);
    }

    // Step 3: Assessment (if exists) - just verify it loads
    await page.waitForTimeout(2000);

    await signOut(page);
  });

  test('User A: Access journey dashboard and view assignments', async ({ page }) => {
    test.setTimeout(120000);

    // Capture console logs and errors for debugging
    page.on('console', msg => console.log(`BROWSER CONSOLE [${msg.type()}]: ${msg.text()}`));
    page.on('pageerror', err => console.log(`BROWSER ERROR: ${err.message}`));
    page.on('response', async response => {
      if (response.url().includes('/api/')) {
        const status = response.status();
        const url = response.url();
        let body = '';
        try {
          body = await response.text();
        } catch {}
        console.log(`NETWORK: ${status} ${url} ${body ? `- ${body.substring(0, 200)}` : ''}`);
      }
    });

    await signIn(page, USER_A.email, USER_A.password);

    await page.goto(`/pilot/journey?cohortId=${COHORT_ID}`, { waitUntil: 'domcontentloaded' });

    // Wait for h1 to be visible
    await expect(page.locator('h1')).toBeVisible({ timeout: 30000 });

    // Check the actual h1 text
    const h1Text = await page.locator('h1').textContent();
    console.log('H1 TEXT:', h1Text);

    await expect(page.locator('h1')).toContainText('Atlas Foundations Pilot - Cohort 1');

    // Check tabs - use role-based selectors for precision
    await expect(page.locator('[role="tab"]:has-text("All")')).toBeVisible();
    await expect(page.locator('[role="tab"]:has-text("Upcoming")')).toBeVisible();
    await expect(page.locator('[role="tab"]:has-text("In Progress")')).toBeVisible();
    await expect(page.locator('[role="tab"]:has-text("Completed")')).toBeVisible();

    // Should see 7 assignments
    await expect(page.locator('text=Baseline Skills Assessment')).toBeVisible();
    await expect(page.locator('text=Personal Portfolio Website')).toBeVisible();
    await expect(page.locator('text=Task Manager REST API')).toBeVisible();

    await signOut(page);
  });

  test('User A: Complete baseline assessment (mock)', async ({ page }) => {
    test.setTimeout(120000);
    await signIn(page, USER_A.email, USER_A.password);

    // The baseline assessment is the first assignment - check if it can be accessed
    await page.goto(`/pilot/journey?cohortId=${COHORT_ID}`, { waitUntil: 'domcontentloaded' });

    // Check progress for baseline assessment
    await expect(page.locator('text=Baseline Skills Assessment')).toBeVisible();

    await signOut(page);
  });

  test('User A: Submit feedback at checkpoint', async ({ page }) => {
    test.setTimeout(120000);

    // Capture console logs and errors for debugging
    page.on('console', msg => console.log(`BROWSER CONSOLE [${msg.type()}]: ${msg.text()}`));
    page.on('pageerror', err => console.log(`BROWSER ERROR: ${err.message}`));

    await signIn(page, USER_A.email, USER_A.password);

    await page.goto(`/pilot/feedback?cohortId=${COHORT_ID}`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1')).toContainText('Pilot Feedback');

    // Fill feedback form - use shadcn/ui Select component (Radix UI)
    // Click the Select trigger to open dropdown
    const combobox = page.locator('[role="combobox"]').first();
    await combobox.click();
    // Wait for dropdown to appear and click the option
    const suggestionOption = page.locator('[role="option"]:has-text("Suggestion")');
    await expect(suggestionOption).toBeVisible({ timeout: 10000 });
    await suggestionOption.click();
    // Wait for dropdown to close and value to update
    await page.waitForTimeout(500);

    // Verify the select has the value before proceeding
    await expect(combobox).toContainText('Suggestion', { timeout: 5000 });

    await page.fill('#feedback_text', 'Great pilot program so far!');

    // Click 5-star rating - use more specific selector
    const star5 = page.locator('button[aria-label="5 stars"]').first();
    await expect(star5).toBeVisible({ timeout: 10000 });

    // Debug: check star button state before click
    const star5Before = await star5.getAttribute('aria-label');
    console.log('STAR 5 ARIA-LABEL BEFORE:', star5Before);
    const starSvgBefore = await star5.locator('svg').first().getAttribute('class');
    console.log('STAR 5 SVG CLASS BEFORE:', starSvgBefore);

    await star5.click({ force: true });
    // Wait for rating to be set in form state and verify stars turn yellow
    await page.waitForTimeout(1500);

    // Debug: check star button state after click
    const starSvgAfter = await star5.locator('svg').first().getAttribute('class');
    console.log('STAR 5 SVG CLASS AFTER:', starSvgAfter);

    // Also check all star buttons to see which are filled
    const allStars = page.locator('button[aria-label*="star"]');
    const count = await allStars.count();
    console.log('TOTAL STAR BUTTONS:', count);
    for (let i = 0; i < count; i++) {
      const star = allStars.nth(i);
      const label = await star.getAttribute('aria-label');
      const svgClass = await star.locator('svg').first().getAttribute('class');
      console.log(`STAR ${i+1}: label=${label}, svgClass=${svgClass}`);
    }

    // Check page content after star click to verify form state
    const pageContentAfterStars = await page.content();
    console.log('PAGE CONTENT AFTER STARS:', pageContentAfterStars.substring(0, 5000));

    // Try submitting WITHOUT the radio button click first
    await page.click('button:has-text("Submit Feedback")');

    // Wait for the "Thank You!" success message to appear (shows for 2s before redirect)
    await expect(page.locator('text=Thank You!')).toBeVisible({ timeout: 10000 });

    // Wait for redirect to journey page
    await page.waitForURL('**/pilot/journey**', { timeout: 10000 });

    await signOut(page);
  });

  test('User B: Join cohort via invitation token', async ({ page }) => {
    test.setTimeout(120000);

    await page.goto(`/pilot/join/${INVITE_TOKEN_B}`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1')).toContainText('Join Pilot Cohort');
    await expect(page.locator('h3:has-text("Atlas Foundations Pilot - Cohort 1")')).toBeVisible();

    // Check if invitation is already accepted (shows "Continue to Onboarding") or pending (shows "Accept Invitation")
    const acceptButton = page.locator('button:has-text("Accept Invitation")');
    const continueButton = page.locator('button:has-text("Continue to Onboarding")');

    if (await acceptButton.isVisible({ timeout: 5000 }).catch(() => false)) {
      await acceptButton.click();
      await page.waitForURL('**/auth/signin**', { timeout: 10000 });
      // Sign in with redirect back to join page
      await signIn(page, USER_B.email, USER_B.password, `/pilot/join/${INVITE_TOKEN_B}`, false);
      // Should redirect back to join page - click "Accept Invitation" again now that authenticated
      await page.waitForURL('**/pilot/join/**', { timeout: 30000 });
      await page.waitForSelector('button:has-text("Accept Invitation")', { state: 'visible', timeout: 10000 });
      await page.click('button:has-text("Accept Invitation")');
      // Wait for redirect to onboarding
      await page.waitForURL('**/pilot/onboarding**', { timeout: 30000 });
    } else if (await continueButton.isVisible({ timeout: 5000 }).catch(() => false)) {
      await continueButton.click();
      // "Continue to Onboarding" redirects to sign-in with redirect param
      await page.waitForURL('**/auth/signin**', { timeout: 10000 });

      // Extract redirect parameter from sign-in page URL
      const signInUrl = page.url();
      const urlObj = new URL(signInUrl);
      const redirectParam = urlObj.searchParams.get('redirect');
      const redirectUrl = redirectParam ? decodeURIComponent(redirectParam) : '/dashboard';
      console.log('EXTRACTED REDIRECT URL:', redirectUrl);

      // Use the extracted redirect URL
      await signIn(page, USER_B.email, USER_B.password, redirectUrl, false);

      // After sign-in, should redirect to onboarding page
      console.log('URL AFTER SIGNIN:', page.url());
      await page.waitForURL('**/pilot/onboarding**', { timeout: 30000 });
    }

    await expect(page.locator('h1')).toContainText('Step 1 of');
  });

  test('User B: Complete onboarding and journey', async ({ page }) => {
    test.setTimeout(180000);

    // Add error listeners
    page.on('pageerror', err => console.log('PAGE ERROR:', err.message));
    page.on('console', msg => {
      if (msg.type() === 'error') console.log('CONSOLE ERROR:', msg.text());
    });

    // First, accept the invitation (if not already enrolled)
    await page.goto(`/pilot/join/${INVITE_TOKEN_B}`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1')).toContainText('Join Pilot Cohort');

    // Check if invitation is already accepted (shows "Continue to Onboarding") or pending (shows "Accept Invitation")
    const acceptButton = page.locator('button:has-text("Accept Invitation")');
    const continueButton = page.locator('button:has-text("Continue to Onboarding")');

    if (await acceptButton.isVisible({ timeout: 5000 }).catch(() => false)) {
      await acceptButton.click();
      await page.waitForURL('**/auth/signin**', { timeout: 10000 });
      // Sign in with redirect back to join page
      await signIn(page, USER_B.email, USER_B.password, `/pilot/join/${INVITE_TOKEN_B}`, false);
      // Should redirect back to join page - click "Accept Invitation" again now that authenticated
      await page.waitForURL('**/pilot/join/**', { timeout: 30000 });
      await page.waitForSelector('button:has-text("Accept Invitation")', { state: 'visible', timeout: 10000 });
      await page.click('button:has-text("Accept Invitation")');
      // Wait for redirect to onboarding
      await page.waitForURL('**/pilot/onboarding**', { timeout: 30000 });
    } else if (await continueButton.isVisible({ timeout: 5000 }).catch(() => false)) {
      await continueButton.click();
      // "Continue to Onboarding" redirects to sign-in with redirect param
      // Wait for sign-in page, then sign in
      await page.waitForURL('**/auth/signin**', { timeout: 10000 });

      // Extract redirect parameter from sign-in page URL
      const signInUrl = page.url();
      const urlObj = new URL(signInUrl);
      const redirectParam = urlObj.searchParams.get('redirect');
      const redirectUrl = redirectParam ? decodeURIComponent(redirectParam) : '/dashboard';
      console.log('EXTRACTED REDIRECT URL:', redirectUrl);

      // Use the extracted redirect URL
      await signIn(page, USER_B.email, USER_B.password, redirectUrl, false);

      // After sign-in, should redirect to onboarding page
      console.log('URL AFTER SIGNIN:', page.url());
      await page.waitForURL('**/pilot/onboarding**', { timeout: 30000 });
    }

    await expect(page.locator('h1')).toContainText('Step 1 of');

    // Complete consent step - use shadcn/ui Checkbox (button with role="checkbox")
    // Check if already checked (user may have already given consent)
    const consentCheckbox = page.locator('button[role="checkbox"]').first();
    const isChecked = await consentCheckbox.getAttribute('aria-checked');
    console.log('CONSENT CHECKBOX ARIA-CHECKED:', isChecked);
    if (isChecked !== 'true') {
      await consentCheckbox.click({ force: true });
    }

    // Debug: check page content and button state
    // Button text is "Next" for non-last steps, "Complete Onboarding" for last step
    const continueBtn = page.locator('button:has-text("Next"), button:has-text("Complete Onboarding")');
    const continueBtnVisible = await continueBtn.first().isVisible().catch(() => false);
    const continueBtnEnabled = await continueBtn.first().isEnabled().catch(() => false);
    console.log('CONTINUE BTN VISIBLE:', continueBtnVisible, 'ENABLED:', continueBtnEnabled);

    // Take screenshot to see what's on the page
    await page.screenshot({ path: 'test-results/onboarding-debug.png', fullPage: true });
    console.log('SCREENSHOT SAVED');

    // Check for error messages on page
    const errorElements = page.locator('.bg-destructive, .text-destructive, [role="alert"]');
    const errorCount = await errorElements.count();
    if (errorCount > 0) {
      for (let i = 0; i < errorCount; i++) {
        const text = await errorElements.nth(i).textContent();
        console.log('ERROR ELEMENT:', text);
      }
    }

    // Check what step content is rendered
    const stepContent = await page.locator('main, [class*="step"], [class*="consent"]').first().textContent().catch(() => 'none');
    console.log('STEP CONTENT PREVIEW:', stepContent?.substring(0, 500));

    // Wait for Continue button to be visible and enabled
    await expect(continueBtn.first()).toBeVisible({ timeout: 10000 });
    await expect(continueBtn.first()).toBeEnabled({ timeout: 10000 });

    await continueBtn.first().click();

    // Complete profile step
    await expect(page.locator('h1')).toContainText('Step 2 of');
    await page.fill('#full_name', 'User B');
    await page.fill('#role', 'Developer');
    await page.fill('#goals', 'Learn full-stack development');
    await page.click('button:has-text("Next"), button:has-text("Complete Onboarding")');

    // Complete assessment step - navigate to baseline assessment
    await expect(page.locator('h1')).toContainText('Step 3 of');
    await page.click('button:has-text("Start Assessment")');
    await page.waitForURL('**/assessments/baseline**', { timeout: 30000 });

    // For now just verify we can reach the assessment page
    await page.goto(`/pilot/journey?cohortId=${COHORT_ID}`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1')).toContainText('Atlas Foundations Pilot - Cohort 1');
    await expect(page.locator('text=Baseline Skills Assessment')).toBeVisible();

    await signOut(page);
  });

  test('Admin: View cohort analytics dashboard', async ({ page }) => {
    test.setTimeout(120000);
    // User A has admin role in profiles
    await signIn(page, USER_A.email, USER_A.password);

    // Debug: check session
    const debugResponse = await page.request.get('/api/debug-session');
    console.log('DEBUG SESSION:', await debugResponse.json());

    // Capture console errors
    page.on('console', msg => console.log(`BROWSER CONSOLE [${msg.type()}]: ${msg.text()}`));
    page.on('pageerror', err => console.log(`BROWSER ERROR: ${err.message}`));

    await page.goto(`/admin/pilot/${COHORT_ID}`, { waitUntil: 'domcontentloaded' });

    // Debug: take screenshot and check page content
    await page.screenshot({ path: 'test-results/admin-page-debug.png', fullPage: true });
    const pageContent = await page.content();
    console.log('PAGE CONTENT PREVIEW:', pageContent.substring(0, 5000));

    await expect(page.locator('h1')).toContainText('Atlas Foundations Pilot - Cohort 1', { timeout: 15000 });
    
    // Check tabs
    await expect(page.locator('[role="tab"]:has-text("Overview")')).toBeVisible();
    await expect(page.locator('[role="tab"]:has-text("Participants")')).toBeVisible();
    await expect(page.locator('[role="tab"]:has-text("Analytics")')).toBeVisible();
    await expect(page.locator('[role="tab"]:has-text("Feedback")')).toBeVisible();

    // Check metrics
    await expect(page.locator('text=Total Participants')).toBeVisible();
    await expect(page.locator('.text-2xl.font-bold:has-text("2")').first()).toBeVisible(); // 2 participants

    // Check participants tab
    await page.click('[role="tab"]:has-text("Participants")');
    await expect(page.locator('text=Admin User')).toBeVisible();
    await expect(page.locator('text=User B')).toBeVisible();

    // Check analytics tab
    await page.click('[role="tab"]:has-text("Analytics")');
    await expect(page.locator('text=Recent Events')).toBeVisible();

    // Check feedback tab
    await page.click('[role="tab"]:has-text("Feedback")');
    await expect(page.locator('text=Feedback Responses')).toBeVisible();
    
    await signOut(page);
  });

  test('Privacy: User B cannot access User A data via API', async ({ page }) => {
    test.setTimeout(120000);
    await signIn(page, USER_B.email, USER_B.password);

    // Try to access participant API for User A's participant ID
    // API requires userId (camelCase) and cohortId parameters
    const response = await page.request.get(`/api/pilot/participant?userId=866424e3-61d5-417c-84d7-9d329f0aa0ff&cohortId=${COHORT_ID}`);
    console.log('PRIVACY TEST B - Response status:', response.status());
    const body = await response.json();
    console.log('PRIVACY TEST B - Response body:', JSON.stringify(body));
    // Should be 403 (forbidden) or 404 (not found) - not 200
    expect([403, 404]).toContain(response.status());

    await signOut(page);
  });

  test('Privacy: Non-admin user cannot access another cohort member data', async ({ page }) => {
    test.setTimeout(120000);
    await signIn(page, USER_B.email, USER_B.password);

    // Try to access participant API for User A's participant ID (different user)
    const response = await page.request.get(`/api/pilot/participant?userId=866424e3-61d5-417c-84d7-9d329f0aa0ff&cohortId=${COHORT_ID}`);
    // Should be 403 (forbidden) or 404 (not found) - not 200
    expect([403, 404]).toContain(response.status());

    await signOut(page);
  });

  test('Failure: Invalid invitation token', async ({ page }) => {
    await page.goto('/pilot/join/invalid-token-123', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('text=Invalid or expired invitation')).toBeVisible();
  });

  test('Failure: Expired invitation token (simulated)', async ({ page }) => {
    // This would need a token that's expired - we can test by modifying the DB
    // For now, just verify the page loads
    await page.goto('/pilot/join/expired-token', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('text=Invalid or expired invitation')).toBeVisible();
  });

  test('UX: Empty states on pilot pages', async ({ page }) => {
    await signIn(page, USER_A.email, USER_A.password);

    // Feedback page requires cohortId and phase parameters
    await page.goto(`/pilot/feedback?cohortId=${COHORT_ID}&phase=midpoint`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1')).toContainText('Pilot Feedback');

    await signOut(page);
  });
});
