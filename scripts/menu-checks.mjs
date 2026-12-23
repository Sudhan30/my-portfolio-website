import assert from 'node:assert/strict';
import { expect } from '../design-package/node_modules/@playwright/test/index.mjs';
import AxeBuilder from '../design-package/node_modules/@axe-core/playwright/dist/index.mjs';

const labels = ['Work', 'AI projects', 'Projects', 'Writing', 'About'];

// Where the name, the marks and the menu button stand in the one row.
const measure = (page) => page.evaluate(() => {
  const box = (el) => el.getBoundingClientRect().toJSON();
  const name = document.createRange();
  name.selectNodeContents(document.querySelector('.site-header .wordmark span'));
  const targets = [...document.querySelectorAll('.site-social a, .menu-button')];
  const wrap = document.querySelector('.site-header');
  return {
    header: box(wrap).height,
    margin: box(wrap).right - parseFloat(getComputedStyle(wrap).paddingRight),
    name: box(name).right,
    icons: targets.map((target) => box(target.querySelector('svg'))),
    targets: targets.map(box),
    pressable: targets.map((target) => {
      const { x, y, width, height } = target.getBoundingClientRect();
      return target.contains(document.elementFromPoint(x + width / 2, y + height / 2));
    }),
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  };
});

async function checkRow(page, width) {
  const row = await measure(page);
  assert.equal(Math.round(row.header), 56, `${width}: header height`);
  assert.deepEqual(row.pressable, [true, true, true, true], `${width}: marks and button can be pressed`);
  // 44 wide from 384 on; narrower below, so that the name keeps its size.
  const wide = Math.min(44, Math.max(28, (width - 252) / 3));
  row.targets.forEach((target, i) => {
    assert.ok(Math.abs(target.width - wide) < 0.5 && target.height >= 44, `${width} target ${i}: ${target.width} by ${target.height}`);
    if (i) assert.ok(target.left >= row.targets[i - 1].right - 0.1, `${width}: targets overlap`);
  });
  for (const icon of row.icons.slice(0, 3)) assert.equal(icon.width, 20, `${width}: mark size`);
  assert.equal(row.icons[3].width, 20, `${width}: menu icon width`);
  assert.ok(Math.abs(row.icons[3].right - row.margin) < 0.5, `${width}: the menu icon stands on the margin`);
  const gap = row.icons[0].left - row.name;
  assert.ok(gap >= (width >= 360 ? 16 : 12), `${width}: ${gap} px between the name and the first mark`);
}

// The menu up to 960: opens, closes and leads where the row used to.
export async function checkMenu(browser, base, trackCspViolations) {
  const context = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 390, height: 700 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(trackCspViolations);
  const menu = page.locator('.site-nav');
  const button = page.getByRole('button', { name: 'Menu', exact: true });
  const links = menu.getByRole('link');

  for (const width of [320, 360, 384, 390, 768, 960]) {
    await page.setViewportSize({ width, height: 700 });
    await page.goto(base);
    await page.evaluate(() => document.fonts.ready);
    await checkRow(page, width);
    await expect(menu).toBeHidden();

    await button.click();
    await expect(menu).toBeVisible();
    assert.deepEqual(await links.allTextContents(), labels);
    const panel = await menu.boundingBox();
    assert.equal(Math.round(panel.y), 56, `${width}: the menu hangs under the header`);
    assert.equal(panel.width, width <= 740 ? width : 480, `${width}: menu width`);
    assert.equal(Math.round(panel.x + panel.width), width, `${width}: menu at the right`);
    let above = panel.y;
    for (const link of await links.all()) {
      const row = await link.boundingBox();
      assert.ok(row.height >= 44 && row.width === panel.width && row.y >= above - 0.5 && row.y + row.height <= 700, `${width}: row ${row.width} by ${row.height}`);
      above = row.y + row.height;
      await expect(link.locator('svg')).toBeVisible();
    }
    assert.equal((await measure(page)).overflow, 0, `${width}: sideways scroll with the menu open`);
    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    assert.deepEqual(axe.violations.map((violation) => violation.id), [], `${width}: axe with the menu open`);

    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(button).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(menu).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(links.first()).toBeFocused();
    // A press outside, on the page's margin below the menu.
    await page.mouse.click(4, 690);
    await expect(menu).toBeHidden();

    // About is on the same page: the menu gets out of the way.
    await button.click();
    await menu.getByRole('link', { name: 'About', exact: true }).click();
    await expect(menu).toBeHidden();
    const { hash } = new URL(page.url());
    assert.ok(hash, `${width}: About leads to a section`);
    await expect(page.locator(hash)).toBeInViewport();
  }

  // A press outside closes the menu and does nothing else; the header's own
  // links and button need one press as before. By mouse and by finger.
  for (const finger of [false, true]) {
    const touch = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 384, height: 690 }, hasTouch: finger });
    const phone = await touch.newPage();
    await phone.goto(base);
    await phone.evaluate(() => document.fonts.ready);
    await phone.evaluate(() => {
      window.__pressed = [];
      window.__reached = 0;
      // What the page itself is told about a press: the agents' story starts from it.
      for (const type of ['pointerdown', 'pointerup', 'click']) {
        document.querySelector('main').addEventListener(type, () => { window.__reached += 1; });
      }
      // Record what a press would follow, and stay on the page.
      document.addEventListener('click', (event) => {
        const link = event.target.closest('a');
        // A press the page has already dropped does not follow the link.
        if (link && !event.defaultPrevented) { window.__pressed.push(link.textContent.trim()); event.preventDefault(); }
      }, true);
    });
    const press = async (locator) => {
      const box = await locator.boundingBox();
      const point = [box.x + box.width / 2, box.y + box.height / 2];
      await (finger ? phone.touchscreen.tap(...point) : phone.mouse.click(...point));
      // A tap's click follows the lift of the finger.
      await phone.waitForTimeout(400);
    };
    const open = phone.locator('.site-nav');
    const opener = phone.locator('.menu-button');
    const under = phone.locator('#person').getByRole('link', { name: /Connect on LinkedIn/ });
    const by = finger ? 'finger' : 'mouse';
    await press(opener);
    await press(under);
    await expect(open).toBeHidden();
    assert.deepEqual(await phone.evaluate(() => window.__pressed), [], `${by}: a press outside does nothing else`);
    assert.equal(new URL(phone.url()).pathname, '/', `${by}: the page stays`);
    await press(opener);
    await press(phone.locator('#person [data-crew]'));
    await expect(open).toBeHidden();
    assert.equal(await phone.evaluate(() => window.__reached), 0, `${by}: nothing under the menu hears of the press`);
    await press(under);
    assert.equal((await phone.evaluate(() => window.__pressed.splice(0))).length, 1, `${by}: the link works once the menu is closed`);
    await press(opener);
    await press(opener);
    await expect(open).toBeHidden();
    for (const link of [phone.locator('.site-header .wordmark'), phone.locator('.site-social a').first()]) {
      await press(opener);
      await expect(open).toBeVisible();
      await press(link);
      assert.equal((await phone.evaluate(() => window.__pressed.splice(0))).length, 1, `${by}: the header works with one press`);
      await expect(open).toBeHidden();
    }
    await touch.close();
  }

  // A window that grows past 960 closes the menu and gets the row back.
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto(base);
  await button.click();
  await page.setViewportSize({ width: 961, height: 700 });
  await expect.poll(() => menu.evaluate((el) => el.matches(':popover-open'))).toBe(false);
  await expect(button).toBeHidden();
  await expect(menu).toBeVisible();
  await page.setViewportSize({ width: 390, height: 700 });
  await expect(menu).toBeHidden();

  // It appears in 200 ms, and without motion for those who asked for less.
  const animation = () => menu.evaluate((el) => `${getComputedStyle(el).animationName} ${getComputedStyle(el).animationDuration}`);
  await button.click();
  assert.equal(await animation(), 'none 0s');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  assert.equal(await animation(), 'menu-in 0.2s');

  assert.deepEqual(await page.evaluate(() => window.__cspViolations), []);
  assert.deepEqual(errors, []);
  await context.close();
  return 'phone menu: one row of 56, opens, closes and leads at every width up to 960';
}
