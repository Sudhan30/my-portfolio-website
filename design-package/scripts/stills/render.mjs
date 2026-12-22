// Renders the list page pictures and the share image from the paper scenes.
// Run with `npm run stills`, or name some: `npm run stills -- voice social`.
import { writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../..', import.meta.url));
const rows = ['sales', 'identity', 'attribution', 'patient', 'housing', 'schedule', 'voice', 'signals', 'backup'];
const wanted = process.argv.slice(2).length ? process.argv.slice(2) : [...rows, 'social'];

const server = await createServer({ configFile: false, root, logLevel: 'warn', server: { host: '127.0.0.1', port: 0 } });
await server.listen();
const base = `${server.resolvedUrls.local[0]}scripts/stills/`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const tools = await browser.newPage();

/** One scene as a transparent PNG, twice the size given. */
async function shoot(name, width, height) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${base}index.html?name=${name}`);
  try { await page.waitForSelector('body[data-ready]', { state: 'attached', timeout: 60000 }); }
  catch (error) { throw new Error(`${name}: ${errors.join('; ') || error.message}`); }
  const png = await page.screenshot({ omitBackground: true });
  await page.close();
  return png;
}

const webp = async (png) => Buffer.from(await tools.evaluate(async (source) => {
  const image = new Image();
  image.src = source;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext('2d').drawImage(image, 0, 0);
  return canvas.toDataURL('image/webp', 0.86).split(',')[1];
}, `data:image/png;base64,${png.toString('base64')}`), 'base64');

try {
  await mkdir(`${root}/src/assets/list`, { recursive: true });
  for (const name of wanted.filter((name) => name !== 'social')) {
    const bytes = await webp(await shoot(name, 480, 320));
    await writeFile(`${root}/src/assets/list/${name}.webp`, bytes);
    console.log(`${name}: ${(bytes.length / 1024).toFixed(1)} KB`);
  }
  if (wanted.includes('social')) {
    const stills = {};
    for (const state of ['records', 'matched', 'answer']) stills[state] = (await shoot(`hero-${state}`, 360, 330)).toString('base64');
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    await page.goto(`${base}social.html`);
    for (const [state, data] of Object.entries(stills)) {
      await page.locator(`img[data-state=${state}]`).evaluate((image, source) => { image.src = source; return image.decode(); }, `data:image/png;base64,${data}`);
    }
    await page.evaluate(() => document.fonts.ready);
    const png = await page.screenshot();
    // Two names: the versioned one that pages point at, and the old one for links already shared.
    for (const name of ['social-cards.png', 'social.png']) await writeFile(`${root}/public/${name}`, png);
    console.log(`social: ${(png.length / 1024).toFixed(1)} KB`);
  }
} finally {
  await browser.close();
  await server.close();
}
