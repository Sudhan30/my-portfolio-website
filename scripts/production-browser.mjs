import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, firefox, webkit } from '../design-package/node_modules/@playwright/test/index.mjs';
import AxeBuilder from '../design-package/node_modules/@axe-core/playwright/dist/index.mjs';
import { checkPlayables } from '../design-package/scripts/playable-checks.mjs';

const base = process.env.PRODUCTION_TEST_URL ?? 'http://127.0.0.1:4322';
// Never write into tracked files. Point PRODUCTION_BROWSER_RESULT elsewhere to keep the report.
const resultPath = process.env.PRODUCTION_BROWSER_RESULT ?? join(tmpdir(), 'production-browser.json');
const linkedin = 'https://www.linkedin.com/in/sudharsanarajasekaran/';
const headline = 'I build the data foundations AI agents can trust.';

// Public routes come from the built sitemap, so a new page is covered without editing this file.
const sitemap = await (await fetch(base + '/sitemap.xml')).text();
const routes = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]).pathname);
assert.equal(routes.length, 8, `sitemap routes: ${routes.join(', ')}`);
assert.ok(routes.includes('/'));
assert.equal(routes.filter((route) => route.startsWith('/work/')).length, 7);
const missing = '/does-not-exist/';

const result = { timestamp: new Date().toISOString(), base, browsers: [] };

async function noOverflow(page, label) {
  const size = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
  assert.ok(size.scroll <= size.client + 1, `${label}: horizontal overflow ${JSON.stringify(size)}`);
}

// Bounding box of a run of text, not of the paragraph that holds it.
async function textBox(page, text) {
  return page.evaluate((needle) => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const at = node.textContent.indexOf(needle);
      if (at < 0 || !node.parentElement.checkVisibility()) continue;
      const range = document.createRange();
      range.setStart(node, at);
      range.setEnd(node, at + needle.length);
      const rect = range.getBoundingClientRect();
      if (rect.width > 0) return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    }
    return null;
  }, text);
}

function inside(box, viewport, label) {
  assert.ok(box, `${label}: not found`);
  const fits = box.x >= 0 && box.y >= 0 && box.x + box.width <= viewport.width + 0.5 && box.y + box.height <= viewport.height + 0.5;
  assert.ok(fits, `${label}: outside ${viewport.width}x${viewport.height}: ${JSON.stringify(box)}`);
}

for (const [name, engine] of Object.entries({ chromium, firefox, webkit })) {
  let browser;
  try { browser = await engine.launch(); } catch (error) { result.browsers.push({ name, status: 'unavailable', reason: error.message.slice(0, 1200) }); continue; }
  const item = { name, status: 'passed', layouts: 0, axeScans: 0, violations: [], labelFailures: [], externalRequests: [], pageErrors: [], checks: [] };
  try {
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.addInitScript(() => { window.__cspViolations = []; document.addEventListener('securitypolicyviolation', (event) => window.__cspViolations.push(event.violatedDirective)); });
    page.on('pageerror', (error) => item.pageErrors.push(error.message));
    page.on('request', (req) => { if (!req.url().startsWith(base)) item.externalRequests.push(req.url()); });

    // A revisit may legitimately return 304 from a CDN. Accept it only for a URL this context already loaded with 200.
    const loaded = new Set();
    async function visit(url, expected) {
      const response = await page.goto(url);
      const status = response.status();
      const revisit = expected === 200 && status === 304 && loaded.has(url);
      assert.ok(status === expected || revisit, `${url}: expected ${expected}, got ${status}`);
      if (status === 200) loaded.add(url);
      return response;
    }

    for (const width of [320, 375, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      for (const route of [...routes, missing]) {
        const notFound = route === missing;
        await visit(base + route, notFound ? 404 : 200);
        await page.evaluate(() => document.fonts.ready);
        await noOverflow(page, `${width} ${route}`);
        assert.equal(await page.locator('h1').count(), 1, `${route}: one h1`);
        item.layouts++;
        // Each playable figure carries exactly one sample label and one caption.
        const playParts = await page.evaluate(() => [...document.querySelectorAll('.play')].map((play) => ({ labels: play.querySelectorAll('.preview-label').length, captions: play.querySelectorAll('.play-caption').length })));
        for (const part of playParts) assert.deepEqual(part, { labels: 1, captions: 1 }, `${route} at ${width}: one .preview-label and one .play-caption per .play`);
        if (notFound) assert.equal(await page.locator('link[rel=canonical]').count(), 0, '404 has no canonical link');
        else assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'), 'https://sudharsana.dev' + route);
        assert.deepEqual(await page.evaluate(() => window.__cspViolations), [], `${route}: CSP violations`);
        if (width === 390 || width === 1440) {
          const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
          item.axeScans++;
          item.violations.push(...axe.violations.map((v) => ({ route, width, id: v.id, impact: v.impact, nodes: v.nodes.length, first: v.nodes[0]?.target?.join(' ') })));
        }
        if (width === 375 || width === 390 || width === 1440) {
          // Rendered SVG label size in CSS px: computed font size times the SVG's screen scale.
          const labels = await page.evaluate(() => [...document.querySelectorAll('.play-stage svg text, .lineage svg text')]
            .filter((text) => text.checkVisibility() && text.getBoundingClientRect().width > 0)
            .map((text) => {
              const scale = text.ownerSVGElement.getScreenCTM()?.a ?? 1;
              return { text: text.textContent.trim().slice(0, 30), px: parseFloat(getComputedStyle(text).fontSize) * scale, svg: text.ownerSVGElement.getAttribute('class') || text.closest('.play')?.dataset.playable || 'svg' };
            }));
          const phone = width !== 1440;
          const bad = labels.filter((label) => (phone ? label.px < 11.95 : label.px > 24.05));
          if (bad.length) item.labelFailures.push({ route, width, count: bad.length, of: labels.length, worst: [...bad].sort((a, b) => (phone ? a.px - b.px : b.px - a.px))[0] });
        }
      }
    }
    item.checks.push(`layout and axe on ${routes.length} sitemap pages plus the 404; no overflow at 320, 375, 390, 768, 1440`);

    for (const viewport of [{ width: 390, height: 664 }, { width: 375, height: 667 }, { width: 390, height: 844 }, { width: 1440, height: 900 }]) {
      await page.setViewportSize(viewport);
      await page.goto(base + '/');
      await page.evaluate(() => document.fonts.ready);
      const label = `${viewport.width}x${viewport.height}`;
      const h1 = page.locator('h1');
      assert.equal((await h1.textContent()).trim(), 'Sudharsana Rajasekaran');
      inside(await h1.boundingBox(), viewport, `${label} h1`);
      inside(await page.locator('.profile-headline').boundingBox(), viewport, `${label} headline`);
      assert.equal((await page.locator('.profile-headline').textContent()).trim(), headline);
      for (const text of ['Staff Data Engineer', 'Walmart Global Tech', '1.8\u00a0million']) inside(await textBox(page, text), viewport, `${label} "${text}"`);
      const links = page.locator(`a[href="${linkedin}"]`);
      let seen = false;
      for (const link of await links.all()) {
        if (!(await link.isVisible())) continue;
        const box = await link.boundingBox();
        if (box && box.y >= 0 && box.y + box.height <= viewport.height && box.x >= 0 && box.x + box.width <= viewport.width + 0.5) seen = true;
      }
      assert.ok(seen, `${label}: a visible LinkedIn link inside the first viewport`);
      if (viewport.width <= 390) {
        // Every phone viewport must show the customer identity case link, fully, without scrolling.
        let identitySeen = false;
        for (const link of await page.locator('a[href="/work/customer-identity/"]').all()) {
          if (!(await link.isVisible())) continue;
          const box = await link.boundingBox();
          if (box && box.y >= 0 && box.y + box.height <= viewport.height && box.x >= 0 && box.x + box.width <= viewport.width + 0.5) identitySeen = true;
        }
        assert.ok(identitySeen, `${label}: customer identity case link inside the first viewport`);
      }
    }
    item.checks.push('first viewport holds name, role, employer, headline, 1.8 million and LinkedIn at 390x664, 375x667, 390x844, 1440x900; customer identity case link inside the first viewport at all three phone sizes');

    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(base + '/');
    const skip = page.locator('.skip-link');
    await skip.focus();
    await skip.press('Enter');
    assert.equal(new URL(page.url()).hash, '#main');
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'main', 'skip link moves focus to #main');
    item.checks.push('skip link moves focus to #main');
    for (const route of ['/', '/work/customer-identity/']) {
      await page.goto(base + route);
      await page.evaluate(() => { document.documentElement.style.zoom = '2'; });
      await noOverflow(page, `200% zoom ${route}`);
      await page.evaluate(() => { document.documentElement.style.zoom = ''; });
    }
    item.checks.push('200% CSS zoom without horizontal overflow on home and one case');
    await page.goto(base + '/');
    assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
    assert.deepEqual(await page.evaluate(() => window.__cspViolations), []);
    assert.equal(item.externalRequests.length, 0, item.externalRequests.join(', '));
    assert.equal(item.pageErrors.length, 0, item.pageErrors.join(', '));
    assert.equal((await context.cookies()).length, 0);
    item.checks.push('no external requests, page errors, cookies, storage entries or CSP violations');
    await context.close();

    const fresh = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    const freshPage = await fresh.newPage();
    await freshPage.goto(base + '/');
    await freshPage.evaluate(() => document.fonts.ready);
    item.mobileTransferBytes = await freshPage.evaluate(() => performance.getEntriesByType('resource').reduce((sum, entry) => sum + entry.transferSize, 0) + performance.getEntriesByType('navigation')[0].transferSize);
    assert.ok(item.mobileTransferBytes <= 700_000, `mobile transfer budget: ${item.mobileTransferBytes}`);
    item.checks.push('fresh mobile transfer of the home page within 700 KB');
    await fresh.close();

    const plain = await browser.newContext({ javaScriptEnabled: false });
    const nojs = await plain.newPage();
    await nojs.goto(base + '/');
    const first = nojs.locator('#work table tbody th a').first();
    const expected = (await first.textContent()).trim();
    await first.click();
    await nojs.waitForURL(/\/work\/[a-z-]+\/$/);
    assert.equal(await nojs.locator('h1').count(), 1);
    assert.equal((await nojs.locator('h1').textContent()).trim(), expected);
    item.checks.push('without JavaScript the first Work row opens its case, one h1 equal to the case headline');
    await plain.close();

    const playable = await checkPlayables(browser, base, routes, { cspViolations: true });
    assert.equal(playable.length, 8, `playable routes: ${playable.join(', ')}`);
    item.checks.push('playable figures on home and all seven cases under production CSP');

    if (name !== 'firefox') {
      const touch = await browser.newContext({ hasTouch: true, isMobile: true, reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });
      const touchPage = await touch.newPage();
      await touchPage.goto(base + '/work/customer-identity/');
      await touchPage.waitForFunction(() => document.querySelector('.play')?.dataset.enhanced === 'true');
      const play = touchPage.locator('.play');
      const radios = play.locator('.scenario-controls input[type=radio]');
      const chip = play.locator('.scenario-controls label').nth(1);
      await chip.scrollIntoViewIfNeeded();
      await chip.tap();
      assert.equal(await radios.nth(1).isChecked(), true, 'tap selects the chip');
      const shown = play.locator('.scenario-explanation:visible');
      assert.equal(await shown.count(), 1);
      assert.equal(await shown.getAttribute('id'), `${await radios.nth(1).getAttribute('name')}-${await radios.nth(1).getAttribute('value')}`);
      await noOverflow(touchPage, 'touch');
      item.checks.push('touch tap on a scenario chip changes the explanation');
      await touch.close();
    }
    // Asserted last so every other check still runs and reports when the label rule fails.
    assert.equal(item.labelFailures.length, 0, `SVG label floor (>=12px at 375 and 390) or ceiling (<=24px at 1440): ${JSON.stringify(item.labelFailures)}`);
    item.checks.push('SVG labels in figures and the lineage graph render at least 12px at 375 and 390 and at most 24px at 1440');
    assert.equal(item.violations.filter((v) => ['critical', 'serious'].includes(v.impact)).length, 0, JSON.stringify(item.violations.filter((v) => ['critical', 'serious'].includes(v.impact))));
  } catch (error) { item.status = 'failed'; item.error = error.stack; }
  finally { await browser.close(); result.browsers.push(item); }
}
await writeFile(resultPath, JSON.stringify(result, null, 2) + '\n');
for (const item of result.browsers) console.log(`${item.name}: ${item.status}; ${item.layouts ?? 0} layouts; ${item.axeScans ?? 0} axe scans${item.error ? '\n' + item.error : ''}`);
for (const item of result.browsers) if (item.labelFailures?.length) console.log(`label floor ${item.name}: ${item.labelFailures.length} route/width failures, e.g. ${JSON.stringify(item.labelFailures[0])}`);
for (const item of result.browsers) {
  const groups = Object.entries(Object.groupBy(item.violations ?? [], (v) => `${v.id} (${v.impact})`));
  for (const [rule, list] of groups) console.log(`axe ${item.name}: ${rule} on ${[...new Set(list.map((v) => `${v.route}@${v.width}`))].join(', ')}`);
}
assert.equal(result.browsers.filter((b) => b.status === 'failed').length, 0);
assert.ok(result.browsers.find((b) => b.name === 'chromium' && b.status === 'passed'));
assert.ok(result.browsers.find((b) => b.name === 'firefox' && b.status === 'passed'));
