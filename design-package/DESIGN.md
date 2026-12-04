---
name: The Data Catalog Entry
description: A personal site drawn as a data catalog entity page, with lineage, plain dates, operable sample data and a source type on every number.
colors:
  page: "#ffffff"
  panel: "#f3f5f7"
  ink: "#17202a"
  ink-2: "#3c4752"
  ink-3: "#5a6672"
  rule: "#d6dce2"
  accent: "#17734a"
  on-accent: "#ffffff"
  accent-tint: "#dcefe5"
  fig-a: "#355c7d"
  fig-c: "#8f6000"
typography:
  display:
    fontFamily: "Atkinson Hyperlegible Next Variable, Atkinson Fallback, system-ui, sans-serif"
    fontSize: "52px"
    fontWeight: 650
    lineHeight: 1.08
    letterSpacing: "-0.015em"
  title:
    fontFamily: "Atkinson Hyperlegible Next Variable, Atkinson Fallback, system-ui, sans-serif"
    fontSize: "28px"
    fontWeight: 650
    lineHeight: 1.2
    letterSpacing: "normal"
  section:
    fontFamily: "Atkinson Hyperlegible Next Variable, Atkinson Fallback, system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 650
    lineHeight: 1.3
    letterSpacing: "normal"
  lead:
    fontFamily: "Atkinson Hyperlegible Next Variable, Atkinson Fallback, system-ui, sans-serif"
    fontSize: "19px"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "normal"
  body:
    fontFamily: "Atkinson Hyperlegible Next Variable, Atkinson Fallback, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "normal"
  meta:
    fontFamily: "Atkinson Hyperlegible Next Variable, Atkinson Fallback, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: 1.45
    letterSpacing: "normal"
  mono-value:
    fontFamily: "Atkinson Hyperlegible Mono Variable, Atkinson Mono Fallback, ui-monospace, monospace"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: "normal"
    fontFeature: "tnum"
rounded:
  tag: "2px"
  panel: "4px"
  frame: "8px"
spacing:
  s-1: "4px"
  s-2: "8px"
  s-3: "12px"
  s-4: "16px"
  s-5: "20px"
  s-6: "24px"
  s-8: "32px"
  s-10: "40px"
  s-12: "48px"
  s-16: "64px"
  s-20: "80px"
  s-24: "96px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    typography: "{typography.meta}"
    rounded: "{rounded.panel}"
    padding: "0 16px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-accent}"
  button-quiet:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.meta}"
    rounded: "{rounded.panel}"
    padding: "0 16px"
    height: "44px"
  button-quiet-hover:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-accent}"
  play-again:
    backgroundColor: "{colors.page}"
    textColor: "{colors.ink}"
    typography: "{typography.meta}"
    rounded: "{rounded.panel}"
    padding: "0 16px"
    height: "44px"
  play-again-hover:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.page}"
  tag:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink-2}"
    typography: "{typography.meta}"
    rounded: "{rounded.tag}"
    padding: "2px 8px"
  scenario-choice:
    backgroundColor: "{colors.page}"
    textColor: "{colors.ink-2}"
    typography: "{typography.meta}"
    rounded: "{rounded.panel}"
    padding: "0 12px"
    height: "44px"
  scenario-choice-selected:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
  tab:
    textColor: "{colors.ink-2}"
    typography: "{typography.meta}"
    height: "44px"
  tab-current:
    textColor: "{colors.ink}"
  meta-rail:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: "8px 16px"
    width: "320px"
  preview-frame:
    backgroundColor: "{colors.page}"
    rounded: "{rounded.frame}"
    padding: "24px"
  play-notes:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.panel}"
    padding: "20px"
  ledger-header:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink-2}"
    typography: "{typography.meta}"
    padding: "8px 16px 8px 0"
  lineage-node:
    backgroundColor: "{colors.page}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.panel}"
  lineage-node-linked:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
---

# Design System: The Data Catalog Entry

## Overview

**Creative North Star: "The Data Catalog Entry"**

The site is drawn as the entity page a data team opens before trusting a dataset: a breadcrumb and anchor tabs, a profile header with flat tags, a label and value side panel, a lineage graph from source records to the systems that use them, ruled ledger tables, plain dates in mono, and sample data framed in a dashed preview box that the reader can operate. Every page (home, the seven case pages, the 404) is an entry in that catalog, so every page reuses the same chrome and the same small set of parts.

The surface is white and flat. Depth comes from a cool grey panel and hairline rules, never from shadow. Color is almost absent: slate ink in three ranks carries the whole hierarchy, and one green marks only the primary action and evidence a reader can check in public. The type is one hyperlegible family in a proportional and a mono cut, used at a closed scale; the single large element on the home page is the headline, and everything else stays at reading or label size.

Density is that of a working tool, not a poster: generous line height, 68ch measures for prose, 44px targets on everything interactive, and motion reserved for two places (the lineage path lighting and the playable figures), both of which settle at once under reduced motion.

**Key Characteristics:**
- White page, cool grey panels, hairline rules, no shadows anywhere
- Slate ink in three ranks; one green for the primary action and public evidence only
- Atkinson Hyperlegible Next for interface and prose, Atkinson Hyperlegible Mono for identifiers, values, paths and dates
- Flat rectangular tags (2px), panels (4px), the dashed preview frame (8px); never pills
- A lineage graph and playable SVG figures as the signature parts
- Sentence case, curly apostrophes, no dashes used as punctuation

## Colors

A near monochrome slate on white, with one green that means "act" or "check this yourself" and two muted figure inks that mean "information" and "fault".

### Primary
- **Ledger Green** (accent): the primary action button, the focus ring, the caret and native control accent, and the value, type label and link of publicly checkable evidence. Nothing else. Its hover state hands off to ink rather than to a darker green.
- **Ledger Green Wash** (accent-tint): text selection background only.
- **On Accent White** (on-accent): text on the green button and on ink hovers.

### Tertiary (figures only)
- **Signal Slate Blue** (fig-a): the "information" ink inside playable figures: moving tokens, pulses, held states, query text, thresholds. A 12% mix with page is available as an info tint.
- **Fault Amber** (fig-c): the "bad" state inside figures, always paired with a dashed stroke and a word or mark. Its 14% mix with page is the bad tint fill.

### Neutral
- **Catalog White** (page): the page, the preview frame interior, unlinked lineage nodes, default chips.
- **Panel Grey** (panel): the side panel, tags, ledger header row, selected chips, notes panel, linked lineage nodes.
- **Slate Ink** (ink): primary text, h1 and headings, strong table rules, current tab underline, hover fill for every button.
- **Slate Ink 2** (ink-2): secondary text: lead paragraphs, tabs at rest, tag text, table header labels, figure strokes.
- **Slate Ink 3** (ink-3): tertiary text: labels in the side panel, dates in activity rows, captions, byline, preview label, lineage wires, the dashed preview border.
- **Hairline** (rule): every hairline divider, tag and panel border, unlinked lineage node stroke.

### Named Rules
**The Green Means Checkable Rule.** Green appears only on the primary action and on evidence that links to a public source. Self-reported figures render in ink with an ink-3 "Self-reported" label. Green never enters a figure.

**The Ink Rank Rule.** Hierarchy is carried by the three ink ranks and weight, not by hue. If a new element needs emphasis, step it up an ink rank or to weight 650 before reaching for color.

**The Never By Color Alone Rule.** In figures an "ok" state is a solid ink stroke, a "bad" state is a dashed amber stroke on the amber tint, and every state also carries a word or a mark.

## Typography

**Display Font:** Atkinson Hyperlegible Next Variable (with a metric matched Arial fallback, then system-ui)
**Body Font:** the same family
**Label/Mono Font:** Atkinson Hyperlegible Mono Variable (with a metric matched Courier New fallback, then ui-monospace)

**Character:** One hyperlegible family does every job; the proportional cut reads as interface and prose, the mono cut reads as data. Both are self hosted, Latin subset, with fallbacks sized so the font swap does not move text.

### Hierarchy
- **Display** (650, 52px desktop, 34px under 640px, 1.08): the one headline on the home page, capped at 20ch, balanced. Nowhere else.
- **Title** (650, 28px desktop, 24px phone, 1.2): the h1 on every page (the name on home, the case title on case pages).
- **Section** (650, 20px desktop, 19px phone, 1.3): section headings, playable figure titles, large evidence values in mono.
- **Lead** (400, 19px desktop, 18px phone, 1.5): the support sentence under the headline, case descriptions, the opening paragraph of a case.
- **Body** (400, 17px, 1.6): prose at 68ch; side panel values; table cells at 1.5; story subheads at 650.
- **Meta** (500, 14px, 1.45): tabs, breadcrumb, tags, buttons, side panel labels, table headers, captions, byline, footer links.
- **Mono value** (500, 14px, tabular numerals): identifiers, values, paths, months and years in tags, rails, ledgers and activity rows.

### Named Rules
**The Closed Scale Rule.** Only the sizes above exist. A new element takes one of them; it never introduces a new size, a negative tracking other than the display's, or uppercase tracking.

**The Mono Is Data Rule.** Mono is for values a machine would also recognise: dates, counts, identifiers, code, paths. Prose, labels and headings are never mono.

**The Sentence Case Rule.** Every heading, label, tab, button and caption is in sentence case. Apostrophes are curly. Dashes are never used as punctuation; use a comma, colon, full stop or parentheses instead. No italic accent words.

## Layout

A 1200px maximum content width with 24px page padding (20px under 640px), a 24px gutter, and one 4px spacing module (4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96).

The working grid is a content column beside a 320px side panel. On home the panel sits beside the profile header and sticks 24px from the top; on case pages it sits beside the sections from 900px and sticks. Below 900px the panel drops into the flow (after the header on home, after Outcome on case pages).

Rhythm: home sections are 80px apart (64px on phones); case sections 48px apart (40px on phones), each opened by a hairline rule over a section heading, with prose sections capped at 34em and wide sections (tables) at 760px so every rule runs the same length. The footer sits 96px below the content.

Breakpoints, as shipped:
- **640px**: phone chrome (top bar link swap, scrolling tabs, stacking ledgers, full bleed figures, reduced type steps).
- **900px**: side panel beside content.
- **960px**: lineage graph switches from the horizontal drawing to the vertical one.
- **1081px**: playable figures place stage and notes side by side; below it notes follow the stage.

### Named Rules
**The 44px Target Rule.** Every link, tab, chip and button reaches a 44px target, by min-height or by block padding computed from the line height.

## Elevation & Depth

The system is flat. There is no box-shadow anywhere. Depth is tonal: the page is white, a grey panel lifts a region, a 1px hairline separates, and a 1px ink rule marks the strongest boundaries (ledger top, header and bottom; current tab; case pager).

### Named Rules
**The No Shadow Rule.** No shadow, glow, blur or offset is used for depth, hover or focus. State is shown by fill, stroke and ink rank.

## Shapes

Rectangular and quiet. Three radii only: 2px for tags (and the focus ring corner), 4px for buttons, chips, panels and lineage nodes, 8px for the dashed preview frame. Inside figure SVGs rectangles use rx 4 to 6. Borders are 1px; the preview frame is the only dashed border in the chrome, which is what makes it read as "illustrative". On phones the playable frame goes full bleed and drops its side borders and radius.

Icons are one authored set (external, replay, arrow) on a 16 unit grid, drawn as 1.75px non scaling strokes in currentColor, decorative and hidden from assistive technology. Icons never sit in tiles or circles.

## Components

### Buttons
- **Shape:** gently squared (4px), 44px tall, 16px side padding, meta size at 650.
- **Primary:** green fill with white text; the single outbound action in the top bar and on the 404.
- **Hover / Focus:** fill and border hand off to ink; focus is the shared 2px green outline at 2px offset.
- **Quiet:** transparent with an ink border and ink text; hovers to an ink fill.
- **Play again:** white with a 1px ink border and the replay icon; hovers to ink fill on hover capable pointers only.

### Tags
- **Style:** flat rectangle, panel fill, hairline border, 2px radius, meta size in ink-2, 2px by 8px padding. Dates inside a tag are mono ("Updated" followed by the month and year).
- **State:** none; tags are not interactive. Never pills.

### Chips (scenario choices)
- **Style:** 44px tall radio labels with a visible 18px native radio in green accent, white fill, hairline border, 4px radius, meta size in ink-2.
- **State:** selected takes panel fill, ink border, ink text at 650; hover darkens the border to ink-3; focus puts the green outline around the whole chip. Toggle buttons inside figures follow the same states via aria-pressed.

### Side panel (meta rail)
- **Corner Style:** 4px.
- **Background:** panel grey with a hairline border.
- **Rows:** label (meta, ink-3) over value (body, ink), rows split by hairlines, 12px row padding. Dates and counts in the value use mono.

### Ledger table
- Ink rule on top, under the header and at the bottom; hairlines between rows; a panel grey header row in meta ink-2; row headers at 650; numeric cells in mono with tabular numerals. Under 640px a stacking ledger hides its header and prints each cell's label above its value.

### Evidence
- A value (mono at section size), a qualifier in ink-2, and a source type label in meta. Public evidence renders value, label and link in green and underlines the label on hover; self-reported evidence renders in ink with an ink-3 label.

### Activity row
- A 112px mono date column in ink-3 beside a 650 title and an ink-2 summary at 68ch, rows split by hairlines; the date stacks above the title on phones.

### Navigation
- **Top bar:** white with a bottom hairline; the breadcrumb (meta, slash separators, current page in ink) on the left and the primary button on the right.
- **Tabs:** plain anchor links in meta ink-2 with a 2px transparent underline; hover shows a hairline underline; current is ink at 650 with an ink underline. On phones the tabs scroll horizontally, full bleed, under a hairline.
- **Phone top bar:** the breadcrumb is replaced by a single home link. On the home page it reads "sudharsana.dev" (the h1 just below carries the name); on case pages and the 404 it shows the full name at meta size, cut with an ellipsis before it can wrap.
- **Case pager:** previous and next entries under an ink rule, a meta label over a 650 title; stacks on phones.
- **Footer:** name, role line and outbound links in meta, each link with the external icon.

### Lineage graph (signature)
A layered graph computed at build time from the case content: columns are the longest path from a source, rows are pulled toward the average of each node's upstream neighbours. It is drawn twice and swapped at 960px: a 1200 unit horizontal drawing whose 17 unit labels read at 17px, and a vertical drawing (max 380px) for narrow screens.
- **Nodes:** white boxes with a 1.5px hairline stroke and ink-2 labels at 500; nodes that open a case are panel grey with an ink-2 stroke, ink labels at 650 and the arrow icon in the corner.
- **Wires:** 1.5px ink-3 with ink-3 arrowheads.
- **Lit state:** hovering or focusing a linked node lights its upstream and downstream path in ink (wires at 2.5px) and dims everything else to 30% opacity, over 180ms with the house ease out.
- **Focus:** only linked nodes take the keyboard; focus draws a 2.5px green ring 5 units outside the box.
- A short meta caption below states where each link comes from.

### Playable figure (signature)
The dashed preview frame widened into a grid: the "Sample data (illustrative)" label, a head (section title, intro, scenario chips, play again), a stage SVG and a notes panel, then a caption.
- **Stage:** SVG 600 units wide, at most 540px on wide screens; primary labels 22 units, secondary text 20 units, nothing larger; colour comes only from token classes, never from SVG attributes or scripts. Anything that moves is a group moved only by the figure runtime.
- **Notes:** panel grey, 4px, 20px padding; one explanation per scenario, the trade off below a hairline in meta.
- **Progressive enhancement:** without script the static explanation shows and the chips and replay are hidden.
- **Motion:** fades of fill, stroke and opacity over 280ms with the house ease out.
- **Phones:** full bleed, so 20 unit text stays above 12px.
- **Forced colors:** chips and replay take a 2px ButtonText border; SVG follows system colours.

### Accessibility rules (all components)
- Focus is always a visible 2px green outline (3px offset by default, 2px on buttons, inset on tabs).
- A skip link appears at the top on focus.
- Reduced motion: smooth scrolling only applies when motion is allowed; the lineage transitions are removed; figures settle immediately with no fades.
- Body text contrast is ink on white; the lightest text rank (ink-3) is reserved for labels and captions.

## Do's and Don'ts

### Do:
- **Do** take every size, space and radius from the tokens: the closed type scale, the 4px module, the three radii.
- **Do** keep green for the primary action and public evidence, and label every number with its source type.
- **Do** set dates, counts, identifiers and paths in the mono cut with tabular numerals.
- **Do** frame any illustrative or sample data in the dashed preview frame with its "Sample data (illustrative)" label.
- **Do** give every interactive element a 44px target and the shared green focus outline.
- **Do** write in sentence case with curly apostrophes, and use commas, colons or parentheses where a dash might go.
- **Do** keep the h1 as the first element of the profile header; no type label above it.

### Don't:
- **Don't** use shadows, glows or offset borders for depth, hover or focus.
- **Don't** round tags into pills or put icons in tiles.
- **Don't** add eyebrows or kickers above headings. The preview frame label, side panel labels and the pager's previous and next labels are data labels in a label and value pair, not eyebrows.
- **Don't** use italic accent words or uppercase tracked labels.
- **Don't** use green inside a figure, or distinguish figure states by colour alone.
- **Don't** add a new type size; the display size belongs to the home headline only.
- **Don't** animate anything outside the lineage lit state and the playable figures, and never without a reduced motion path.
