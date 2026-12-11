import '../styles/islands.css';
import {
  RESUME,
  type ResumeBullet,
  type ResumeLens,
  type ResumeSkillGroup,
} from '../content/resume';
import type {
  SystemEntry,
  SystemFilter,
} from '../components/islands/ArchitectureExplorer';
import type { ResumeViewLens } from '../components/islands/InteractiveResume';
import {
  CASE_FIGURE_MAP,
  mountHairlineStage,
  type HairlineFigureId,
} from './hairline-figures';
import type { Figure } from '@lucasmarkes/hairline';

type ThemeMode = 'auto' | 'light' | 'dark';
const THEME_ORDER: ThemeMode[] = ['auto', 'light', 'dark'];
const THEME_LABELS: Record<ThemeMode, string> = {
  auto: 'Theme: Auto',
  light: 'Theme: Light',
  dark: 'Theme: Dark',
};

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs?: Record<string, string | number | boolean | undefined>,
  ...children: Array<Node | string | null | undefined | false>
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [key, val] of Object.entries(attrs)) {
      if (val === undefined || val === false) continue;
      if (val === true) el.setAttribute(key, '');
      else el.setAttribute(key, String(val));
    }
  }
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    el.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return el;
}

function initThemeSwitcher(): void {
  const root = document.documentElement;
  let current: ThemeMode =
    (root.getAttribute('data-theme') as ThemeMode | null) ?? 'auto';

  const applyTheme = (mode: ThemeMode) => {
    current = mode;
    if (mode === 'auto') {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', mode);
    }

    document.querySelectorAll<HTMLElement>('[data-theme-toggle]').forEach((btn) => {
      btn.textContent = THEME_LABELS[mode];
      btn.setAttribute('data-theme-current', mode);
      btn.setAttribute('aria-label', `${THEME_LABELS[mode]}. Click to switch theme.`);
    });

    document.querySelectorAll<HTMLElement>('[data-theme-value]').forEach((btn) => {
      const val = btn.getAttribute('data-theme-value') as ThemeMode;
      btn.setAttribute('aria-pressed', String(val === mode));
    });
  };

  document.querySelectorAll<HTMLElement>('[data-theme-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = THEME_ORDER[(THEME_ORDER.indexOf(current) + 1) % THEME_ORDER.length];
      applyTheme(next);
    });
  });

  document.querySelectorAll<HTMLElement>('[data-theme-value]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.getAttribute('data-theme-value') as ThemeMode | null;
      if (val && THEME_ORDER.includes(val)) {
        applyTheme(val);
      }
    });
  });

  applyTheme(current);
}

function initStaticHairlineStages(): void {
  const stages = document.querySelectorAll<HTMLElement>('[data-hairline-stage]');
  stages.forEach((stageEl) => {
    if (stageEl.closest('[data-island]')) return;

    const initialFigure = (stageEl.getAttribute('data-hairline-stage') ||
      'platform-stack') as HairlineFigureId;
    const readoutId = stageEl.getAttribute('data-hairline-readout');
    const readoutEl = readoutId ? document.getElementById(readoutId) : null;

    let activeFigure: Figure = mountHairlineStage(stageEl, initialFigure, {
      intensity: 0.6,
      onRead: (text) => {
        if (readoutEl) readoutEl.textContent = text;
      },
    });

    if (stageEl.hasAttribute('data-hairline-hero')) {
      const container = stageEl.closest('.stage-frame') ?? document;
      const tabs = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-hero-tab]'));

      const selectTab = (tab: HTMLButtonElement) => {
        const nextFigure = (tab.getAttribute('data-hero-tab') ||
          'platform-stack') as HairlineFigureId;

        tabs.forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
        activeFigure.destroy();
        stageEl.setAttribute('data-hairline-stage', nextFigure);
        activeFigure = mountHairlineStage(stageEl, nextFigure, {
          intensity: 0.6,
          onRead: (text) => {
            if (readoutEl) readoutEl.textContent = text;
          },
        });
      };

      tabs.forEach((tab, index) => {
        tab.addEventListener('click', () => selectTab(tab));
        tab.addEventListener('keydown', (e) => {
          let nextIdx = index;
          if (e.key === 'ArrowRight') nextIdx = (index + 1) % tabs.length;
          else if (e.key === 'ArrowLeft') nextIdx = (index - 1 + tabs.length) % tabs.length;
          else if (e.key === 'Home') nextIdx = 0;
          else if (e.key === 'End') nextIdx = tabs.length - 1;
          else return;
          e.preventDefault();
          tabs[nextIdx].focus();
          selectTab(tabs[nextIdx]);
        });
      });
    }
  });
}

function mountExplorerIsland(host: HTMLElement): void {
  const rawItems = host.getAttribute('data-items');
  if (!rawItems) return;

  let items: SystemEntry[];
  try {
    items = JSON.parse(rawItems) as SystemEntry[];
  } catch (err) {
    console.error('Failed to parse explorer items:', err);
    return;
  }

  const tabs: Array<{ id: SystemFilter; label: string }> = [
    { id: 'all', label: 'All systems' },
    { id: 'platforms', label: 'Data platforms & identity' },
    { id: 'ai', label: 'Applied AI & agents' },
    { id: 'reliability', label: 'Reliability & products' },
  ];

  let activeFilter: SystemFilter = 'all';
  let mountedFigures: Figure[] = [];
  const panelId = 'explorer-panel';
  const tabButtons: HTMLButtonElement[] = [];

  const countFor = (filter: SystemFilter): number =>
    filter === 'all' ? items.length : items.filter((item) => item.domain === filter).length;

  const tablist = h('div', {
    class: 'explorer-tablist',
    role: 'tablist',
    'aria-label': 'Filter systems by domain',
  });

  const panel = h('div', {
    id: panelId,
    role: 'tabpanel',
    class: 'explorer-grid',
  });

  const renderPanel = () => {
    mountedFigures.forEach((f) => f.destroy());
    mountedFigures = [];
    panel.innerHTML = '';
    panel.setAttribute('aria-labelledby', `explorer-tab-${activeFilter}`);

    const filtered =
      activeFilter === 'all' ? items : items.filter((item) => item.domain === activeFilter);

    for (const item of filtered) {
      const figureId = item.figureId ?? CASE_FIGURE_MAP[item.slug] ?? 'terrain';
      const stageEl = h('div', {
        class: 'explorer-stage',
        'data-hairline-stage': figureId,
      });

      const linkAttrs: Record<string, string | undefined> = {
        href: item.href,
        target: item.external ? '_blank' : undefined,
        rel: item.external ? 'noopener noreferrer' : undefined,
      };

      const metricsEl =
        item.metrics && item.metrics.length > 0
          ? h(
              'dl',
              { class: 'explorer-metrics' },
              ...item.metrics.map((m) =>
                h(
                  'div',
                  { class: 'explorer-metric' },
                  h('dd', { class: 'tabular' }, m.value),
                  h('dt', {}, m.label),
                ),
              ),
            )
          : null;

      const card = h(
        'article',
        { class: 'explorer-card' },
        h('div', { class: 'explorer-media' }, stageEl),
        h(
          'div',
          { class: 'explorer-body' },
          h('h3', { class: 'explorer-title' }, h('a', linkAttrs, item.title)),
          h('p', { class: 'explorer-label' }, item.displayLabel),
          h('p', { class: 'explorer-summary' }, item.summary),
          h(
            'p',
            { class: 'explorer-decision' },
            h('span', { class: 'explorer-decision-key' }, 'Decision:'),
            ` ${item.decision}`,
          ),
          metricsEl,
          h(
            'div',
            { class: 'explorer-footer' },
            h(
              'a',
              { class: 'text-link', ...linkAttrs },
              item.linkLabel ?? 'Read case study',
              h('span', { 'aria-hidden': 'true' }, item.external ? ' ↗' : ' →'),
            ),
          ),
        ),
      );

      panel.appendChild(card);
      mountedFigures.push(mountHairlineStage(stageEl, figureId, { intensity: 0.55 }));
    }
  };

  const selectFilter = (filter: SystemFilter) => {
    activeFilter = filter;
    tabButtons.forEach((btn, idx) => {
      const isSelected = tabs[idx].id === filter;
      btn.setAttribute('aria-selected', String(isSelected));
      btn.setAttribute('tabindex', isSelected ? '0' : '-1');
    });
    renderPanel();
  };

  tabs.forEach((tab, index) => {
    const selected = tab.id === activeFilter;
    const btn = h(
      'button',
      {
        id: `explorer-tab-${tab.id}`,
        type: 'button',
        role: 'tab',
        'aria-selected': String(selected),
        'aria-controls': panelId,
        tabindex: selected ? 0 : -1,
        class: 'explorer-tab',
      },
      h('span', {}, tab.label),
      h('span', { class: 'explorer-tab-count tabular' }, String(countFor(tab.id))),
    );

    btn.addEventListener('click', () => selectFilter(tab.id));
    btn.addEventListener('keydown', (e) => {
      let nextIdx = index;
      if (e.key === 'ArrowRight') nextIdx = (index + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') nextIdx = (index - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = tabs.length - 1;
      else return;
      e.preventDefault();
      selectFilter(tabs[nextIdx].id);
      tabButtons[nextIdx].focus();
    });

    tabButtons.push(btn);
    tablist.appendChild(btn);
  });

  const root = h('div', { class: 'explorer-root' }, tablist, panel);
  host.innerHTML = '';
  host.appendChild(root);
  renderPanel();
}

function rankBullets(bullets: ResumeBullet[], lens: ResumeViewLens): ResumeBullet[] {
  if (lens === 'all') return bullets;
  return [
    ...bullets.filter((b) => b.lenses.includes(lens as ResumeLens)),
    ...bullets.filter((b) => !b.lenses.includes(lens as ResumeLens)),
  ];
}

function rankSkills(skills: ResumeSkillGroup[], lens: ResumeViewLens): ResumeSkillGroup[] {
  if (lens === 'all') return skills;
  return [
    ...skills.filter((s) => s.lenses.includes(lens as ResumeLens)),
    ...skills.filter((s) => !s.lenses.includes(lens as ResumeLens)),
  ];
}

function mountResumeIsland(host: HTMLElement): void {
  const lensOptions: Array<{ id: ResumeViewLens; label: string }> = [
    { id: 'all', label: 'Complete record' },
    { id: 'platform', label: 'Staff Data Platform' },
    { id: 'ai', label: 'Applied AI & FDE' },
  ];

  let lens: ResumeViewLens = 'all';
  const lensButtons: HTMLButtonElement[] = [];

  const root = h('div', { class: 'resume-root', 'data-active-lens': lens });
  const summaryP = h('p', { class: 'resume-summary-text' }, RESUME.summaries[lens]);
  const skillsContainer = h('div', { class: 'resume-skills' });
  const experienceContainer = h('section', {
    class: 'resume-experience',
    'aria-labelledby': 'resume-exp-heading',
  });

  const renderDynamicSections = () => {
    root.setAttribute('data-active-lens', lens);
    summaryP.textContent = RESUME.summaries[lens];

    skillsContainer.innerHTML = '';
    for (const group of rankSkills(RESUME.skills, lens)) {
      const isMatch = lens === 'all' || group.lenses.includes(lens as ResumeLens);
      skillsContainer.appendChild(
        h(
          'div',
          {
            class: 'resume-skill-group print-keep',
            'data-lens-match': String(isMatch),
          },
          h('h3', {}, group.category),
          h('p', {}, group.items.join(', ')),
        ),
      );
    }

    experienceContainer.innerHTML = '';
    experienceContainer.appendChild(h('h2', { id: 'resume-exp-heading' }, 'Experience'));

    for (const role of RESUME.experience) {
      const bulletsEl = h('ul', { class: 'resume-bullets' });
      for (const bullet of rankBullets(role.bullets, lens)) {
        const isMatch = lens === 'all' || bullet.lenses.includes(lens as ResumeLens);
        const hasMeta = Boolean(bullet.systems?.length || bullet.caseStudySlug);
        const metaEl = hasMeta
          ? h(
              'div',
              { class: 'resume-bullet-meta' },
              bullet.systems?.length
                ? h('span', { class: 'resume-systems' }, bullet.systems.join(' · '))
                : null,
              bullet.caseStudySlug
                ? h(
                    'a',
                    {
                      class: 'resume-case-link no-print',
                      href: `/work/${bullet.caseStudySlug}/`,
                    },
                    'Case study →',
                  )
                : null,
            )
          : null;

        bulletsEl.appendChild(
          h(
            'li',
            {
              class: 'resume-bullet print-keep',
              'data-lens-match': String(isMatch),
            },
            h('p', {}, bullet.text),
            metaEl,
          ),
        );
      }

      experienceContainer.appendChild(
        h(
          'article',
          { id: `role-${role.id}`, class: 'resume-role' },
          h(
            'div',
            { class: 'resume-role-head' },
            h(
              'div',
              {},
              h('h3', {}, role.company),
              h('p', { class: 'resume-role-title' }, `${role.title} · ${role.location}`),
            ),
            h('p', { class: 'resume-role-dates tabular' }, role.dates),
          ),
          role.summary ? h('p', { class: 'resume-role-summary' }, role.summary) : null,
          bulletsEl,
        ),
      );
    }
  };

  const selectLens = (nextLens: ResumeViewLens) => {
    lens = nextLens;
    lensButtons.forEach((btn, idx) => {
      const selected = lensOptions[idx].id === lens;
      btn.setAttribute('aria-selected', String(selected));
      btn.setAttribute('tabindex', selected ? '0' : '-1');
    });
    renderDynamicSections();
  };

  const lensBar = h('div', {
    class: 'resume-lens-bar',
    role: 'tablist',
    'aria-label': 'Resume focus lens',
  });

  lensOptions.forEach((opt, index) => {
    const selected = opt.id === lens;
    const btn = h(
      'button',
      {
        id: `resume-lens-${opt.id}`,
        type: 'button',
        role: 'tab',
        'aria-selected': String(selected),
        tabindex: selected ? 0 : -1,
        class: 'resume-lens-btn',
      },
      opt.label,
    );
    btn.addEventListener('click', () => selectLens(opt.id));
    btn.addEventListener('keydown', (e) => {
      let nextIdx = index;
      if (e.key === 'ArrowRight') nextIdx = (index + 1) % lensOptions.length;
      else if (e.key === 'ArrowLeft')
        nextIdx = (index - 1 + lensOptions.length) % lensOptions.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = lensOptions.length - 1;
      else return;
      e.preventDefault();
      selectLens(lensOptions[nextIdx].id);
      lensButtons[nextIdx].focus();
    });
    lensButtons.push(btn);
    lensBar.appendChild(btn);
  });

  const printBtn = h(
    'button',
    {
      type: 'button',
      class: 'button button-secondary resume-print-btn',
    },
    'Print / Save PDF',
  );
  printBtn.addEventListener('click', () => window.print());

  const headerEl = h(
    'header',
    { class: 'resume-header' },
    h(
      'div',
      { class: 'resume-identity' },
      h('h1', {}, RESUME.header.name),
      h('p', { class: 'resume-subtitle' }, `${RESUME.header.title} · ${RESUME.header.location}`),
      h(
        'ul',
        { class: 'resume-links' },
        h('li', {}, h('a', { href: RESUME.header.website }, 'sudharsana.dev')),
        h(
          'li',
          {},
          h(
            'a',
            { href: RESUME.header.github, target: '_blank', rel: 'noopener noreferrer' },
            'GitHub',
          ),
        ),
        h(
          'li',
          {},
          h(
            'a',
            { href: RESUME.header.linkedin, target: '_blank', rel: 'noopener noreferrer' },
            'LinkedIn',
          ),
        ),
        h(
          'li',
          {},
          h(
            'a',
            { href: RESUME.header.blog, target: '_blank', rel: 'noopener noreferrer' },
            'Writing',
          ),
        ),
      ),
    ),
    h('div', { class: 'resume-controls no-print', 'data-print': 'hide' }, lensBar, printBtn),
  );

  const rail = h(
    'aside',
    { class: 'resume-rail' },
    h(
      'nav',
      { class: 'resume-index no-print', 'aria-label': 'Experience index' },
      h('h2', {}, 'Experience'),
      h(
        'ul',
        {},
        ...RESUME.experience.map((role) =>
          h(
            'li',
            {},
            h(
              'a',
              { href: `#role-${role.id}` },
              h('span', {}, role.company),
              h('span', { class: 'tabular' }, role.dates),
            ),
          ),
        ),
      ),
    ),
    h(
      'section',
      { class: 'resume-rail-section print-keep', 'aria-labelledby': 'resume-cert-heading' },
      h('h2', { id: 'resume-cert-heading' }, 'Certifications'),
      h(
        'ul',
        { class: 'resume-cred-list' },
        ...RESUME.certifications.map((cert) =>
          h(
            'li',
            {},
            h('p', { class: 'resume-cred-name' }, cert.name),
            h('p', { class: 'resume-cred-meta tabular' }, `${cert.issuer} · ${cert.date}`),
          ),
        ),
      ),
    ),
    h(
      'section',
      { class: 'resume-rail-section print-keep', 'aria-labelledby': 'resume-edu-heading' },
      h('h2', { id: 'resume-edu-heading' }, 'Education'),
      h(
        'ul',
        { class: 'resume-cred-list' },
        ...RESUME.education.map((edu) =>
          h(
            'li',
            {},
            h('p', { class: 'resume-cred-name' }, edu.degree),
            h('p', { class: 'resume-cred-meta tabular' }, `${edu.institution} · ${edu.date}`),
          ),
        ),
      ),
    ),
    h(
      'section',
      { class: 'resume-rail-section', 'aria-labelledby': 'resume-skills-heading' },
      h('h2', { id: 'resume-skills-heading' }, 'Technical stack'),
      skillsContainer,
    ),
  );

  const mainCol = h(
    'div',
    { class: 'resume-main' },
    h(
      'section',
      { class: 'resume-summary-block print-keep', 'aria-labelledby': 'resume-summary-heading' },
      h('h2', { id: 'resume-summary-heading' }, 'Executive summary'),
      summaryP,
      h(
        'dl',
        { class: 'resume-metrics' },
        ...RESUME.metrics.map((m) =>
          h(
            'div',
            { class: 'resume-metric-item' },
            h('dd', { class: 'tabular' }, m.value),
            h('dt', {}, m.label),
            h('dd', { class: 'resume-metric-scope' }, m.scope),
          ),
        ),
      ),
    ),
    experienceContainer,
  );

  root.appendChild(headerEl);
  root.appendChild(h('div', { class: 'resume-layout' }, rail, mainCol));
  host.innerHTML = '';
  host.appendChild(root);
  renderDynamicSections();
}

function initIslands(): void {
  const explorerHost = document.querySelector<HTMLElement>('[data-island="explorer"]');
  if (explorerHost) mountExplorerIsland(explorerHost);

  const resumeHost = document.querySelector<HTMLElement>('[data-island="resume"]');
  if (resumeHost) mountResumeIsland(resumeHost);
}

function bootstrap(): void {
  initThemeSwitcher();
  initStaticHairlineStages();
  initIslands();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
