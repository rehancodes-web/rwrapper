---
name: rantislop
description: Combined anti-slop design skill. Use when building, restyling, polishing or reviewing any website or web UI so it doesn't look generic, templated or AI-made - picking a distinct visual direction, writing the design plan, killing default tells (cream-and-terracotta, acid-green-on-black, SaaS card kits, eyebrow labels, gradient text, 01/02/03 markers, fade-up on every section), running the craft floor (contrast, spacing, type measure, states, browser surfaces), polish details (concentric radius, optical alignment, tabular numbers, text-wrap, hit areas), worst-case data stress tests, Dieter Rams audits and Vercel Web Interface Guidelines reviews. Also when the user says a page looks generic, bland, cheap, cluttered or "AI". Merges frontend-design, impeccable, taste-skill (design-taste-frontend), make-interfaces-feel-better, emil-design-eng, design-is, break-ui and web-design-guidelines.
---

# rantislop: make it look made, not generated

Eight skills in one procedure. The merged rules are below; detail lives in `sources/`. Two of the source skills are full toolchains that stay installed on their own and are called by name, not copied:

- **`impeccable`** (Skill tool): live browser variant mode, the design detector hook, `critique`/`audit`/`polish` commands with scoring, PRODUCT.md/DESIGN.md capture. Reference playbooks for the commands that matter here are copied in `sources/impeccable-excerpts/`.
- **`taste-skill`** (Skill name `design-taste-frontend`): builds whole company websites with its starter system, photo search, real icons, dealt hero and moments, copy-lint and a real-browser finish gate. Use it when the job is "build the full marketing site from a brief" and the user is happy with its house style. Its house rules (no image captions, one section per screen, equal edges, no shader effects on non-tech businesses) are good defaults even when you don't run its tooling.

## When the brief already says what it wants

**The brief wins.** A pinned palette, font, era, material or reference site is followed exactly, even when it's on the tells list below. The tells list is about what you reach for when an axis is free. Redirecting a clear brief toward your own taste is a failure.

Refinement keeps the existing identity, copy and behavior. A redesign keeps the product truth and content but treats the old look as an anti-reference. Never split the difference by polishing a look you were asked to replace.

## 1. Name the subject, the mode and the job

Before any design: one concrete subject (what is sold or explained), the audience, and the page's primary job. If the brief doesn't say, propose them and confirm. Then pick the mode (from impeccable):

| Mode | Visitor success | Ambition shows as |
| --- | --- | --- |
| Persuade (landing, marketing, pricing) | Decides and acts | Bold, distinct point of view |
| Operate (app UI, dashboard, settings) | Completes a task | Precision, restraint, known patterns |
| Read (docs, articles, changelog) | Understands | Structure, then a reading experience worth staying in |
| Experience (portfolio, gallery, showcase) | Is inside the work | The work leads; the interface recedes |

The kind of business also decides a lot (from taste-skill): a cafe, bakery, shop or clinic gets real photographs, flat color, type and quiet hover; shader effects, WebGL scenes, glowing grounds and animated diagrams are for tech, AI, dev tools, gaming, fintech and hardware only.

## 2. Write the design plan, then attack it

Two passes (frontend-design):

1. **Plan** a compact token system: 4-6 named hex colors; one or two typefaces with roles (two only if clearly distinct); a layout concept in one-sentence prose plus ASCII wireframes, with alignment decided; three or four principles that make this page specific.
2. **Attack the plan.** For each part ask: would I have produced this for any similar brief? If yes, change it and say what changed and why. Only then write code.

The usual AI-design clusters to avoid when the axis is free:

1. Warm cream background (~#F4F1EA) + high-contrast serif + terracotta/clay accent (~#D97757).
2. Near-black background + one acid-green or vermilion accent.
3. Broadsheet layout: hairline rules, zero radius, dense newspaper columns.
4. SaaS card kit: identical rounded cards, one radius everywhere, the same soft grey shadow, gradient washes.
5. Template chrome: tracked ALL-CAPS eyebrows over every heading, `A · B · C` meta strings, `WORD — fragment` labels, #0B0B0B standing in for black, monospace data labels as costume, `→` appended to every link and button.

## 3. Banned and refused

**Bans (no brief earns them back):**
- Eyebrow/kicker labels above headings. Delete the label; the heading carries itself.
- Captions under images (credits go in one footer line).

**Refuse unless the brief asks for it:**
- Same-size icon + heading + text cards as the page structure. Nested cards are always wrong.
- The hero-metric template (big number, small label, supporting stats, accent).
- Numbered markers 01/02/03 when the content isn't a real sequence.
- Accenting one word of a headline in italic, bold or color. All-caps labels. Gradient text.
- Glass and blur as decoration. Colored `border-left`/`border-right` over 1px on cards and callouts. Hard offset shadows outside a real neobrutalist world.
- Sparklines, progress rings and soft rounded rectangles standing in for content.
- Monospace as a "technical" costume. A system display face (Impact, Arial Black) as the display voice; source and self-host a real face.
- Emoji or Unicode glyphs as icons. Use one real icon library, one stroke weight; real brand icons for real products.
- Fade-and-slide-up on every section and hover transitions on every card. One orchestrated moment beats scattered effects (motion rules: `rmotion`).
- A modal for a task that needs no interruption.
- Light or dark picked by category instead of by the use scene.

Spend boldness in one place. Let one element be the memorable thing and keep the rest quiet. Before leaving the house, remove one accessory.

## 4. Build to the craft floor (verify on the render)

Check these on the rendered page, batched in one look per pass, at 1440, 1024, 768 and 390 wide:

- **Contrast:** body and placeholder text at least 4.5:1, large text 3:1. On colored surfaces tint secondary text from the hue; never plain grey.
- **Spacing:** tight groups, generous separation, more space above a heading than below it. Equal left and right content edges.
- **Type:** body measure 65-75ch, display max ~6rem, tracking no tighter than -0.04em, `text-wrap: balance` on headings, `text-wrap: pretty` on short body text, clear scale and weight steps, real copy at every breakpoint with nothing overflowing. (Detail: `rtypography`.)
- **Depth:** shadows have an offset and soft blur, layered and transparent; borders for separation and focus. Neutral 1px inset outline on images (`outline: 1px solid rgb(0 0 0 / .1); outline-offset: -1px`, white alpha in dark mode).
- **Details:** concentric radius (outer = inner + padding), optically centered icons (play triangles, arrows), `tabular-nums` on prices, counters and tables, hit areas at least 40px (44px where possible), `-webkit-font-smoothing: antialiased` at the root.
- **States:** hover, press (`scale(0.96-0.97)`), focus-visible, disabled, loading, error, empty, all designed.
- **Browser surfaces:** theme `::selection`, the caret (`caret-color`), scrollbars, focus rings, link underline offset and thickness. The cheapest sign a page was built, not assembled.
- **Copy:** the product's own words; buttons name their action ("Save changes", not "Submit"); errors say what went wrong and how to fix it. (Detail: `rcopy`.)
- **Coverage:** every brief requirement is on the page and findable in seconds. Every visual renders; no empty frames.
- **CSS hygiene:** watch selector specificity so section and component spacing don't cancel each other.

## 5. Stress it with real worst-case data

From break-ui: feed the UI the realistic worst case through the same boundary the demo data uses (fixture, props, API stub), never by editing markup. Long but real names (Aleksandra Wiśniewska-Kowalczyk), long emails, one-letter names, missing avatars, counts of 0, 1 and 1,284, empty lists, translated badges, the longest value the schema allows. Put demo and worst-case data behind a dev-only toggle, report every break with a proposed fix, and stop before fixing design decisions (truncate or wrap?).

## 6. Review and audit modes

- **Quick polish review:** one `| Before | After | Why |` table, one row per change, file paths when not obvious. Omit what you checked and left alone.
- **Guidelines review:** fetch `https://raw.githubusercontent.com/vercel-labs/web-interface-guidelines/main/command.md` fresh, check the files against every rule, report terse `file:line` findings (`~/.claude/skills/web-design-guidelines`).
- **Design audit with a verdict:** score Dieter Rams' ten principles 0-3 with cited evidence each, then a NEW / REFINE / REDESIGN verdict and a ready-to-run plan prompt (`~/.claude/skills/design-is`).
- **Scored critique, technical audit, final polish:** follow `sources/impeccable-excerpts/critique-rubric.md`, `audit.md`, `polish.md`, or invoke the installed `impeccable` skill for its detector and live browser.
- **Too loud / too bland / too busy:** `quieter.md`, `bolder.md`, `distill.md` in `sources/impeccable-excerpts/`.

## 7. Finish gate

Done only when: the plan was attacked and revised; no ban or unearned default remains; craft floor checks pass at all four widths in a real browser screenshot; worst-case data doesn't break it; reduced motion and keyboard focus work; and you looked once more and removed one thing.

## Sources

| Need | File |
| --- | --- |
| Studio-grade direction, AI clusters, writing in design | `sources/frontend-design/SKILL.md` |
| Craft floor and refusals (full) | `sources/impeccable-excerpts/craft-floor.md` |
| Critique scoring, audit, polish, harden, typeset, layout, colorize, quieter, bolder, distill | `sources/impeccable-excerpts/*.md` |
| Polish details catalog | `~/.claude/skills/make-interfaces-feel-better/SKILL.md` |
| Design-engineering philosophy and review table format | `~/.claude/skills/emil-design-eng/SKILL.md` |
| Worst-case data catalog and toggle workflow | `~/.claude/skills/break-ui/` |
| Dieter Rams audit with subagent evidence contract | `~/.claude/skills/design-is/SKILL.md` |
| Vercel Web Interface Guidelines review | `~/.claude/skills/web-design-guidelines/SKILL.md` |
| Full website build system with tooling | installed skill `taste-skill` (`design-taste-frontend`) |
| Detector, live variants, design-system capture | installed skill `impeccable` |

## outside skills

paths under `~/.claude/skills/` above are other people's skills, not bundled here because they came without a license. they get read if installed, and if not, the rules in this file are enough on their own. `../../external-sources.json` lists them
