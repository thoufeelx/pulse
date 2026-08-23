import { test, expect } from '@playwright/test';

test('explore home page', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('domcontentloaded');

  // Take a screenshot
  await page.screenshot({ path: 'home-page.png', fullPage: true });

  // Check title
  const title = await page.title();
  console.log('Title:', title);

  // Check for key elements (desktop cinematic or mobile landing)
  const heroOverlay = await page.locator('[class*="ph-card"], .ml-root').count();
  console.log('ph-card/ml-root elements:', heroOverlay);

  // Check for navigation
  const navItems = await page.locator('.ph-nav span, .ml-bar-links a').allTextContents();
  console.log('Nav items:', navItems);

  // Check for search
  const searchInput = await page.locator('.ph-search input, .ml-search input').count();
  console.log('Search input:', searchInput);

  // Scroll down
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(2000);

  // Check for History link
  const historyLink = await page.locator('span:has-text("History"), a:has-text("History")').count();
  console.log('History link:', historyLink);

  // Take screenshot after scroll
  await page.screenshot({ path: 'home-page-scrolled.png', fullPage: true });
});

test('explore monitor page', async ({ page }) => {
  await page.goto('/monitor');
  await page.waitForLoadState('domcontentloaded');

  await page.screenshot({ path: 'monitor-page.png', fullPage: true });

  const title = await page.title();
  console.log('Monitor page title:', title);

  // Check search form
  const searchForm = await page.locator('.mm-search').count();
  console.log('Search form:', searchForm);

  // Search for a product
  await page.fill('.mm-search input', 'Samsung S25 Ultra');
  await page.click('.mm-search-go');
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(3000);

  await page.screenshot({ path: 'monitor-search-results.png', fullPage: true });

  const results = await page.locator('.mm-card').count();
  console.log('Search results:', results);
});

test('explore monitors history page', async ({ page }) => {
  await page.goto('/monitors');
  await page.waitForLoadState('domcontentloaded');

  await page.screenshot({ path: 'monitors-page.png', fullPage: true });

  const title = await page.title();
  console.log('Monitors page title:', title);

  const monitors = await page.locator('.ms-card').count();
  console.log('Monitors cards:', monitors);
});