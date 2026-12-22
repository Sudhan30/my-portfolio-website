// Follows the reader down the list of topics: the one crossing a line in the
// middle of the free part of the screen becomes current. Scrolling stays native.

/** How long a topic has to stay on the line before it counts. */
const SETTLE = 150;

export function follow(view: HTMLElement, entries: HTMLElement[], reach: (index: number) => void) {
  const narrow = matchMedia('(max-width: 799px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const on = new Set<number>();
  let watch: IntersectionObserver | null = null;
  let candidate = -1, settling = 0, held = 0, locked = false, target = 0;

  const sticky = () => getComputedStyle(view).position === 'sticky';
  // Beside the stage the line is the middle of the screen; below it, the middle
  // of what the stage leaves free.
  const line = () => Math.round((innerHeight + (narrow.matches && sticky() ? view.offsetHeight : 0)) / 2);

  function consider() {
    const index = Math.min(...on);
    if (locked || !on.size || index === candidate) return;
    candidate = index;
    clearTimeout(settling);
    settling = window.setTimeout(() => reach(index), SETTLE);
  }

  function observe() {
    watch?.disconnect();
    on.clear();
    if (!sticky()) return;
    const at = line();
    watch = new IntersectionObserver((changes) => {
      for (const change of changes) {
        const index = entries.indexOf(change.target as HTMLElement);
        if (change.isIntersecting) on.add(index);
        else on.delete(index);
      }
      consider();
    }, { rootMargin: `${-at}px 0px ${at + 1 - innerHeight}px 0px` });
    entries.forEach((entry) => watch!.observe(entry));
  }

  // If the page came to rest somewhere else, the reader moved it: follow again.
  const release = () => {
    locked = false;
    if (Math.abs(scrollY - target) > 8) consider();
  };
  const later = () => { clearTimeout(held); held = window.setTimeout(release, 160); };
  window.addEventListener('scroll', () => { if (locked) later(); }, { passive: true });
  // The reader taking over ends the hold at once.
  for (const type of ['wheel', 'touchstart'] as const) {
    window.addEventListener(type, () => { if (locked) { locked = false; consider(); } }, { passive: true });
  }
  window.addEventListener('resize', observe, { passive: true });
  observe();

  return {
    /** Bring a chosen topic to the line without stopping at those on the way. */
    bring(index: number) {
      clearTimeout(settling);
      if (!sticky()) { view.scrollIntoView({ block: 'nearest', behavior: reduced ? 'instant' : 'smooth' }); return; }
      locked = true;
      candidate = index;
      later();
      const box = entries[index]!.getBoundingClientRect();
      const by = box.top + box.height / 2 - line();
      target = Math.max(0, Math.min(document.documentElement.scrollHeight - innerHeight, scrollY + by));
      scrollBy({ top: by, behavior: reduced ? 'instant' : 'smooth' });
    },
    /** Without a sticky stage there is nothing to follow. */
    following: sticky,
  };
}
