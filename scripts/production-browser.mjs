import { checkHero } from './hero-checks.mjs';
import { checkFocus } from './focus-checks.mjs';
import { checkHeaders } from './header-checks.mjs';
import { checkLook } from './look-checks.mjs';
import { checkReview } from './review-checks.mjs';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { chromium, firefox, webkit, expect } from '../design-package/node_modules/@playwright/test/index.mjs';
import AxeBuilder from '../design-package/node_modules/@axe-core/playwright/dist/index.mjs';
import { checkPlayables } from '../design-package/scripts/playable-checks.mjs';

const base=process.env.PRODUCTION_TEST_URL ?? 'http://127.0.0.1:4322';
const routes=['/','/work/ai-chat/','/work/data-platform/','/work/argus/','/work/freshprobe/','/work/gtm-agents/','/work/customer-identity/','/work/affiliate-pipeline/','/work/','/ai/','/projects/'];
const result={timestamp:new Date().toISOString(),base,browsers:[]};

// Which navigation entry each route marks, and how.
const lists = { '/work/': ['/work/gtm-agents/', '/work/customer-identity/', '/work/affiliate-pipeline/'],
  '/ai/': ['/work/gtm-agents/', 'healthforce', 'hearth', 'recall-storm', 'https://babblescribe.com/'],
  '/projects/': ['https://babblescribe.com/', '/work/argus/', '/work/data-platform/'] };
const current = { '/work/': ['Work', 'page'], '/ai/': ['AI projects', 'page'], '/projects/': ['Projects', 'page'],
  '/work/gtm-agents/': ['Work', 'true'], '/work/customer-identity/': ['Work', 'true'], '/work/affiliate-pipeline/': ['Work', 'true'],
  '/work/argus/': ['Projects', 'true'], '/work/data-platform/': ['Projects', 'true'] };

async function checkNavigation(page, route, width) {
  const nav = await page.locator('.site-nav a').evaluateAll((links) => links.map((link) => {
    const box = link.getBoundingClientRect();
    return { text: link.textContent.trim(), current: link.getAttribute('aria-current'), line: getComputedStyle(link).textDecorationLine,
      left: box.left, right: box.right, top: box.top, width: box.width, height: box.height, size: parseFloat(getComputedStyle(link).fontSize) };
  }));
  assert.deepEqual(nav.map((link) => link.text), ['Work', 'AI projects', 'Projects', 'Writing', 'About']);
  const marked = nav.filter((link) => link.current);
  assert.deepEqual(marked.map((link) => [link.text, link.current]), current[route] ? [current[route]] : [], `${route}: current page`);
  for (const link of marked) assert.equal(link.line, 'underline', `${route}: the current page is underlined`);
  nav.forEach((link, i) => {
    assert.ok(link.left >= 0 && link.right <= width, `${width} ${link.text}: inside the screen`);
    assert.ok(Math.abs(link.top - nav[0].top) < 1, `${width}: one row`);
    if (i) assert.ok(link.left >= nav[i - 1].right, `${width}: no overlap`);
    if (width <= 960) assert.ok(link.width >= 44 && link.height >= 44 && link.size >= 14, `${width} ${link.text}: ${link.width} by ${link.height}`);
  });
}

async function checkList(page, route) {
  const hrefs = await page.locator('[data-entry] h2 a').evaluateAll((links) => links.map((link) => link.getAttribute('href')));
  assert.equal(hrefs.length, lists[route].length, route);
  lists[route].forEach((part, i) => assert.ok(hrefs[i].includes(part), `${route}: ${hrefs[i]}`));
  const pictures = page.locator('[data-entry] .listing-visual img');
  assert.equal(await pictures.count(), hrefs.length, `${route}: a picture per entry`);
  for (const picture of await pictures.all()) {
    assert.ok((await picture.getAttribute('alt')).trim(), `${route}: the picture is named`);
    await picture.scrollIntoViewIfNeeded();
    await expect.poll(() => picture.evaluate((img) => img.complete && img.naturalWidth === 960)).toBe(true);
  }
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
}

function trackCspViolations() {
  window.__cspViolations = [];
  document.addEventListener('securitypolicyviolation', (event) => {
    window.__cspViolations.push(event.violatedDirective);
  });
}

// With scripting the pictures share one stage and the topics are a single list;
// without it every topic keeps its own picture in a grid.
async function checkFocusLayout(page, width, scripted = true) {
  const problems = await page.locator('#focus').evaluate((section, { width, scripted }) => {
    const entries = [...section.querySelectorAll('[data-focus-panel]')];
    const problems = [];
    if (entries.length !== 6) problems.push('Expected six focus entries');
    const bounds = entries.map((entry) => entry.getBoundingClientRect());
    const columns = new Set(bounds.map((box) => Math.round(box.left))).size;
    const expected = scripted ? 1 : width >= 1100 ? 3 : width >= 800 ? 2 : 1;
    if (columns !== expected) problems.push(`Expected ${expected} columns, found ${columns}`);
    const pictures = section.querySelectorAll('.focus-figure');
    if (pictures.length !== 6) problems.push('Expected six pictures');
    if (section.querySelectorAll('.focus-stage .focus-figure').length !== (scripted ? 6 : 0)) problems.push('Pictures are in the wrong place');
    entries.forEach((entry, index) => {
      const box = bounds[index];
      const name = entry.querySelector('h3').textContent.trim();
      const parts = [...entry.querySelectorAll('h3, p, img')];
      if (entry.querySelectorAll('h3, p').length !== 3) problems.push(`${name}: missing text`);
      for (const part of parts) {
        const style = getComputedStyle(part);
        const rects = [...(part.matches('h3, p') ? (() => { const range = document.createRange(); range.selectNodeContents(part); return range.getClientRects(); })() : part.getClientRects())];
        if (style.visibility !== 'visible' || style.display === 'none' || !rects.length) problems.push(`${name}: hidden ${part.tagName}`);
        if (rects.some((rect) => rect.left < box.left - 1 || rect.right > box.right + 1 || rect.top < box.top - 1 || rect.bottom > box.bottom + 1)) {
          problems.push(`${name}: clipped ${part.tagName} "${part.textContent.trim()}"`);
        }
      }
      for (let node = entry; node; node = node.parentElement) {
        if (getComputedStyle(node).opacity !== '1') problems.push(`${name}: faded`);
      }
    });
    return problems;
  }, { width, scripted });
  assert.deepEqual(problems, [], `${width}px homepage focus entries`);
}

// Nothing on the homepage waits for a scroll. Only the stack stream moves: its two
// tracks drift and the tools inside them bob. `moves` is false where motion is off.
async function checkStillPage(page, moves) {
  // Resizing across a breakpoint recolours links; let those one-off transitions end.
  // Polled from here: without page scripts, Firefox never settles an in page promise.
  await expect.poll(() => page.evaluate(() => document.getAnimations()
    .filter((animation) => animation.transitionProperty && animation.playState === 'running').length)).toBe(0);
  const state = await page.evaluate(() => {
    // The stack pause control is a transparent native checkbox laid over its visible label.
    const faded = [...document.querySelectorAll('body, body *')]
      .filter((el) => !el.matches('#stack .toggle input, [data-hero-cards] .stage img, [data-hero-cards] .stage canvas, [data-focus-view] canvas') && Number(getComputedStyle(el).opacity) < 1)
      .map((el) => `${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''}`);
    const moving = document.getAnimations()
      // The stages fade between pictures once.
      .filter((animation) => animation.playState === 'running' && !animation.effect.target.closest('[data-hero-cards], [data-focus-view]'))
      .map((animation) => {
        const target = animation.effect.target;
        if (animation.animationName === 'drift' && target.matches('#stack .track')) return 'drift';
        if (animation.animationName === 'bob' && target.matches('#stack .track .tool')) return 'bob';
        return `${target.tagName.toLowerCase()}.${target.getAttribute('class') ?? ''} ${animation.animationName ?? 'transition'}`;
      });
    const count = (name) => moving.filter((item) => item === name).length;
    return {
      faded,
      other: moving.filter((item) => item !== 'drift' && item !== 'bob'),
      drift: count('drift'),
      bob: count('bob'),
      tools: document.querySelectorAll('#stack .track .tool').length,
    };
  });
  assert.deepEqual(state.faded, [], 'homepage elements below full opacity');
  assert.deepEqual(state.other, [], 'homepage running animations outside the stack stream');
  assert.equal(state.drift, moves ? 2 : 0, 'drifting stack tracks');
  assert.equal(state.bob, moves ? state.tools : 0, 'bobbing stack tools');
}

for(const [name,engine] of Object.entries({chromium,firefox,webkit})) {
  let browser;try{browser=await engine.launch();}catch(error){result.browsers.push({name,status:'unavailable',reason:error.message.slice(0,1200)});continue;}
  const item={name,status:'passed',layouts:0,axeScans:0,violations:[],externalRequests:[],pageErrors:[],checks:[]};
  try{
    const context=await browser.newContext({reducedMotion:'reduce'});const page=await context.newPage();
    await page.addInitScript(trackCspViolations);
    page.on('pageerror',error=>item.pageErrors.push(error.message));
    page.on('request',req=>{if(!req.url().startsWith(base))item.externalRequests.push(req.url());});
    const internal=new Set();
    for(const width of [320,390,768,799,800,1099,1100,1440]){
      await page.setViewportSize({width,height:1000});
      for(const route of [799,800,1099,1100].includes(width) ? ['/'] : routes){
        const response=await page.goto(base+route);assert.equal(response.status(),200,route);
        await page.evaluate(()=>document.fonts.ready);
        if (route === '/work/gtm-agents/') {
          await page.waitForSelector('.play[data-enhanced=true]');
          const answer = page.locator('[data-answer="0"]');
          assert.equal(await answer.textContent(), 'Nothing to report');
          await page.getByRole('radio', {name: 'Shared account'}).check();
          assert.equal(await answer.textContent(), 'Northwind Traders');
          assert.equal(await page.locator('.story-resource').getAttribute('href'), '/work/customer-identity/');
        }
        await checkNavigation(page, route, width);
        if (lists[route]) await checkList(page, route);
        for (const link of await page.locator('a[href^="/"]').evaluateAll((links) => links.map((a) => a.getAttribute('href')))) internal.add(link);
        if (route === '/') {
          await checkFocusLayout(page, width);
          const reddit = page.locator('header').getByRole('link', { name: 'Reddit' });
          assert.equal(await reddit.getAttribute('href'), 'https://www.reddit.com/user/sudhan03/');
          assert.ok(await reddit.evaluate(link => {
            const box = link.getBoundingClientRect();
            return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) === link;
          }), `Reddit must be visible and clickable at ${width}px`);
          assert.equal(await page.locator('h1').innerText(), 'I build data platforms and the AI systems that run on top of them.');
          assert.doesNotMatch(await page.locator('#person').innerText(), /Walmart/i);
          assert.match(await page.locator('#person p').first().innerText(), /distributed data systems and applied AI/);
          assert.deepEqual(await page.locator('#work a').evaluateAll(links => links.map(a => a.getAttribute('href'))),
            ['/work/gtm-agents/', 'https://blog.sudharsana.dev/post/healthforce-snowflake-anthropic-hackathon',
             'https://blog.sudharsana.dev/post/hearth-housing-navigator-hackathon', 'https://babblescribe.com/', '/work/', '/ai/', '/projects/']);
          assert.equal(await page.locator('[data-hero-cards] img').count(), 1);
          const stack = await page.locator('#stack .tool:visible').allTextContents();
          assert.equal(new Set(stack).size, 46);
          assert.deepEqual(stack.slice(0, 4), ['Apache Spark', 'Kafka', 'Structured Streaming', 'CRM integration']);
          assert.deepEqual(stack.slice(24, 26).map(x => x.replace('↗', '').trim()), ['LLM evaluation', 'MCP']);
          assert.equal(await page.locator('.distinctions a[href^="https://doi.org/"]').count(), 2);
          assert.match(await page.locator('#background').innerText(), /Data Scientist → Senior Data Engineer → Staff Data Engineer/);
          assert.doesNotMatch(await page.locator('main').innerText(), /\b\d/);
          for (const skill of ['Python', 'Scala', 'Apache Spark', 'LangGraph', 'MCP', 'Langfuse', 'Vertex AI']) {
            assert.ok(stack.some(label => label.includes(skill)), skill);
          }
          assert.equal(await page.locator('#stack a:visible').count(), 14);
          assert.equal(await page.locator('#stack').evaluate(el => el.getAnimations({ subtree: true }).length), 0);
          assert.deepEqual(await page.locator('.principle-item a').evaluateAll(links => links.map(a => a.pathname)),
            ['/work/affiliate-pipeline/']);
          if (width === 390) {
            const action = page.getByRole('link', { name: 'Explore my work' });
            assert.equal(await action.getAttribute('href'), '#work');
            const link = await action.boundingBox();
            assert.ok(link && link.y >= 0 && link.y + link.height <= 844, 'Work link visible on first phone screen');
          }
          const employers = page.locator('#background .employer-logo');
          await expect(employers).toHaveCount(4);
          await employers.last().scrollIntoViewIfNeeded();
          await expect.poll(() => employers.evaluateAll(images =>
            images.every(img => img.complete && img.naturalWidth === 108 && img.alt === '' && img.getBoundingClientRect().width === 36)
          )).toBe(true);
          const marks = page.locator('#credentials .credential-logo');
          await expect(marks).toHaveCount(3);
          await marks.first().scrollIntoViewIfNeeded();
          await expect.poll(() => marks.evaluateAll(images =>
            images.every(img => img.complete && img.naturalWidth > 0)
          )).toBe(true);
        }
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),`${width} ${route}: overflow`);
        assert.equal(await page.locator('h1').count(),1);item.layouts++;
        assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),'https://sudharsana.dev'+route);
        assert.deepEqual(await page.evaluate(()=>window.__cspViolations),[]);
        if(width===390 || width===1440){const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();item.axeScans++;item.violations.push(...axe.violations.map(v=>({route,width,id:v.id,impact:v.impact})));}
      }
    }
    // Every internal link and fragment collected above leads somewhere.
    for(const link of internal){
      const [path,fragment]=link.split('#');
      const response=await page.goto(base+link);
      assert.ok(!response || response.status()===200,link);
      if(fragment) assert.equal(await page.locator(`[id="${fragment}"]`).count(),1,link);
    }
    item.checks.push('navigation, current page, list pages and internal links');
    await page.goto(base);
    await checkStillPage(page, false);
    item.checks.push('homepage fully visible and still with reduced motion');
    for(const route of ['/does-not-exist/','/design/']){const response=await page.goto(base+route);assert.equal(response.status(),404);}
    item.checks.push('unknown and review routes return 404');
    assert.equal(item.externalRequests.length,0);assert.equal(item.pageErrors.length,0);
    assert.equal((await context.cookies()).length,0);await context.close();
    const animated = await browser.newContext({ reducedMotion: 'no-preference', viewport: { width: 1440, height: 1000 } });
    const p = await animated.newPage();
    await p.addInitScript(trackCspViolations);
    p.on('pageerror', (error) => item.pageErrors.push(error.message));
    p.on('request', (req) => { if (!req.url().startsWith(base)) item.externalRequests.push(req.url()); });
    await p.goto(base);
    await p.evaluate(() => document.fonts.ready);
    await checkStillPage(p, true);
    const height = await p.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < height; y += 500) {
      await p.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
      await checkStillPage(p, true);
    }
    await p.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    assert.deepEqual(await p.evaluate(() => window.__cspViolations), []);
    assert.deepEqual(item.pageErrors, []);
    assert.deepEqual(item.externalRequests, []);
    assert.equal((await animated.cookies()).length, 0);
    item.checks.push('only the stack stream moves, before and during scrolling');
    assert.equal(await p.locator('#stack .track').evaluateAll(rows => rows.filter(row => row.getAnimations().length).length), 2);
    await p.locator('#stack input').check();
    assert.equal(await p.locator('#stack .tool:visible').count(), 46);
    await expect.poll(() => p.locator('#stack').evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
    item.checks.push('pausable stack links');
    await animated.close();

    const plain = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    const nojs = await plain.newPage();
    await nojs.goto(base);
    await nojs.getByRole('link', { name: 'Explore my work' }).click();
    assert.equal(new URL(nojs.url()).hash, '#work');
    assert.equal(await nojs.getByRole('heading', { name: 'Selected work' }).isVisible(), true);
    // The hash changes before native smooth scrolling finishes in WebKit.
    await expect.poll(() => nojs.locator('#work').evaluate(section => {
      const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
      return Math.abs(section.getBoundingClientRect().top - padding);
    })).toBeLessThan(2);
    await nojs.locator('footer a[href="/#focus"]').click();
    assert.equal(new URL(nojs.url()).hash, '#focus');
    assert.equal(await nojs.getByRole('heading', { name: 'Engineering focus' }).isVisible(), true);
    assert.equal(await nojs.locator('.focus-entry:visible').count(), 6);
    for (const width of [320, 390, 768, 799, 800, 1099, 1100, 1440]) {
      await nojs.setViewportSize({ width, height: 1000 });
      await checkFocusLayout(nojs, width, false);
    }
    // A pointer left resting on the stack stream pauses it, which is by design.
    await nojs.mouse.move(0, 0);
    await checkStillPage(nojs, true);
    await nojs.setViewportSize({ width: 320, height: 700 });
    await nojs.goto(base);
    for (const [label, path] of [['AI projects', '/ai/'], ['Projects', '/projects/'], ['Work', '/work/']]) {
      await nojs.locator('.site-nav').getByRole('link', { name: label, exact: true }).click();
      assert.equal(new URL(nojs.url()).pathname, path);
      assert.equal(await nojs.locator('h1').count(), 1);
    }
    item.checks.push('no-JavaScript focus navigation and readable entries at every width');
    await plain.close();
    item.checks.push(await checkHero(browser,name,base,trackCspViolations));
    item.checks.push(await checkFocus(browser,name,base,trackCspViolations));
    item.checks.push(await checkHeaders(browser,base,trackCspViolations));
    item.checks.push(await checkLook(browser,base,trackCspViolations));
    item.checks.push(await checkReview(browser,base,trackCspViolations));
    const playable=await checkPlayables(browser,base,routes,{cspViolations:true});assert.equal(playable.length,7);
    item.checks.push('playable figures on all seven stories under production CSP');
    assert.equal(item.violations.filter(v=>['critical','serious'].includes(v.impact)).length,0,JSON.stringify(item.violations));
  }catch(error){item.status='failed';item.error=error.stack;}
  finally{await browser.close();result.browsers.push(item);}
}
await writeFile('design-package/evidence/production-browser.json',JSON.stringify(result,null,2)+'\n');
for(const item of result.browsers)console.log(`${item.name}: ${item.status}; ${item.layouts??0} layouts; ${item.axeScans??0} axe scans${item.error?'\n'+item.error:''}`);
assert.equal(result.browsers.filter(b=>b.status==='failed').length,0);
assert.ok(result.browsers.find(b=>b.name==='chromium'&&b.status==='passed'));
assert.ok(result.browsers.find(b=>b.name==='firefox'&&b.status==='passed'));
