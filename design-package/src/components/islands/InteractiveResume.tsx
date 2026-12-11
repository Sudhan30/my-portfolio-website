import React, { useId, useRef, useState } from 'react';
import {
  RESUME,
  type ResumeBullet,
  type ResumeData,
  type ResumeLens,
  type ResumeSkillGroup,
} from '../../content/resume';

export type ResumeViewLens = 'all' | 'platform' | 'ai';

export interface InteractiveResumeProps {
  data?: ResumeData;
  initialLens?: ResumeViewLens;
}

const LENS_OPTIONS: Array<{ id: ResumeViewLens; label: string }> = [
  { id: 'all', label: 'Complete record' },
  { id: 'platform', label: 'Staff Data Platform' },
  { id: 'ai', label: 'Applied AI & FDE' },
];

function rankBullets(bullets: ResumeBullet[], lens: ResumeViewLens): ResumeBullet[] {
  if (lens === 'all') return bullets;
  const matching = bullets.filter((b) => b.lenses.includes(lens as ResumeLens));
  const secondary = bullets.filter((b) => !b.lenses.includes(lens as ResumeLens));
  return [...matching, ...secondary];
}

function rankSkills(skills: ResumeSkillGroup[], lens: ResumeViewLens): ResumeSkillGroup[] {
  if (lens === 'all') return skills;
  const matching = skills.filter((s) => s.lenses.includes(lens as ResumeLens));
  const secondary = skills.filter((s) => !s.lenses.includes(lens as ResumeLens));
  return [...matching, ...secondary];
}

export function InteractiveResume({
  data = RESUME,
  initialLens = 'all',
}: InteractiveResumeProps) {
  const [lens, setLens] = useState<ResumeViewLens>(initialLens);
  const tablistId = useId();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = index;
    if (e.key === 'ArrowRight') {
      nextIndex = (index + 1) % LENS_OPTIONS.length;
    } else if (e.key === 'ArrowLeft') {
      nextIndex = (index - 1 + LENS_OPTIONS.length) % LENS_OPTIONS.length;
    } else if (e.key === 'Home') {
      nextIndex = 0;
    } else if (e.key === 'End') {
      nextIndex = LENS_OPTIONS.length - 1;
    } else {
      return;
    }
    e.preventDefault();
    setLens(LENS_OPTIONS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  const orderedSkills = rankSkills(data.skills, lens);

  return (
    <div className="resume-root" data-active-lens={lens}>
      <header className="resume-header">
        <div className="resume-identity">
          <h1>{data.header.name}</h1>
          <p className="resume-subtitle">
            {data.header.title} · {data.header.location}
          </p>
          <ul className="resume-links">
            <li>
              <a href={data.header.website}>sudharsana.dev</a>
            </li>
            <li>
              <a href={data.header.github} target="_blank" rel="noopener noreferrer">
                GitHub
              </a>
            </li>
            <li>
              <a href={data.header.linkedin} target="_blank" rel="noopener noreferrer">
                LinkedIn
              </a>
            </li>
            <li>
              <a href={data.header.blog} target="_blank" rel="noopener noreferrer">
                Writing
              </a>
            </li>
          </ul>
        </div>

        <div className="resume-controls no-print" data-print="hide">
          <div className="resume-lens-bar" role="tablist" aria-label="Resume focus lens">
            {LENS_OPTIONS.map((opt, index) => {
              const selected = lens === opt.id;
              return (
                <button
                  key={opt.id}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  id={`${tablistId}-lens-${opt.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  className="resume-lens-btn"
                  onClick={() => setLens(opt.id)}
                  onKeyDown={(e) => handleKeyDown(e, index)}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="button button-secondary resume-print-btn"
            onClick={() => window.print()}
          >
            Print / Save PDF
          </button>
        </div>
      </header>

      <div className="resume-layout">
        <aside className="resume-rail">
          <nav className="resume-index no-print" aria-label="Experience index">
            <h2>Experience</h2>
            <ul>
              {data.experience.map((role) => (
                <li key={role.id}>
                  <a href={`#role-${role.id}`}>
                    <span>{role.company}</span>
                    <span className="tabular">{role.dates}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <section className="resume-rail-section print-keep" aria-labelledby="resume-cert-heading">
            <h2 id="resume-cert-heading">Certifications</h2>
            <ul className="resume-cred-list">
              {data.certifications.map((cert) => (
                <li key={cert.name}>
                  <p className="resume-cred-name">{cert.name}</p>
                  <p className="resume-cred-meta tabular">
                    {cert.issuer} · {cert.date}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <section className="resume-rail-section print-keep" aria-labelledby="resume-edu-heading">
            <h2 id="resume-edu-heading">Education</h2>
            <ul className="resume-cred-list">
              {data.education.map((edu) => (
                <li key={edu.degree}>
                  <p className="resume-cred-name">{edu.degree}</p>
                  <p className="resume-cred-meta tabular">
                    {edu.institution} · {edu.date}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <section className="resume-rail-section" aria-labelledby="resume-skills-heading">
            <h2 id="resume-skills-heading">Technical stack</h2>
            <div className="resume-skills">
              {orderedSkills.map((group) => {
                const isMatch = lens === 'all' || group.lenses.includes(lens as ResumeLens);
                return (
                  <div
                    key={group.category}
                    className="resume-skill-group print-keep"
                    data-lens-match={isMatch ? 'true' : 'false'}
                  >
                    <h3>{group.category}</h3>
                    <p>{group.items.join(', ')}</p>
                  </div>
                );
              })}
            </div>
          </section>
        </aside>

        <div className="resume-main">
          <section className="resume-summary-block print-keep" aria-labelledby="resume-summary-heading">
            <h2 id="resume-summary-heading">Executive summary</h2>
            <p className="resume-summary-text">{data.summaries[lens]}</p>

            <dl className="resume-metrics">
              {data.metrics.map((m) => (
                <div key={m.label} className="resume-metric-item">
                  <dd className="tabular">{m.value}</dd>
                  <dt>{m.label}</dt>
                  <dd className="resume-metric-scope">{m.scope}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="resume-experience" aria-labelledby="resume-exp-heading">
            <h2 id="resume-exp-heading">Experience</h2>

            {data.experience.map((role) => {
              const orderedBullets = rankBullets(role.bullets, lens);
              return (
                <article key={role.id} id={`role-${role.id}`} className="resume-role">
                  <div className="resume-role-head">
                    <div>
                      <h3>{role.company}</h3>
                      <p className="resume-role-title">
                        {role.title} · {role.location}
                      </p>
                    </div>
                    <p className="resume-role-dates tabular">{role.dates}</p>
                  </div>

                  {role.summary && <p className="resume-role-summary">{role.summary}</p>}

                  <ul className="resume-bullets">
                    {orderedBullets.map((bullet) => {
                      const isMatch = lens === 'all' || bullet.lenses.includes(lens as ResumeLens);
                      return (
                        <li
                          key={bullet.id}
                          className="resume-bullet print-keep"
                          data-lens-match={isMatch ? 'true' : 'false'}
                        >
                          <p>{bullet.text}</p>
                          {(bullet.systems?.length || bullet.caseStudySlug) && (
                            <div className="resume-bullet-meta">
                              {bullet.systems && bullet.systems.length > 0 && (
                                <span className="resume-systems">{bullet.systems.join(' · ')}</span>
                              )}
                              {bullet.caseStudySlug && (
                                <a
                                  className="resume-case-link no-print"
                                  href={`/work/${bullet.caseStudySlug}/`}
                                >
                                  Case study →
                                </a>
                              )}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </article>
              );
            })}
          </section>
        </div>
      </div>
    </div>
  );
}
