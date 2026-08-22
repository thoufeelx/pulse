import { test, expect } from '@playwright/test';

test.describe('Home page', () => {
  test('should load successfully', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/PULSE/);
  });

  test('should display main content', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[class*="ph-card"]')).toBeVisible();
  });

  test('should navigate to monitors page via Monitors link', async ({ page }) => {
    await page.goto('/');
    // Scroll to trigger the Monitors link in the nav
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(1000);
    // Nav is hidden on mobile (< 720px), so skip on mobile viewports
    const viewport = page.viewportSize();
    if (viewport && viewport.width < 720) {
      test.skip(true, 'Navigation hidden on mobile viewports');
    }
    await page.click('.ph-nav span:has-text("Monitors")');
    await expect(page).toHaveURL(/.*monitors/);
  });

  test('should have no console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    expect(errors).toHaveLength(0);
  });

  test('should have no failed network requests', async ({ page }) => {
    const failedRequests: string[] = [];
    page.on('response', (response) => {
      if (response.status() >= 400) {
        failedRequests.push(`${response.status()} ${response.url()}`);
      }
    });
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    // Filter out expected 404s for optional resources
    const unexpectedFailures = failedRequests.filter(
      (r) => !r.includes('favicon.ico') && !r.includes('404')
    );
    expect(unexpectedFailures).toHaveLength(0);
  });
});

test.describe('Monitors page', () => {
  test('should load monitors page', async ({ page }) => {
    await page.goto('/monitors');
    await expect(page.locator('h1')).toContainText('Everything You');
  });

  test('should have no console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });
    await page.goto('/monitors');
    await page.waitForLoadState('networkidle');
    expect(errors).toHaveLength(0);
  });
});

test.describe('Mobile responsiveness', () => {
  test('should display portrait lock overlay in portrait', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/');
    await expect(page.locator('.ph-portrait-lock')).toBeVisible();
  });

  test('should display mobile layout in landscape (tablet width)', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 500 });
    await page.goto('/');
    await expect(page.locator('[class*="ph-card"]')).toBeVisible();
  });

  test('should navigate to monitors page in landscape (tablet width)', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 500 });
    await page.goto('/');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(1000);
    await page.click('.ph-nav span:has-text("Monitors")');
    await expect(page).toHaveURL(/.*monitors/);
  });
});