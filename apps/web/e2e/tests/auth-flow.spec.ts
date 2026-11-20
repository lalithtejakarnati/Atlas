import { test, expect } from '@playwright/test';

test.describe('Authentication Flow', () => {
  test('sign in page loads correctly', async ({ page }) => {
    await page.goto('/auth/signin');
    await expect(page.locator('h3')).toContainText('Welcome back');
    // Target the submit button in the form
    await expect(page.locator('main button[type="submit"]')).toContainText('Sign In');
  });

  test('sign up page loads correctly', async ({ page }) => {
    await page.goto('/auth/signup');
    await expect(page.locator('h3')).toContainText('Create your account');
    await expect(page.locator('main button[type="submit"]')).toContainText('Sign Up');
  });

  test('navigation shows sign in link when not authenticated', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Sign In' })).toBeVisible();
  });
});
