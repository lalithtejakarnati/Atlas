/**
 * Debug test to verify mock mode is working for Expression Analysis E2E tests
 * Tests that mock mode is properly enabled before service initialization
 */

import { test, expect } from '@playwright/test';

test('debug mock mode', async ({ page }) => {
  // Enable mock mode for expression analysis BEFORE page load
  await page.addInitScript(() => {
    console.log('addInitScript running, checking window.ExpressionAnalysisService');
    console.log('window.ExpressionAnalysisService:', window.ExpressionAnalysisService);
    if (window.ExpressionAnalysisService) {
      window.ExpressionAnalysisService.enableMockMode(true);
      console.log('Mock mode enabled:', window.ExpressionAnalysisService.isMockMode());
    }
  });

  // Ensure getUserMedia mock is active
  await page.addInitScript(() => {
    const fakeStream = {
      getTracks: () => [{ stop: () => {}, kind: 'video' }],
      getAudioTracks: () => [],
      getVideoTracks: () => [{ stop: () => {} }],
    };
    navigator.mediaDevices.getUserMedia = async () => fakeStream;
  });

  const context = page.context();
  await context.grantPermissions(['camera']);

  // Listen for console logs
  page.on('console', msg => console.log('BROWSER:', msg.text()));

  await page.goto('/exercises/coding/1?testMode=true');
  await page.waitForLoadState('networkidle');

  // Check if mock mode is enabled after page load
  const mockMode = await page.evaluate(() => {
    return window.ExpressionAnalysisService?.isMockMode?.() ?? 'not available';
  });
  console.log('Mock mode after page load:', mockMode);

  await page.click('button:has-text("Allow Camera")');
  await page.click('input[type="checkbox"]');
  await expect(page.locator('button[aria-label="Start expression analysis"]')).toBeVisible({ timeout: 10000 });

  await page.click('button[aria-label="Start expression analysis"]');

  // Check if isActive becomes true
  await page.waitForTimeout(2000);
  const isActive = await page.evaluate(() => {
    // Try to find the service instance
    return document.querySelector('[data-session-id]')?.textContent ?? 'not found';
  });
  console.log('isActive check:', isActive);

  await expect(page.locator('button:has-text("Stop Analysis")')).toBeVisible({ timeout: 5000 });
});