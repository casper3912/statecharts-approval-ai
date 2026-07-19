// Playwright test suite for statecharts-approval-ai.html
// Run: PLAYWRIGHT_BROWSERS_PATH=... npx playwright test site.spec.js
const { test, expect } = require('playwright/test');

const FILE_URL = require('url').pathToFileURL(require('path').resolve(__dirname, '..', 'index.html')).href;
const SHOTS = require('path').resolve(__dirname, '..', 'screenshots');

let consoleErrors;
test.beforeEach(async ({ page }) => {
  consoleErrors = [];
  page.on('pageerror', e => consoleErrors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') consoleErrors.push('console: ' + m.text()); });
  await page.goto(FILE_URL);
});
test.afterEach(() => expect(consoleErrors, 'no JS errors').toEqual([]));

test('page loads with title and all main sections', async ({ page }) => {
  await expect(page).toHaveTitle(/Statecharts, Approval Testing/);
  for (const id of ['intro','statecharts','approval','combo','ai','references'])
    await expect(page.locator('#' + id)).toBeVisible();
});

test('every TOC link points at an existing element', async ({ page }) => {
  const hrefs = await page.locator('#toc a').evaluateAll(as => as.map(a => a.getAttribute('href')));
  expect(hrefs.length).toBeGreaterThanOrEqual(15);
  for (const h of hrefs) {
    expect(h).toMatch(/^#/);
    await expect(page.locator(h), `target ${h} exists`).toHaveCount(1);
  }
});

test('simulator: initial state, event routing, happy path', async ({ page }) => {
  await expect(page.locator('#sim-state')).toHaveText('idle');
  // unhandled events are disabled in idle
  await expect(page.locator('#btn-RESOLVE')).toBeDisabled();
  await expect(page.locator('#btn-RETRY')).toBeDisabled();
  await page.click('#btn-FETCH');
  await expect(page.locator('#sim-state')).toHaveText('loading');
  await expect(page.locator('#st-loading')).toHaveClass(/active/); // SVG highlight follows
  await page.click('#btn-RESOLVE');
  await expect(page.locator('#sim-state')).toHaveText('success');
  await page.click('#btn-RESET');
  await expect(page.locator('#sim-state')).toHaveText('idle');
  await expect(page.locator('#sim-ctx')).toHaveText('{ retries: 0 }');
});

test('simulator: retry guard blocks after 3 retries', async ({ page }) => {
  await page.click('#btn-FETCH');
  for (let i = 1; i <= 3; i++) {
    await page.click('#btn-REJECT');
    await page.click('#btn-RETRY');
    await expect(page.locator('#sim-ctx')).toHaveText(`{ retries: ${i} }`);
    await expect(page.locator('#sim-state')).toHaveText('loading');
  }
  await page.click('#btn-REJECT');
  await page.click('#btn-RETRY'); // 4th retry: guard must block
  await expect(page.locator('#sim-state')).toHaveText('failure');
  await expect(page.locator('#sim-ctx')).toHaveText('{ retries: 3 }');
  await expect(page.locator('#sim-log')).toContainText('blocked by guard');
});

test('path generation enumerates all 13 reachable configurations', async ({ page }) => {
  await page.click('#btn-genpaths');
  await expect(page.locator('#paths-out p')).toContainText('13 reachable configurations');
  await expect(page.locator('#paths-out .path-card')).toHaveCount(13);
  await expect(page.locator('#paths-out .path-card').first()).toContainText('(initial)');
  await expect(page.locator('#paths-out')).toContainText('state: success, retries: 3');
});

test('approval demo: pass, behavioral-drift diff, and approve', async ({ page }) => {
  await page.click('#btn-runscenario');
  await expect(page.locator('#verdict')).toContainText('PASS');
  await expect(page.locator('#btn-approve')).toBeDisabled();
  // introduce the "code change" (maxRetries 3 -> 2)
  await page.check('#chg-toggle');
  await page.click('#btn-runscenario');
  await expect(page.locator('#verdict')).toContainText('FAIL');
  await expect(page.locator('#diff-out .del').first()).toBeVisible();
  await expect(page.locator('#diff-out .add')).toContainText([/BLOCKED by guard/]);
  // human approves the new behavior
  await expect(page.locator('#btn-approve')).toBeEnabled();
  await page.click('#btn-approve');
  await expect(page.locator('#verdict')).toContainText('PASS');
  await expect(page.locator('#btn-approve')).toBeDisabled();
});

test('references: well-formed external links, no external page resources', async ({ page }) => {
  const links = await page.locator('#references a').evaluateAll(as => as.map(a => a.href));
  expect(links.length).toBeGreaterThanOrEqual(25);
  for (const l of links) expect(l).toMatch(/^https?:\/\//);
  // self-contained: no <img src>, <link href>, <script src> pointing anywhere
  expect(await page.locator('img, link[rel=stylesheet], script[src]').count()).toBe(0);
});

test('theme toggle flips data-theme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.click('#theme-toggle');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.click('#theme-toggle');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('screenshots: desktop light/dark + mobile', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.click('#btn-genpaths');
  await page.click('#btn-runscenario');
  await page.screenshot({ path: SHOTS + '/desktop-light-full.png', fullPage: true });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.screenshot({ path: SHOTS + '/desktop-dark-top.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: SHOTS + '/mobile-top.png' });
});

test('no horizontal overflow on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = await page.evaluate(() =>
    document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, 'page must not scroll horizontally on a 390px viewport').toBeLessThanOrEqual(0);
});

/* ---------------- visual regression: pixel baselines ---------------- */
const VR = { maxDiffPixelRatio: 0.001 };

test('visual regression: statechart simulator (light)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('#sim')).toHaveScreenshot('sim-light.png', VR);
});

test('visual regression: hero + TOC (dark)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page).toHaveScreenshot('hero-dark.png', VR);
});

test('visual regression: approval demo after failing run (light)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.check('#chg-toggle');
  await page.click('#btn-runscenario');
  await expect(page.locator('#verdict')).toContainText('FAIL');
  await expect(page.locator('#approval-demo')).toHaveScreenshot('approval-fail-light.png', VR);
});

/* ---------------- print, accessibility, chrome, behavior ---------------- */

test('print stylesheet hides chrome and exposes link URLs', async ({ page }) => {
  await page.emulateMedia({ media: 'print' });
  for (const sel of ['#toc', '#theme-toggle', '#progress'])
    await expect(page.locator(sel)).toBeHidden();
  // a[href^=http]::after must render the URL in print
  const after = await page.locator('#references a').first().evaluate(a =>
    getComputedStyle(a, '::after').content);
  expect(after, 'printed links show their URL').toContain('https://');
});

test('accessibility basics: landmarks, headings, labels', async ({ page }) => {
  await expect(page.locator('main')).toHaveCount(1);
  await expect(page.locator('nav[aria-label="Table of contents"]')).toHaveCount(1);
  await expect(page.locator('h1')).toHaveCount(1);
  // no skipped heading levels (h1 -> h2 -> h3 only)
  const levels = await page.locator('h1, h2, h3, h4').evaluateAll(hs => hs.map(h => +h.tagName[1]));
  for (let i = 1; i < levels.length; i++)
    expect(levels[i] - levels[i - 1], `heading after h${levels[i-1]} jumps to h${levels[i]}`).toBeLessThanOrEqual(1);
  // both diagrams are labelled images for screen readers
  expect(await page.locator('svg[role="img"][aria-label]').count()).toBe(2);
  // event log announces politely
  await expect(page.locator('#sim-log')).toHaveAttribute('aria-live', 'polite');
});

test('progress bar and TOC highlight react to scroll', async ({ page }) => {
  await page.locator('#references').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const width = await page.locator('#progress').evaluate(el => parseFloat(el.style.width));
  expect(width, 'progress bar advances').toBeGreaterThan(50);
  await expect(page.locator('#toc a.active')).toHaveCount(1);
});

test('simulator is keyboard-operable', async ({ page }) => {
  await page.locator('#btn-FETCH').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#sim-state')).toHaveText('loading');
  await page.locator('#btn-REJECT').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#sim-state')).toHaveText('failure');
});

test('approval demo: re-run after approval stays green (idempotent)', async ({ page }) => {
  await page.check('#chg-toggle');
  await page.click('#btn-runscenario');
  await page.click('#btn-approve');
  await page.click('#btn-runscenario');   // same changed behavior, now approved
  await expect(page.locator('#verdict')).toContainText('PASS');
  await expect(page.locator('#diff-out .del')).toHaveCount(0);
});

test('path generation is deterministic across clicks', async ({ page }) => {
  await page.click('#btn-genpaths');
  const first = await page.locator('#paths-out').innerText();
  await page.click('#btn-genpaths');
  expect(await page.locator('#paths-out').innerText()).toBe(first);
});

test('emailability budget: single small file, no storage APIs', async ({ page }) => {
  const fs = require('fs');
  const FILE = require('path').resolve(__dirname, '..', 'index.html');
  const size = fs.statSync(FILE).size;
  expect(size, 'attachment-friendly size').toBeLessThan(200 * 1024);
  const src = fs.readFileSync(FILE, 'utf8');
  expect(src).not.toMatch(/localStorage|sessionStorage|indexedDB|fetch\(/);
});
