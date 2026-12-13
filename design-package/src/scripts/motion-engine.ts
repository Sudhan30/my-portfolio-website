import { animate, inView, scroll } from 'motion';

const STUDIO_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const WAAPI_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );
}

function initPerspectiveStageUnfold(reduced: boolean): void {
  if (reduced) return;
  if (typeof window === 'undefined' || !window.matchMedia?.('(min-width: 960px)').matches) return;

  const stages = document.querySelectorAll<HTMLElement>('[data-perspective-stage]');
  stages.forEach((stage) => {
    scroll(
      animate(
        stage,
        {
          transform: [
            'perspective(1400px) rotateX(15deg) scale(0.88) translateY(40px)',
            'perspective(1400px) rotateX(0deg) scale(1) translateY(0px)',
          ],
          opacity: [0.65, 1],
        },
        { ease: 'linear' },
      ),
      {
        target: stage,
        offset: ['start 95%', 'start 30%'],
      },
    );
  });
}

function initFocusDeck(): void {
  const deck = document.querySelector<HTMLElement>('[data-focus-deck]');
  if (!deck) return;

  const panels = Array.from(deck.querySelectorAll<HTMLButtonElement>('[data-focus-panel]'));
  if (!panels.length) return;

  const canHover =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(hover: hover)').matches;

  const selectPanel = (nextIdx: number) => {
    const normalized = ((nextIdx % panels.length) + panels.length) % panels.length;
    panels.forEach((panel, idx) => {
      const active = idx === normalized;
      panel.setAttribute('data-active', String(active));
      panel.setAttribute('aria-pressed', String(active));
    });
  };

  panels.forEach((panel, idx) => {
    panel.addEventListener('click', () => {
      selectPanel(idx);
    });

    if (canHover) {
      panel.addEventListener('pointerenter', () => {
        selectPanel(idx);
      });
    }

    panel.addEventListener('keydown', (e) => {
      let next = idx;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (idx + 1) % panels.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp')
        next = (idx - 1 + panels.length) % panels.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = panels.length - 1;
      else return;
      e.preventDefault();
      panels[next].focus();
      selectPanel(next);
    });
  });
}

function initScrollParallax(reduced: boolean): void {
  if (reduced) return;

  const mediaItems = document.querySelectorAll<HTMLElement>('.parallax-media');
  mediaItems.forEach((container) => {
    const inner = container.querySelector<HTMLElement>('img, picture, svg') ?? container;
    scroll(
      animate(inner, { y: [-24, 24], scale: [1.1, 1.0] }, { ease: 'linear' }),
      {
        target: container,
        offset: ['start end', 'end start'],
      },
    );
  });
}

function initInViewReveals(reduced: boolean): void {
  if (reduced) return;

  const targets = document.querySelectorAll<HTMLElement>(
    '[data-motion-reveal], .build-card, .studio-card, .note, .exec-horizon-item',
  );

  targets.forEach((el, idx) => {
    inView(
      el,
      () => {
        animate(
          el,
          { opacity: [0, 1], y: [26, 0], scale: [0.98, 1] },
          {
            duration: 0.64,
            delay: (idx % 4) * 0.055,
            ease: STUDIO_EASE,
          },
        );
      },
      { amount: 0.1 },
    );
  });
}

function initSpotlightAndTilt(reduced: boolean): void {
  const cards = document.querySelectorAll<HTMLElement>('.spotlight-card');
  cards.forEach((card) => {
    const sheen = card.querySelector<HTMLElement>('.card-spotlight');

    card.addEventListener('pointermove', (e) => {
      const rect = card.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const rx = (e.clientX - rect.left) / rect.width;
      const ry = (e.clientY - rect.top) / rect.height;

      if (sheen && !reduced) {
        const sx = (rx - 0.5) * rect.width * 0.9;
        const sy = (ry - 0.5) * rect.height * 0.9;
        sheen.animate(
          {
            opacity: 1,
            transform: `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`,
          },
          { duration: 160, fill: 'forwards', easing: WAAPI_EASE },
        );
      }

      if (!reduced && rect.width >= 240) {
        const tiltY = (rx - 0.5) * 5.5;
        const tiltX = (0.5 - ry) * 5.5;
        card.animate(
          {
            transform: `perspective(1000px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg) translateY(-4px)`,
          },
          { duration: 220, fill: 'forwards', easing: WAAPI_EASE },
        );
      }
    });

    card.addEventListener('pointerleave', () => {
      if (sheen && !reduced) {
        sheen.animate(
          { opacity: 0, transform: 'translate(0px, 0px)' },
          { duration: 320, fill: 'forwards', easing: WAAPI_EASE },
        );
      }
      if (!reduced) {
        card.animate(
          {
            transform: 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0px)',
          },
          { duration: 380, fill: 'forwards', easing: WAAPI_EASE },
        );
      }
    });
  });
}

function initMagneticCtas(reduced: boolean): void {
  if (reduced) return;

  const buttons = document.querySelectorAll<HTMLElement>('.magnetic-cta');
  buttons.forEach((btn) => {
    btn.addEventListener('pointermove', (e) => {
      const rect = btn.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dx = ((e.clientX - rect.left) / rect.width - 0.5) * 12;
      const dy = ((e.clientY - rect.top) / rect.height - 0.5) * 9;
      btn.animate(
        { transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)` },
        { duration: 180, fill: 'forwards', easing: WAAPI_EASE },
      );
    });

    btn.addEventListener('pointerleave', () => {
      btn.animate(
        { transform: 'translate(0px, 0px)' },
        { duration: 380, fill: 'forwards', easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' },
      );
    });
  });
}

function bootstrap(): void {
  const reduced = prefersReducedMotion();
  initPerspectiveStageUnfold(reduced);
  initFocusDeck();
  initScrollParallax(reduced);
  initInViewReveals(reduced);
  initSpotlightAndTilt(reduced);
  initMagneticCtas(reduced);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
