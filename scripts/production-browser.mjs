import { checkHero } from './hero-checks.mjs';
import { checkClosing } from './closing-checks.mjs';
import { checkFocus } from './focus-checks.mjs';
import { checkHeaders } from './header-checks.mjs';
import { checkLook } from './look-checks.mjs';
import { checkReview } from './review-checks.mjs';
import { checkMenu } from './menu-checks.mjs';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { chromium, firefox, webkit, expect } from '../design-package/node_modules/@playwright/test/index.mjs';
import AxeBuilder from '../design-package/node_modules/@axe-core/playwright/dist/index.mjs';
import { checkPlayables } from '../design-package/scripts/playable-checks.mjs';

const base=process.env.PRODUCTION_TEST_URL ?? 'http://127.0.0.1:4322';
const routes=['/','/work/ai-chat/','/work/data-platform/','/work/argus/','/work/freshprobe/','/work/gtm-agents/','/work/customer-identity/','/work/affiliate-pipeline/','/work/','/ai/','/projects/'];
const result={timestamp:new Date().toISOString(),base,browsers:[]};
// Arguments are engine names and part names, separated by spaces or commas, as in
// `firefox pages,headers`. What is not named runs in full. A named run writes its
// own evidence file per engine, so that several can run at once.
const engines={chromium,firefox,webkit};
const partNames=['pages','hero','closing','focus','headers','look','review','menu','playables'];
const args=process.argv.slice(2).flatMap(arg=>arg.split(',')).filter(Boolean);
for(const arg of args) assert.ok(Object.hasOwn(engines,arg)||partNames.includes(arg),`unknown argument ${arg}; engines are ${Object.keys(engines).join(', ')} and parts are ${partNames.join(', ')}`);
const named=args.filter(arg=>Object.hasOwn(engines,arg));
const parts=partNames.filter(part=>args.includes(part));
// The headless shell draws WebGL with SwiftShader; the full Chromium, asked for
// like this, draws with llvmpipe, which is about twice as fast.
const launch={chromium:process.env.FULL_CHROMIUM==='1'?{channel:'chromium',args:['--ignore-gpu-blocklist','--enable-gpu','--use-gl=angle','--use-angle=gl-egl']}:{}};
const since=(begin)=>`${((Date.now()-begin)/1000).toFixed(0)} s`;

// Which navigation entry each route marks, and how.
const lists = { '/work/': ['/work/gtm-agents/', '/work/customer-identity/', '/work/affiliate-pipeline/'],
  '/ai/': ['/work/gtm-agents/', 'healthforce', 'hearth', 'recall-storm', 'https://babblescribe.com/'],
  '/projects/': ['https://babblescribe.com/', '/work/argus/', '/work/data-platform/'] };
const current = { '/work/': ['Work', 'page'], '/ai/': ['AI projects', 'page'], '/projects/': ['Projects', 'page'],
  '/work/gtm-agents/': ['Work', 'true'], '/work/customer-identity/': ['Work', 'true'], '/work/affiliate-pipeline/': ['Work', 'true'],
  '/work/argus/': ['Projects', 'true'], '/work/data-platform/': ['Projects', 'true'] };

async function checkNavigation(page, route, width) {
  // Up to 960 the five links are a menu; from 961 they are a row and there is no button.
  const phone = width <= 960;
  if (phone) {
    await expect(page.locator('.site-nav')).toBeHidden();
    await page.locator('.menu-button').click();
  } else await expect(page.locator('.menu-button')).toBeHidden();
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
    if (!phone) {
      assert.ok(Math.abs(link.top - nav[0].top) < 1, `${width}: one row`);
      if (i) assert.ok(link.left >= nav[i - 1].right, `${width}: no overlap`);
    } else {
      if (i) assert.ok(link.top >= nav[i - 1].top + nav[i - 1].height - 0.5, `${width}: five rows`);
      assert.ok(link.width >= 44 && link.height >= 44 && link.size >= 14, `${width} ${link.text}: ${link.width} by ${link.height}`);
    }
  });
  if (phone) {
    await page.keyboard.press('Escape');
    await expect(page.locator('.site-nav')).toBeHidden();
  }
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

// Six rooms in two floors: two columns from 961 and one below. Every room keeps
// its words and a picture at full opacity, with or without scripting.
async function checkRooms(page, width) {
  const problems = await page.locator('#focus').evaluate((section, width) => {
    const problems = [];
    const rooms = [...section.querySelectorAll('.room')];
    if (rooms.map((room) => room.dataset.room).join() !== 'answer,phone,stream,signals,records,path') problems.push('wrong rooms or order');
    const columns = new Set(rooms.map((room) => Math.round(room.getBoundingClientRect().left))).size;
    if (columns !== (width >= 961 ? 2 : 1)) problems.push(`${columns} columns`);
    for (const room of rooms) {
      const name = room.dataset.room;
      const box = room.getBoundingClientRect();
      if (room.querySelectorAll('h4').length !== 1 || room.querySelectorAll('p:not([data-stage] p, .room-stage p)').length !== 2) problems.push(`${name}: missing text`);
      for (const part of room.querySelectorAll('h3, h4, p:not(.room-stage p)')) {
        const rect = part.getBoundingClientRect();
        if (!rect.height || rect.left < box.left - 1 || rect.right > box.right + 1) problems.push(`${name}: hidden or clipped ${part.tagName}`);
      }
      const picture = [...room.querySelectorAll('img')].find((img) => {
        let opacity = 1;
        for (let node = img; node && node !== document.body; node = node.parentElement) opacity *= Number(getComputedStyle(node).opacity);
        return opacity === 1 && img.getBoundingClientRect().height > 0;
      });
      // A live stage hides its still under the canvas.
      if (!picture && !room.querySelector('canvas')) problems.push(`${name}: no picture`);
    }
    return problems;
  }, width);
  assert.deepEqual(problems, [], `${width}px rooms`);
}

// The grid: where text may start.
const columns = { 1440: [72, 512, 732, 952], 1024: [51, 366, 524, 682], 390: [16] };
async function checkEdges(page, width) {
  await page.evaluate(() => document.fonts.ready);
  // Logo lists indent their text, and on a phone a case's meta follows its title.
  const stray = await page.evaluate(({ allowed, width }) => [...document.querySelectorAll('main :is(h1, h2, h3, h4, p)')]
    .filter((el) => !el.closest('.careers, .credentials, [data-stage], .room-stage') && !el.matches('.hero-caption'))
    // Text for screen readers only has no place on the grid.
    .filter((el) => el.getClientRects().length && el.getBoundingClientRect().width > 1 && getComputedStyle(el).clipPath === 'none')
    .filter((el) => !(width <= 740 && el.matches('.cases .meta')))
    .map((el) => ({ left: el.getBoundingClientRect().left, text: el.textContent.trim().slice(0, 30) }))
    .filter(({ left }) => !allowed.some((x) => Math.abs(left - x) <= 1.5)), { allowed: columns[width], width });
  assert.deepEqual(stray, [], `${width}px left edges`);
}

// On load only the header and the hero show, and on a wide window all of the
// hero's words and its button do.
async function checkFirstScreen(page) {
  for (const [width, height] of [[1728, 873], [1440, 900], [1440, 789], [1366, 641], [1280, 593], [1180, 740], [1024, 768], [820, 1106], [768, 954], [430, 800], [390, 844], [360, 640]]) {
    const size = `${width}x${height}`;
    await page.setViewportSize({ width, height });
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    const screen = await page.evaluate(() => {
      const box = (selector) => document.querySelector(selector).getBoundingClientRect();
      return {
        hero: box('#person').bottom,
        header: box('.site-header').height,
        token: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-height')),
        words: ['.role', '.hero-links .button', '.hero-caption'].map((part) => [part, box(`#person ${part}`).top, box(`#person ${part}`).bottom]),
      };
    });
    assert.ok(screen.hero >= height - 0.5, `${size}: the next section shows, the hero ends at ${screen.hero}`);
    assert.equal(screen.header, screen.token, `${size}: the header is the height the hero leaves for it`);
    if (width > 960) for (const [part, top, bottom] of screen.words) assert.ok(top >= 0 && bottom <= height, `${size}: ${part} from ${top} to ${bottom}`);
  }
}

// The profile links stay in the header at every width, as marks up to 960.
async function checkProfiles(page, width) {
  for (const name of ['LinkedIn', 'GitHub', 'Reddit']) {
    const link = page.locator('.site-header').getByRole('link', { name, exact: true });
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    assert.ok(await link.evaluate((el) => {
      const box = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
    }), `${name} must be visible and clickable at ${width}px`);
    if (width <= 960) {
      // Narrower than 44 below 384, where the name needs the room.
      const box = await link.boundingBox();
      assert.ok(box.width >= Math.min(44, Math.max(28, (width - 252) / 3)) - 0.5 && box.height >= 44, `${width} ${name}: ${box.width} by ${box.height}`);
      assert.ok(await link.locator('svg').isVisible(), `${name}: mark`);
    }
  }
  if (width <= 960) {
    assert.equal(Math.round((await page.locator('.site-header').boundingBox()).height), 56, `${width}: header height`);
  }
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
    // A live stage, and the closing band's, hides its still under the canvas.
    const faded = [...document.querySelectorAll('body, body *')]
      .filter((el) => !el.matches('#stack .toggle input, [data-crew] [data-stage] *, [data-room] [data-stage] *, [data-crew] [data-play], [data-room] [data-play], [data-closing-crew].is-live img') && Number(getComputedStyle(el).opacity) < 1)
      .map((el) => `${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''}`);
    const moving = document.getAnimations()
      // The stages move by their own rules.
      .filter((animation) => animation.playState === 'running' && !animation.effect.target.closest('[data-crew], [data-room] .room-stage'))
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

for(const [name,engine] of Object.entries(engines).filter(([name])=>!named.length||named.includes(name))) {
  let browser;try{browser=await engine.launch(launch[name]);}catch(error){result.browsers.push({name,status:'unavailable',reason:error.message.slice(0,1200)});continue;}
  const item={name,status:'passed',layouts:0,axeScans:0,violations:[],externalRequests:[],pageErrors:[],checks:[]};
  try{
    const pages=async(begin)=>{
    const context=await browser.newContext({reducedMotion:'reduce'});const page=await context.newPage();
    await page.addInitScript(trackCspViolations);
    page.on('pageerror',error=>item.pageErrors.push(error.message));
    page.on('request',req=>{if(!req.url().startsWith(base))item.externalRequests.push(req.url());});
    const internal=new Set();
    for(const width of [320,390,768,960,961,1024,1100,1440]){
      await page.setViewportSize({width,height:1000});
      for(const route of [960,961,1024,1100].includes(width) ? ['/'] : routes){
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
          await checkRooms(page, width);
          await checkProfiles(page, width);
          assert.equal(await page.locator('header').getByRole('link', { name: 'Reddit' }).getAttribute('href'), 'https://www.reddit.com/user/sudhan03/');
          assert.deepEqual(await page.locator('main > *').evaluateAll(list => list.map(el => el.id || el.className).filter(name => name && name !== 'has-js')),
            ['person', 'work', 'focus', 'wrap block pair', 'stack', 'writing', 'wrap block pair', 'connect']);
          assert.equal(await page.locator('h1').innerText(), 'I build data platforms and the AI systems that run on top of them.');
          assert.doesNotMatch(await page.locator('#person').innerText(), /Walmart/i);
          assert.match(await page.locator('.hero-intro p').innerText(), /distributed data systems and applied AI/);
          assert.deepEqual(await page.locator('#work a').evaluateAll(links => links.map(a => a.getAttribute('href'))),
            ['/work/gtm-agents/', 'https://blog.sudharsana.dev/post/healthforce-snowflake-anthropic-hackathon',
             'https://blog.sudharsana.dev/post/hearth-housing-navigator-hackathon', 'https://babblescribe.com/', '/work/', '/ai/', '/projects/']);
          assert.equal(await page.locator('#person [data-crew]').count(), 1);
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
            const tops = await page.evaluate(() => ['.role', 'h1', '.hero-stage', '.hero-caption', '.hero-links', '.hero-intro']
              .map((selector) => document.querySelector(`#person ${selector}`).getBoundingClientRect().top));
            assert.deepEqual(tops, [...tops].sort((a, b) => a - b), 'phone order of the hero');
            await page.setViewportSize({ width: 390, height: 664 });
            const action = page.getByRole('link', { name: 'Explore my work' });
            assert.equal(await action.getAttribute('href'), '#work');
            const link = await action.boundingBox();
            assert.ok(link && link.y >= 0 && link.y + link.height <= 664, 'Work link visible on first phone screen');
            await page.setViewportSize({ width: 390, height: 1000 });
          }
          const employers = page.locator('#background .employer-logo');
          await expect(employers).toHaveCount(4);
          await employers.last().scrollIntoViewIfNeeded();
          await expect.poll(() => employers.evaluateAll(images =>
            images.every(img => img.complete && img.naturalWidth === 108 && img.alt === '' && img.getBoundingClientRect().width === 40)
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
        if(item.layouts%10===0) console.log(`${name} pages: ${item.layouts} layouts, ${since(begin)}`);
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
    // Left at the corner, the pointer rests on the stack as it passes and pauses it.
    await p.mouse.move(-1, -1);
    await p.evaluate(() => document.fonts.ready);
    await checkStillPage(p, true);
    for (const width of [1440, 1024, 390]) {
      await p.setViewportSize({ width, height: 1000 });
      await checkEdges(p, width);
    }
    await checkFirstScreen(p);
    for (const width of [375, 360]) {
      await p.setViewportSize({ width, height: 664 });
      const [button, link] = await p.locator('.hero-links a').evaluateAll((links) => links.map((a) => {
        const box = a.getBoundingClientRect();
        return { right: box.right, left: box.left, middle: box.top + box.height / 2 };
      }));
      assert.ok(Math.abs(button.middle - link.middle) < 2 && link.left >= button.right, `${width}: hero button and link on one line`);
    }
    await p.setViewportSize({ width: 1440, height: 1000 });
    item.checks.push('text edges, the first screen and the narrow hero links');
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
    assert.equal(await nojs.locator('.room:visible').count(), 6);
    assert.equal(await nojs.locator('[data-crew] img').first().isVisible(), true);
    for (const width of [320, 390, 768, 960, 961, 1100, 1440]) {
      await nojs.setViewportSize({ width, height: 1000 });
      await checkRooms(nojs, width);
    }
    // A pointer left resting on the stack stream pauses it, which is by design.
    await nojs.mouse.move(0, 0);
    await checkStillPage(nojs, true);
    await nojs.setViewportSize({ width: 320, height: 700 });
    // Chromium without page scripts never finds a link "stable" if it is pressed while the menu slides in.
    await nojs.emulateMedia({ reducedMotion: 'reduce' });
    await nojs.goto(base);
    for (const [label, path] of [['AI projects', '/ai/'], ['Projects', '/projects/'], ['Work', '/work/']]) {
      await nojs.getByRole('button', { name: 'Menu', exact: true }).click();
      await nojs.locator('.site-nav').getByRole('link', { name: label, exact: true }).click();
      assert.equal(new URL(nojs.url()).pathname, path);
      assert.equal(await nojs.locator('h1').count(), 1);
    }
    item.checks.push('no-JavaScript navigation, pictures and readable rooms at every width');
    await plain.close();
    assert.equal(item.violations.filter(v=>['critical','serious'].includes(v.impact)).length,0,JSON.stringify(item.violations));
    };
    const run={
      pages,
      hero:()=>checkHero(browser,name,base,trackCspViolations),
      closing:()=>checkClosing(browser,name,base,trackCspViolations),
      focus:()=>checkFocus(browser,name,base,trackCspViolations),
      headers:()=>checkHeaders(browser,base,trackCspViolations),
      look:()=>checkLook(browser,base,trackCspViolations),
      review:()=>checkReview(browser,base,trackCspViolations),
      menu:()=>checkMenu(browser,base,trackCspViolations),
      playables:async()=>{
        const playable=await checkPlayables(browser,base,routes,{cspViolations:true});assert.equal(playable.length,7);
        return 'playable figures on all seven stories under production CSP';
      },
    };
    // Each part says at once how it went, so that a run cut off shows how far it got.
    for(const part of parts.length?parts:partNames){
      const begin=Date.now();
      try{const said=await run[part](begin);if(said)item.checks.push(said);}
      catch(error){console.log(`${name} ${part}: FAILED after ${since(begin)}`);throw error;}
      console.log(`${name} ${part}: passed in ${since(begin)}`);
    }
  }catch(error){item.status='failed';item.error=error.stack;}
  finally{await browser.close();result.browsers.push(item);}
}
for(const [file,browsers] of args.length ? result.browsers.map(item=>[`production-browser-${[item.name,...parts].join('-')}.json`,[item]]) : [['production-browser.json',result.browsers]])
  await writeFile(`design-package/evidence/${file}`,JSON.stringify({...result,browsers},null,2)+'\n');
for(const item of result.browsers)console.log(`${item.name}: ${item.status}; ${item.layouts??0} layouts; ${item.axeScans??0} axe scans${item.error?'\n'+item.error:''}`);
assert.equal(result.browsers.filter(b=>b.status==='failed').length,0);
// Chromium and Firefox must pass; a named engine must pass too, WebKit included.
for(const name of named.length ? named : ['chromium','firefox']) assert.ok(result.browsers.find(b=>b.name===name&&b.status==='passed'),`${name} did not pass`);
