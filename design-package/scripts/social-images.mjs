// Renders the 1200x630 sharing images with Playwright and the local template.
// Run after a case headline or tag changes, then commit the PNGs:
//   node scripts/social-images.mjs
// No network: the template reads the site's own tokens and fonts from disk.
// This script strips all PNG metadata. After every regeneration, embed provenance with the Impeccable CLI:
//   IMP=~/.claude/plugins/cache/impeccable/impeccable/4.3.1/skills/impeccable/scripts/impeccable
//   for f in public/social.png public/social/*.png; do "$IMP" embed-prompt "$f" \
//     --prompt "Origin: rendered by design-package/scripts/social-images.mjs from the site's own fonts, tokens and case headlines; no generated imagery."; done
//   "$IMP" embed-prompt --scan public    # must report 0 missing
import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { chromium } from '@playwright/test';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const template = pathToFileURL(join(here, 'social-template.html')).href;

function frontmatter(text) {
  const block = text.match(/^---\n([\s\S]*?)\n---/)[1];
  const headline = block.match(/^headline:\s*"(.+)"\s*$/m)?.[1];
  const domains = [...(block.match(/^domains:\n((?:\s+- .+\n?)+)/m)?.[1].matchAll(/-\s*"(.+)"/g) ?? [])].map((m) => m[1]);
  return { headline, domains };
}

const cards = [{ out: join(root, 'public/social.png'), kicker: 'sudharsana.dev', headline: 'I build the data foundations AI agents can trust.', tags: ['Customer identity', 'Data platforms', 'Attribution', 'Applied AI'] }];
const dir = join(root, 'src/content/work');
for (const file of (await readdir(dir)).filter((name) => name.endsWith('.md')).sort()) {
  const { headline, domains } = frontmatter(await readFile(join(dir, file), 'utf8'));
  if (!headline) throw new Error(`${file}: no headline`);
  cards.push({ out: join(root, 'public/social', file.replace(/\.md$/, '.png')), kicker: 'sudharsana.dev / Work', headline, tags: domains.slice(0, 4) });
}
await mkdir(join(root, 'public/social'), { recursive: true });

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.route('**/*', (route) => (route.request().url().startsWith('file:') ? route.continue() : route.abort()));
  await page.routeWebSocket(/.*/, (ws) => ws.close());
  for (const card of cards) {
    await page.goto(template);
    await page.evaluate(({ kicker, headline, tags }) => {
      document.getElementById('kicker').textContent = kicker;
      const h = document.getElementById('headline');
      h.textContent = headline;
      h.dataset.long = String(headline.length > 40);
      document.getElementById('tags').replaceChildren(...tags.map((tag) => Object.assign(document.createElement('li'), { textContent: tag })));
    }, card);
    await page.evaluate(() => document.fonts.ready);
    const fit = await page.evaluate(() => ({ body: document.body.scrollHeight, view: innerHeight }));
    if (fit.body > fit.view) throw new Error(`${card.out}: content overflows the card`);
    const png = await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: 1200, height: 630 } });
    await writeFile(card.out, stripMetadata(png));
    console.log(`wrote ${card.out.replace(root + '/', '')}`);
  }
} finally {
  await browser.close();
}

// Keep only the chunks a decoder needs. Drops tEXt, iTXt, zTXt, tIME, eXIf and the like.
function stripMetadata(png) {
  const keep = new Set(['IHDR', 'PLTE', 'tRNS', 'IDAT', 'IEND']);
  const parts = [png.subarray(0, 8)];
  for (let at = 8; at < png.length;) {
    const length = png.readUInt32BE(at);
    const type = png.subarray(at + 4, at + 8).toString('latin1');
    if (keep.has(type)) parts.push(png.subarray(at, at + 12 + length));
    at += 12 + length;
  }
  return Buffer.concat(parts);
}
