import { animate, inView, scroll, stagger } from 'motion';
import { mountConstellationCanvas } from './constellation-canvas';

const STUDIO_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const WAAPI_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );
}

function initFluidHeroShader(): void {
  const canvas = document.querySelector<HTMLCanvasElement>('[data-constellation-canvas]');
  if (!canvas) return;
  mountConstellationCanvas(canvas);
}

function initScrollProgress(reduced: boolean): void {
  const bar = document.querySelector<HTMLElement>('[data-scroll-progress]');
  if (!bar || reduced) return;
  scroll(animate(bar, { scaleX: [0, 1] }, { ease: 'linear' }));
}

function initKineticHero(reduced: boolean): void {
  const hero = document.querySelector<HTMLElement>('[data-hero-kinetic]');
  if (!hero) return;

  const words = Array.from(hero.querySelectorAll<HTMLElement>('.hero-word'));
  const lines = Array.from(hero.querySelectorAll<HTMLElement>('.reveal-line'));
  const pills = Array.from(hero.querySelectorAll<HTMLElement>('.glass-pill'));
  const ctas = Array.from(hero.querySelectorAll<HTMLElement>('.magnetic-cta'));

  if (!reduced) {
    if (words.length > 0) {
      animate(
        words,
        {
          opacity: [0, 1],
          transform: ['translateY(115%) rotateX(38deg)', 'translateY(0%) rotateX(0deg)'],
          filter: ['blur(8px)', 'blur(0px)'],
        },
        { duration: 0.78, delay: stagger(0.065), ease: STUDIO_EASE },
      );
    }

    if (lines.length > 0) {
      animate(
        lines,
        {
          opacity: [0, 1],
          transform: [
            'perspective(700px) translateY(34px) rotateX(22deg)',
            'perspective(700px) translateY(0px) rotateX(0deg)',
          ],
          filter: ['blur(6px)', 'blur(0px)'],
        },
        { duration: 0.75, delay: stagger(0.08, { startDelay: 0.14 }), ease: STUDIO_EASE },
      );
    }

    if (pills.length > 0) {
      animate(
        pills,
        { opacity: [0, 1], y: [16, 0], scale: [0.95, 1] },
        { duration: 0.56, delay: stagger(0.07, { startDelay: 0.1 }), ease: STUDIO_EASE },
      );
    }

    if (ctas.length > 0) {
      animate(
        ctas,
        { opacity: [0, 1], y: [18, 0], scale: [0.96, 1] },
        { duration: 0.58, delay: stagger(0.09, { startDelay: 0.28 }), ease: STUDIO_EASE },
      );
    }

    const content = hero.querySelector<HTMLElement>('.exec-hero-content');
    const canvas = hero.querySelector<HTMLElement>('[data-constellation-canvas]');
    if (content) {
      scroll(
        animate(content, { scale: [1, 0.94], y: [0, -32], opacity: [1, 0.7] }, { ease: 'linear' }),
        { target: hero, offset: ['start start', 'end start'] },
      );
    }
    if (canvas) {
      scroll(
        animate(canvas, { scale: [1, 1.08] }, { ease: 'linear' }),
        { target: hero, offset: ['start start', 'end start'] },
      );
    }
  }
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

function initVelocityMarquee(reduced: boolean): void {
  const marquees = document.querySelectorAll<HTMLElement>('[data-velocity-marquee]');
  if (!marquees.length || reduced) return;

  marquees.forEach((marquee) => {
    const track = marquee.querySelector<HTMLElement>('.velocity-track');
    if (!track) return;

    const anim = track.animate(
      [{ transform: 'translateX(0%)' }, { transform: 'translateX(-50%)' }],
      { duration: 28000, iterations: Infinity, easing: 'linear' },
    );

    let lastScrollY = window.scrollY;
    let boost = 0;
    let rafId = 0;

    const decay = () => {
      rafId = 0;
      boost *= 0.9;
      if (boost < 0.02) {
        boost = 0;
        anim.playbackRate = 1;
        return;
      }
      anim.playbackRate = 1 + boost;
      rafId = requestAnimationFrame(decay);
    };

    window.addEventListener(
      'scroll',
      () => {
        const delta = Math.abs(window.scrollY - lastScrollY);
        lastScrollY = window.scrollY;
        boost = Math.min(3.5, boost + delta * 0.04);
        anim.playbackRate = 1 + boost;
        if (!rafId) rafId = requestAnimationFrame(decay);
      },
      { passive: true },
    );

    marquee.addEventListener('pointerenter', () => {
      anim.playbackRate = 0.25;
    });

    marquee.addEventListener('pointerleave', () => {
      anim.playbackRate = 1 + boost;
    });
  });
}

function initFocusDeck(reduced: boolean): void {
  const deck = document.querySelector<HTMLElement>('[data-focus-deck]');
  if (!deck) return;

  const panels = Array.from(deck.querySelectorAll<HTMLButtonElement>('[data-focus-panel]'));
  if (!panels.length) return;

  let activeIdx = Math.max(
    0,
    panels.findIndex((p) => p.getAttribute('data-active') === 'true'),
  );
  let userInteracted = false;
  let visible = false;
  const canHover =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(hover: hover)').matches;

  const selectPanel = (nextIdx: number) => {
    const normalized = ((nextIdx % panels.length) + panels.length) % panels.length;
    activeIdx = normalized;
    panels.forEach((panel, idx) => {
      const active = idx === activeIdx;
      panel.setAttribute('data-active', String(active));
      panel.setAttribute('aria-pressed', String(active));
    });
  };

  panels.forEach((panel, idx) => {
    panel.addEventListener('click', () => {
      userInteracted = true;
      selectPanel(idx);
    });

    if (canHover) {
      panel.addEventListener('pointerenter', () => {
        userInteracted = true;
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
      userInteracted = true;
      panels[next].focus();
      selectPanel(next);
    });
  });

  deck.addEventListener('focusin', () => {
    userInteracted = true;
  });

  if (!reduced) {
    const io = new IntersectionObserver(
      (entries) => {
        visible = entries.some((entry) => entry.isIntersecting);
      },
      { threshold: 0.25 },
    );
    io.observe(deck);

    window.setInterval(() => {
      if (visible && !userInteracted) {
        selectPanel((activeIdx + 1) % panels.length);
      }
    }, 6500);
  }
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
  initFluidHeroShader();
  initScrollProgress(reduced);
  initKineticHero(reduced);
  initPerspectiveStageUnfold(reduced);
  initVelocityMarquee(reduced);
  initFocusDeck(reduced);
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
