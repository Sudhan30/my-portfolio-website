// Renders the pictures of the paper scenes and the hero, and the share image.
// Run with `npm run stills`, or name some: `npm run stills -- voice social`.
import { writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../..', import.meta.url));
const rows = ['sales', 'identity', 'attribution', 'patient', 'housing', 'schedule', 'voice', 'signals', 'backup'];
/** Name, size in CSS pixels, and file. All are drawn at twice the size. */
const pictures = [
  ...rows.map((name) => [name, 480, 320, `list/${name}`]),
  ['lead', 856, 482, 'list/lead'],
  ['crew-wide', 700, 622, 'crew/rest'],
  ['crew-compact', 390, 330, 'crew/rest-compact'],
  ['closing', 480, 360, 'crew/closing'],
];
const wanted = process.argv.slice(2).length ? process.argv.slice(2) : [...pictures.map(([name]) => name), 'social'];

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
  for (const folder of ['list', 'crew']) await mkdir(`${root}/src/assets/${folder}`, { recursive: true });
  for (const [name, width, height, file] of pictures.filter(([name]) => wanted.includes(name))) {
    const bytes = await webp(await shoot(name, width, height));
    await writeFile(`${root}/src/assets/${file}.webp`, bytes);
    console.log(`${name}: ${(bytes.length / 1024).toFixed(1)} KB`);
  }
  if (wanted.includes('social')) {
    const hero = (await shoot('crew-wide', 577, 512)).toString('base64');
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    await page.goto(`${base}social.html`);
    await page.locator('image').evaluate((image, source) => new Promise((done) => { image.addEventListener('load', done); image.setAttribute('href', source); }), `data:image/png;base64,${hero}`);
    await page.evaluate(() => document.fonts.ready);
    const png = await page.screenshot();
    // Previews are stored by address: the new name for the pages, and the old ones for links already shared.
    for (const name of ['social-crew.png', 'social-cards.png', 'social.png']) await writeFile(`${root}/public/${name}`, png);
    console.log(`social: ${(png.length / 1024).toFixed(1)} KB`);
  }
} finally {
  await browser.close();
  await server.close();
}
