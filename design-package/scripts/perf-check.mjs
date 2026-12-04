// Mobile performance budget for the home page. Playwright only, no extra dependency.
//
// Run from the repo root against a served build:
//   SITE_ROOT=build DESIGN_PORT=4373 node design-package/scripts/serve.mjs &
//   node design-package/scripts/perf-check.mjs --url http://127.0.0.1:4373
// The URL also comes from PERF_URL, then PRODUCTION_TEST_URL, then http://127.0.0.1:4322.
//
// Profile: Chromium, 390x844, CPU 4x slowdown, Slow 4G (562.5 ms RTT, 1.47 Mbps down,
// 0.7 Mbps up) through CDP, cold cache, three runs. Reports the median of transfer bytes,
// request count, LCP and CLS. Fails when median transfer exceeds 700 KB, median LCP
// exceeds 2500 ms or median CLS exceeds 0.1 (then prints the largest shift sources). Note: CLS and LCP are read from PerformanceObserver buffered entries.
import { chromium } from '../node_modules/@playwright/test/index.mjs';

const args = process.argv.slice(2);
const flag = args.indexOf('--url');
const base = (flag >= 0 ? args[flag + 1] : process.env.PERF_URL ?? process.env.PRODUCTION_TEST_URL ?? 'http://127.0.0.1:4322').replace(/\/$/, '');
const budget = { transferBytes: 700_000, lcpMs: 2500, cls: 0.1 };
const runs = 3;
const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

const browser = await chromium.launch();
const samples = [];
try {
  for (let run = 0; run < runs; run++) {
    // A new context per run is a cold cache.
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 562.5, downloadThroughput: (1.47 * 1024 * 1024) / 8, uploadThroughput: (0.7 * 1024 * 1024) / 8 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

    let bytes = 0;
    let requests = 0;
    cdp.on('Network.requestWillBeSent', () => { requests++; });
    cdp.on('Network.loadingFinished', (event) => { bytes += event.encodedDataLength; });

    await page.addInitScript(() => {
      window.__perf = { lcp: 0, cls: 0, shifts: [] };
      new PerformanceObserver((list) => { for (const entry of list.getEntries()) window.__perf.lcp = entry.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((list) => { for (const entry of list.getEntries()) { if (entry.hadRecentInput) continue; window.__perf.cls += entry.value; const sel = (n) => { if (!n) return '?'; let out = n.tagName.toLowerCase(); if (n.id) out += '#' + n.id; if (typeof n.className === 'string' && n.className.trim()) out += '.' + n.className.trim().split(/\s+/).join('.'); return out; }; for (const src of entry.sources ?? []) window.__perf.shifts.push({ value: entry.value, at: Math.round(entry.startTime), node: sel(src.node), parent: sel(src.node?.parentElement), from: src.previousRect.toJSON(), to: src.currentRect.toJSON() }); } }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto(base + '/', { waitUntil: 'load', timeout: 60_000 });
    await page.evaluate(() => document.fonts.ready);
    // Let late paints and shifts land before reading; input would finalise LCP, so wait instead.
    await page.waitForTimeout(1500);
    const { lcp, cls, shifts } = await page.evaluate(() => window.__perf);
    samples.push({ bytes, requests, lcp: Math.round(lcp), cls: Number(cls.toFixed(4)), shifts });
    await context.close();
  }
} finally { await browser.close(); }

const summary = {
  url: base + '/',
  runs: samples.map(({ shifts, ...rest }) => rest),
  median: { transferBytes: median(samples.map((s) => s.bytes)), requests: median(samples.map((s) => s.requests)), lcpMs: median(samples.map((s) => s.lcp)), cls: median(samples.map((s) => s.cls)) },
  budget,
};
console.log(JSON.stringify(summary, null, 2));
const failures = [];
if (summary.median.transferBytes > budget.transferBytes) failures.push(`transfer ${summary.median.transferBytes} B exceeds ${budget.transferBytes} B`);
if (summary.median.lcpMs > budget.lcpMs) failures.push(`LCP ${summary.median.lcpMs} ms exceeds ${budget.lcpMs} ms`);
if (summary.median.cls > budget.cls) {
  failures.push(`CLS ${summary.median.cls} exceeds ${budget.cls}`);
  const worst = samples[0].shifts.sort((a, b) => b.value - a.value).slice(0, 8);
  console.error('Largest layout shift sources (run 1):\n' + worst.map((w) => `  ${w.value.toFixed(4)} at ${w.at} ms: ${w.node} in ${w.parent} y ${Math.round(w.from.y)} to ${Math.round(w.to.y)}, h ${Math.round(w.from.height)} to ${Math.round(w.to.height)}`).join('\n'));
}
if (failures.length) { console.error('PERF FAIL: ' + failures.join('; ')); process.exit(1); }
console.log('PERF OK');
