/**
 * A screenshot of an element. For each one, WebKit is handed a style element of
 * Playwright's own, which the site's policy refuses and reports. Those reports,
 * of an inline style element and arriving while the picture is taken, are taken
 * off the page's record. Everything reported before or after stays.
 */
export async function screenshot(element) {
  const page = element.page();
  // Reports are queued: the pause lets one that is on its way arrive first.
  await page.evaluate(() => new Promise((resolve) => setTimeout(() => {
    const shot = window.__shot = { from: window.__cspViolations?.length ?? 0, own: 0 };
    shot.listener = (event) => { if (event.violatedDirective === 'style-src-elem' && event.blockedURI === 'inline') shot.own += 1; };
    document.addEventListener('securitypolicyviolation', shot.listener);
    resolve();
  }, 50)));
  const picture = await element.screenshot();
  await page.evaluate(() => new Promise((resolve) => setTimeout(() => {
    const { from, listener } = window.__shot;
    let { own } = window.__shot;
    document.removeEventListener('securitypolicyviolation', listener);
    const record = window.__cspViolations ?? [];
    for (let i = record.length - 1; i >= from && own; i -= 1) {
      if (record[i] === 'style-src-elem') { record.splice(i, 1); own -= 1; }
    }
    resolve();
  }, 50)));
  return picture;
}
