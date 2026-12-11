import React, { useEffect, useId, useRef, useState } from 'react';
import {
  CASE_FIGURE_MAP,
  mountHairlineStage,
  type HairlineFigureId,
} from '../../scripts/hairline-figures';

export type SystemFilter = 'all' | 'platforms' | 'ai' | 'reliability';

export interface SystemEntry {
  slug: string;
  title: string;
  summary: string;
  decision: string;
  category: string;
  displayLabel: string;
  group: 'professional' | 'personal' | 'product';
  domain: Exclude<SystemFilter, 'all'>;
  href: string;
  external?: boolean;
  linkLabel?: string;
  figureId?: HairlineFigureId;
  metrics?: Array<{ value: string; label: string }>;
}

export interface ArchitectureExplorerProps {
  items: SystemEntry[];
  initialFilter?: SystemFilter;
}

const TABS: Array<{ id: SystemFilter; label: string }> = [
  { id: 'all', label: 'All systems' },
  { id: 'platforms', label: 'Data platforms & identity' },
  { id: 'ai', label: 'Applied AI & agents' },
  { id: 'reliability', label: 'Reliability & products' },
];

function HairlineCardStage({ figureId }: { figureId: HairlineFigureId }) {
  const stageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const figure = mountHairlineStage(el, figureId, { intensity: 0.55 });
    return () => {
      figure.destroy();
    };
  }, [figureId]);

  return <div ref={stageRef} className="explorer-stage" data-hairline-stage={figureId} />;
}

export function ArchitectureExplorer({
  items,
  initialFilter = 'all',
}: ArchitectureExplorerProps) {
  const [activeFilter, setActiveFilter] = useState<SystemFilter>(initialFilter);
  const tablistId = useId();
  const panelId = `${tablistId}-panel`;
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const filtered =
    activeFilter === 'all' ? items : items.filter((item) => item.domain === activeFilter);

  const countFor = (filter: SystemFilter): number =>
    filter === 'all' ? items.length : items.filter((item) => item.domain === filter).length;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = index;
    if (e.key === 'ArrowRight') {
      nextIndex = (index + 1) % TABS.length;
    } else if (e.key === 'ArrowLeft') {
      nextIndex = (index - 1 + TABS.length) % TABS.length;
    } else if (e.key === 'Home') {
      nextIndex = 0;
    } else if (e.key === 'End') {
      nextIndex = TABS.length - 1;
    } else {
      return;
    }
    e.preventDefault();
    const nextTab = TABS[nextIndex];
    setActiveFilter(nextTab.id);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <div className="explorer-root">
      <div className="explorer-tablist" role="tablist" aria-label="Filter systems by domain">
        {TABS.map((tab, index) => {
          const selected = activeFilter === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={`${tablistId}-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={panelId}
              tabIndex={selected ? 0 : -1}
              className="explorer-tab"
              onClick={() => setActiveFilter(tab.id)}
              onKeyDown={(e) => handleKeyDown(e, index)}
            >
              <span>{tab.label}</span>
              <span className="explorer-tab-count tabular">{countFor(tab.id)}</span>
            </button>
          );
        })}
      </div>

      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={`${tablistId}-tab-${activeFilter}`}
        className="explorer-grid"
      >
        {filtered.map((item) => {
          const figureId = item.figureId ?? CASE_FIGURE_MAP[item.slug] ?? 'terrain';
          return (
            <article key={item.slug} className="explorer-card">
              <div className="explorer-media">
                <HairlineCardStage figureId={figureId} />
              </div>

              <div className="explorer-body">
                <h3 className="explorer-title">
                  <a
                    href={item.href}
                    target={item.external ? '_blank' : undefined}
                    rel={item.external ? 'noopener noreferrer' : undefined}
                  >
                    {item.title}
                  </a>
                </h3>
                <p className="explorer-label">{item.displayLabel}</p>
                <p className="explorer-summary">{item.summary}</p>

                <p className="explorer-decision">
                  <span className="explorer-decision-key">Decision:</span> {item.decision}
                </p>

                {item.metrics && item.metrics.length > 0 && (
                  <dl className="explorer-metrics">
                    {item.metrics.map((m) => (
                      <div key={m.label} className="explorer-metric">
                        <dd className="tabular">{m.value}</dd>
                        <dt>{m.label}</dt>
                      </div>
                    ))}
                  </dl>
                )}

                <div className="explorer-footer">
                  <a
                    className="text-link"
                    href={item.href}
                    target={item.external ? '_blank' : undefined}
                    rel={item.external ? 'noopener noreferrer' : undefined}
                  >
                    {item.linkLabel ?? 'Read case study'}
                    <span aria-hidden="true">{item.external ? ' ↗' : ' →'}</span>
                  </a>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
