// Renders the start and the finish of each room's object from the live code.
// Run with `node scripts/stills/rooms.mjs`, or name some: `... rooms.mjs answer`.
import { writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../..', import.meta.url));
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ['answer', 'stream', 'signals', 'records', 'path', 'phone'];

const server = await createServer({ configFile: false, root, logLevel: 'warn', server: { host: '127.0.0.1', port: 0 } });
await server.listen();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const tools = await browser.newPage();

async function shoot(id, at) {
  const page = await browser.newPage({ viewport: { width: 900, height: 340 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${server.resolvedUrls.local[0]}scripts/stills/rooms.html?id=${id}&at=${at}`);
  try { await page.waitForSelector('body[data-ready]', { state: 'attached', timeout: 90000 }); }
  catch (error) { throw new Error(`${id}: ${errors.join('; ') || error.message}`); }
  const png = await page.locator('#host').screenshot({ omitBackground: true });
  await page.close();
  return png;
}

/** The same picture as WebP, and the strongest paint within 12 px of its sides. */
const webp = (png) => tools.evaluate(async (source) => {
  const image = new Image();
  image.src = source;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const draw = canvas.getContext('2d');
  draw.drawImage(image, 0, 0);
  // Two device pixels to each of the page's.
  const edge = Math.max(...[0, image.width - 24].map((x) =>
    draw.getImageData(x, 0, 24, image.height).data.reduce((most, value, i) => (i % 4 === 3 ? Math.max(most, value) : most), 0)));
  // A shadow that reaches the top or the bottom row would be cut there.
  const ends = Math.max(...[0, image.height - 4].map((y) =>
    draw.getImageData(0, y, image.width, 4).data.reduce((most, value, i) => (i % 4 === 3 ? Math.max(most, value) : most), 0)));
  return { ends, data: canvas.toDataURL('image/webp', 0.86).split(',')[1], width: image.width, height: image.height, edge };
}, `data:image/png;base64,${png.toString('base64')}`);

try {
  await mkdir(`${root}/src/assets/focus`, { recursive: true });
  for (const id of ids) {
    for (const at of ['start', 'done']) {
      const { data, width, height, edge, ends } = await webp(await shoot(id, at));
      const bytes = Buffer.from(data, 'base64');
      const name = at === 'done' ? `${id}-done` : id;
      await writeFile(`${root}/src/assets/focus/${name}.webp`, bytes);
      console.log(`${name}: ${width} x ${height}, ${(bytes.length / 1024).toFixed(1)} KB, sides ${edge}, top and bottom ${ends}`);
    }
  }
} finally {
  await browser.close();
  await server.close();
}
