// Whether this device can draw at all, asked without keeping a WebGL context and
// before any 3D code is downloaded.
let answer: boolean | undefined;

export function capable(): boolean {
  const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  if (saving) return false;
  if (answer === undefined) {
    const gl = document.createElement('canvas').getContext('webgl2');
    answer = !!gl;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return answer;
}

/** Run once the page has loaded and `element` is about to come on screen. */
export function whenNear(element: Element, run: () => void) {
  const load = () => {
    const near = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      near.disconnect();
      run();
    }, { rootMargin: '200px' });
    near.observe(element);
  };
  if (document.readyState === 'complete') load();
  else window.addEventListener('load', load, { once: true });
}
