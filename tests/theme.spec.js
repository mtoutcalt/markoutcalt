import { test, expect } from '@playwright/test';

// The site theme is set by `data-theme` on <html> (dark by default, see
// BaseHead.astro). CSS `color-scheme` must follow it so browser-drawn UI —
// scrollbars, form controls, autofill — matches the page instead of staying
// light on a dark page.

const rootColorScheme = (page) =>
  page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);

test.describe('Theme color-scheme', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('defaults to a dark color-scheme', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect.poll(() => rootColorScheme(page)).toBe('dark');
  });

  test('follows the theme toggle', async ({ page }) => {
    await page.goto('/');
    await page.locator('#vanilla-theme-toggle').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect.poll(() => rootColorScheme(page)).toBe('light');

    await page.locator('#vanilla-theme-toggle').click();
    await expect.poll(() => rootColorScheme(page)).toBe('dark');
  });

  test('keeps a saved light theme across page loads', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('theme', 'light'));
    await page.goto('/');
    await expect.poll(() => rootColorScheme(page)).toBe('light');
  });
});
