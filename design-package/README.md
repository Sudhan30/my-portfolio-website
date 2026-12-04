# sudharsana.dev

The source of the site. An Astro 7 static site with typed content collections, local fonts, and a small amount of script for the interactive figures. It ships no third party requests, no cookies and no storage.

## Run, build, test, preview

Use Node 24. From the repository root:

```sh
npm ci --ignore-scripts --prefix design-package
npm start                 # dev server on 127.0.0.1:4321
npm run check             # astro check, strict TypeScript
npm run build             # production build into build/, then hosting config, sitemap and checksums
npm test                  # unit tests, then the production artifact checks
npm run preview           # serve build/ with the production CSP
npm run test:browser      # browser checks against a running preview (see below)
```

Inside `design-package/`, `npm run build` makes the unindexed local build in `dist/`, and `npm run validate` checks it.

## Structure

| Path | Holds |
| --- | --- |
| `src/pages/index.astro` | Home: profile, lineage, a resolve figure, Work table, builds, writing, experience |
| `src/pages/work/[slug].astro` | One page per case, generated from `src/content/work/*.md` |
| `src/pages/404.astro` | Not found page. No canonical link, no structured data, noindex |
| `src/layouts/Base.astro` | Head metadata, structured data, header, footer |
| `src/content/` | Typed collections (`work`, `experience`, `notes`), `site.ts`, `builds.ts`, `lineage.ts` |
| `src/styles/` | `tokens.css` (the only layer declaration), `fonts.css`, `base.css`, `components.css`, `case.css`, `lineage.css`, `play.css`, `figures/` |
| `public/` | Favicon, font licences, `social.png` and `social/<slug>.png` |

## Catalog components

`src/components/catalog/` holds the page grammar: `Breadcrumb`, `Tabs`, `ProfileHeader`, `MetaRail`, `LedgerTable`, `ActivityRow`, `Evidence`, `Tag` and `LineageGraph`. Pages compose these and add no one off layout. Colour, spacing and type sizes come only from the tokens in `src/styles/tokens.css`.

## Figures

Each case carries one playable figure from `src/components/figures/`, driven by the shared runtime in `src/scripts/figures/stage.ts`. A figure supplies a `render` function that draws a scenario in its final state, whether or not it animates, so the same call serves the first paint, keyboard changes and reduced motion. Motion explains the transition only.

* The opening scenario plays once when the figure scrolls into view, then settles.
* Reduced motion jumps straight to each settled state.
* Without JavaScript the first scenario is drawn and every explanation is readable.

## Notes loader and fallback

`src/content/notes-loader.ts` fills the `notes` collection at build time from the blog RSS feed. If the feed fails, answers with a non 200 status, or has no usable items, it reads the committed JSON in `src/content/notes/`. The Writing section shows only posts curated in that JSON: the feed decides which of them exist and their dates, and uncurated feed items are dropped with a warning. Set `NOTES_SOURCE=fallback` to force the fallback. The loader writes no files.

## Structured data and sharing images

`Base.astro` emits one JSON-LD `@graph` per page: a ProfilePage, the Person and the BabbleScribe application on home; an Article, a BreadcrumbList and the Person on each case. The production build hashes each inline block into the Content Security Policy.

Regenerate the 1200x630 sharing images whenever a case headline or domain list changes, then commit the PNGs:

```sh
node scripts/social-images.mjs
```

The script renders `scripts/social-template.html` with Playwright, using the site's own tokens and fonts from disk. It makes no network requests.

The script strips all PNG metadata, so embed provenance after every regeneration with the Impeccable CLI, then confirm the scan reports 0 missing:

```sh
IMP=~/.claude/plugins/cache/impeccable/impeccable/4.3.1/skills/impeccable/scripts/impeccable
for f in public/social.png public/social/*.png; do "$IMP" embed-prompt "$f" \
  --prompt "Origin: rendered by design-package/scripts/social-images.mjs from the site's own fonts, tokens and case headlines; no generated imagery."; done
"$IMP" embed-prompt --scan public
```

## Checks

* `tests/*.test.mjs` cover the notes parser and the lineage data and layout.
* `scripts/validate.mjs` checks the local build: routes, licences, headings, private data, local links.
* `../scripts/validate-production.mjs` checks the production artifact: CSP and hashes, canonical and robots rules, structured data shapes, sharing image sizes, size budgets, page and sitemap counts, redirects and checksums.
* `../scripts/production-browser.mjs` runs Chromium and Firefox (WebKit when installed) against a preview. Start the preview first, then run the check:

  ```sh
  SITE_ROOT=build DESIGN_PORT=4352 node design-package/scripts/serve.mjs &
  PRODUCTION_TEST_URL=http://127.0.0.1:4352 npm run test:browser
  ```

  It reads the routes from `sitemap.xml` and covers axe at 390 and 1440, no horizontal overflow at 320, 390, 768 and 1440, the first viewport at four phone and desktop sizes, 200% zoom, the skip link, zero external requests, cookies and storage, the transfer budget, the no JavaScript path, touch, and `scripts/playable-checks.mjs` on all eight figure pages. It writes its report to the temp directory, or to `PRODUCTION_BROWSER_RESULT` when set, never into tracked files.
