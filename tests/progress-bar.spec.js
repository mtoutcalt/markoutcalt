import { test, expect } from '@playwright/test';

// The reading-progress bar on blog posts (src/components/progressBar.astro).
// It is driven by a CSS scroll-driven animation (`animation-timeline: scroll()`),
// with a small JS fallback only for browsers that lack it.

const LONG_POST = '/blog/art-unix-design-rules';

// Rendered width of the bar as a fraction of the viewport (it is a full-width
// element scaled with scaleX, and boundingBox reflects the transform).
async function barFill(page) {
  const box = await page.locator('.progress-bar').boundingBox();
  const viewport = page.viewportSize();
  return box ? box.width / viewport.width : 0;
}

async function supportsScrollTimelines(browser) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const supported = await page.evaluate(() => CSS.supports('animation-timeline', 'scroll()'));
  await context.close();
  return supported;
}

test.describe('Reading progress bar', () => {
  test('is empty at the top and full at the bottom', async ({ page }) => {
    await page.goto(LONG_POST);
    await expect.poll(() => barFill(page)).toBeLessThan(0.02);

    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect.poll(() => barFill(page)).toBeGreaterThan(0.98);
  });

  test('tracks the scroll position part-way down', async ({ page }) => {
    await page.goto(LONG_POST);
    await page.evaluate(() => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      window.scrollTo(0, scrollable / 2);
    });
    await expect.poll(() => barFill(page)).toBeGreaterThan(0.45);
    await expect.poll(() => barFill(page)).toBeLessThan(0.55);
  });

  test('is decorative: hidden from assistive technology', async ({ page }) => {
    // Screen readers already announce scroll position; a progressbar that
    // changes on every scroll is noise. It should not be in the a11y tree.
    await page.goto(LONG_POST);
    await expect(page.getByRole('progressbar')).toHaveCount(0);
    await expect(page.locator('.progress-bar-container')).toHaveAttribute('aria-hidden', 'true');
  });

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false });

    test('still fills as you scroll', async ({ page, browser }) => {
      test.skip(!(await supportsScrollTimelines(browser)), 'browser lacks scroll-driven animations');

      await page.goto(LONG_POST);
      await expect.poll(() => barFill(page)).toBeLessThan(0.02);

      await page.mouse.move(100, 300);
      await page.mouse.wheel(0, 1_000_000);
      await expect.poll(() => barFill(page)).toBeGreaterThan(0.98);
    });

    test('is not rendered on the /links page', async ({ page }) => {
      await page.goto('/links');
      await expect(page.locator('.progress-bar')).toHaveCount(0);
    });
  });
});
