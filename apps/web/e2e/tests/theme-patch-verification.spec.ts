import { test, expect } from '@playwright/test';

test.describe('next-themes patch verification', () => {
  test('no React 19 script tag warning on initial load', async ({ page }) => {
    const consoleMessages: string[] = [];
    page.on('console', msg => consoleMessages.push(msg.text()));
    
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    
    // Check for React 19 script tag warning
    const scriptTagWarnings = consoleMessages.filter(msg => 
      msg.includes('Encountered a script tag') || 
      msg.includes('script tag') && msg.includes('React')
    );
    
    console.log('Console messages:', consoleMessages);
    console.log('Script tag warnings:', scriptTagWarnings);
    
    expect(scriptTagWarnings).toHaveLength(0);
  });

  test('theme script present in initial HTML (SSR)', async ({ page }) => {
    const response = await page.goto('/');
    const html = await response!.text();
    
    // Verify the no-flash theme script is in the SSR HTML
    expect(html).toContain('suppressHydrationWarning');
    expect(html).toContain('dangerouslySetInnerHTML');
    expect(html).toContain('class');
    expect(html).toContain('theme');
    expect(html).toContain('light');
    expect(html).toContain('dark');
  });

  test('theme toggle works', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    
    // Get initial theme
    const initialTheme = await page.evaluate(() => document.documentElement.className);
    console.log('Initial theme:', initialTheme);
    
    // Click theme toggle in navigation (if present)
    const themeToggle = page.locator('button[aria-label*="theme" i], button[aria-label*="dark" i], button[aria-label*="light" i]').first();
    if (await themeToggle.isVisible({ timeout: 2000 })) {
      await themeToggle.click();
      await page.waitForTimeout(100);
      
      const newTheme = await page.evaluate(() => document.documentElement.className);
      console.log('New theme:', newTheme);
      expect(newTheme).not.toBe(initialTheme);
    }
  });

  test('theme persists across reload', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    
    // Set theme to dark via localStorage
    await page.evaluate(() => {
      localStorage.setItem('theme', 'dark');
      document.documentElement.classList.remove('light');
      document.documentElement.classList.add('dark');
    });
    
    // Reload
    await page.reload();
    await page.waitForLoadState('networkidle');
    
    const theme = await page.evaluate(() => document.documentElement.className);
    expect(theme).toContain('dark');
  });

  test('no script tag warning on Fast Refresh simulation (remount)', async ({ page }) => {
    const consoleMessages: string[] = [];
    page.on('console', msg => consoleMessages.push(msg.text()));
    
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    
    // Simulate component remount by forcing a re-render via HMR-like behavior
    // Navigate away and back to trigger potential remount
    await page.goto('/explore');
    await page.waitForLoadState('networkidle');
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    
    const scriptTagWarnings = consoleMessages.filter(msg => 
      msg.includes('Encountered a script tag') || 
      (msg.includes('script tag') && msg.includes('React'))
    );
    
    console.log('Script tag warnings after navigation:', scriptTagWarnings);
    expect(scriptTagWarnings).toHaveLength(0);
  });
});
