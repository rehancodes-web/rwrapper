---
name: rtypography
description: Combined typography skill for websites. Use when choosing typefaces or font pairings, retiring overused fonts (Inter, Geist, Poppins, Montserrat, Fraunces, Satoshi + Clash Display), setting a type scale or fluid clamp() sizes, line-height, measure and vertical rhythm, variable fonts and OpenType features, loading web fonts fast (self-hosted WOFF2, subsetting, preload, font-display, size-adjust fallbacks to kill CLS), typographic accessibility, font licensing, or improving a page's typographic hierarchy. Merges typography-expert (curiositech/some_claude_skills) and impeccable's typeset playbook.
---

# rtypography: type that was chosen, not defaulted

Typography carries a page's personality. Two sources merged: a deep type catalog and decision guide (typography-expert) and a hands-on hierarchy pass (impeccable typeset).

## 1. Register before font

Name the register the brief calls for before naming any font: warm editorial, industrial/technical, luxury, civic, literary, brutalist, retro-future, quiet Swiss, playful consumer, academic/data-dense. Each has its own families and recommended faces in `sources/typography-expert/SKILL.md` section 1. The subject's world (its signage, packaging, printed matter, era) is where a distinct choice comes from.

## 2. Retire the defaults

If the only reason for a face is "clean and modern", no decision was made. Unless the brief names them, don't reach for: Inter, Roboto, Open Sans, Montserrat, Poppins, Lato, Helvetica, Fraunces, Geist, Söhne, or the free starter pack (Satoshi, General Sans, Clash Display, Cabinet Grotesk, Switzer, Space Grotesk). Alternatives per face are in section 0 of the source (for example Hanken Grotesk, Public Sans, Schibsted Grotesk, Instrument Sans, Mona Sans, Newsreader, Gabarito, Figtree, Commit Mono). Never use a system display face (Impact, Arial Black) as a page's display voice.

## 3. Pairing as logic

- One family is often enough; two only when clearly distinct (contrast in classification, not in weight alone). Three is almost always too many.
- Pair by a shared trait (era, construction, x-height) plus one clear contrast. Match x-heights so mixed lines don't wobble.
- Don't let a single accented headline word (italic or color) stand in for a typographic idea.

## 4. Scale, measure, rhythm

- Pick a modular ratio for the job: 1.125-1.2 for dense UI, 1.25-1.333 for marketing, 1.414-1.618 for editorial display. Generate steps, don't eyeball them.
- Fluid sizes with `clamp()` for display and headings, e.g. `font-size: clamp(2.25rem, 1.6rem + 3.2vw, 4.5rem)`. Display tops out around 6rem.
- Body 16-20px (never below 14px for any prose, caption or meta text), measure 65-75ch (serif slightly longer), line-height ~1.5-1.7 for body, 1.05-1.2 for display, tightening as size grows. Use unitless line-height, rem sizes, no global single line-height.
- Tracking: slightly negative for large display (down to about -0.04em), slightly positive for small caps or all-caps text, zero for body.
- Space above a heading more than below it. `text-wrap: balance` on headings, `pretty` on short paragraphs. Left-align body; don't center long text.
- Weight steps must be visible (e.g. 400 / 600, not 400 / 500 for hierarchy).

## 5. Variable fonts and OpenType

- Prefer one variable WOFF2 over many static weights. Use `opsz` where available, `wght` for hierarchy, `wdth` for tight headlines.
- Turn on what the face offers: `font-variant-numeric: tabular-nums` for prices and tables, `oldstyle-nums` in prose, real small caps (`font-variant-caps`), `font-feature-settings` only when no high-level property exists. Never faux bold or faux italic: load the real styles or set `font-synthesis: none`.

## 6. Loading fast without layout shift

- Self-host WOFF2 (better for speed and privacy than the Google Fonts CSS round trip). Never `@import` fonts. No icon fonts; use inline SVG.
- Subset to the scripts you ship (Latin-only is ~30KB vs 150KB+).
- `font-display: swap` for body, `optional` for decorative faces.
- Preload only the one critical face: `<link rel="preload" as="font" type="font/woff2" href="..." crossorigin>`.
- Kill CLS with a metric-matched fallback (`size-adjust`, `ascent-override`, `descent-override`, `line-gap-override`), or let `next/font`, Fontaine or Capsize generate it.
- Budget: under 100KB total is fast, 100-200KB balanced, 200-400KB rich.

## 7. Accessibility

Body and all small text at least 14px (16px+ preferred), contrast 4.5:1 (3:1 for large text), text resizes to 200% without breaking, no text in images, line-height and spacing survive user overrides (WCAG 1.4.12), no all-caps paragraphs, real headings in order.

## 8. Licensing

Check the license before shipping: OFL and Apache faces are free for web; commercial faces need a web license sized to traffic; desktop licenses don't cover web embedding. Note the license next to the `@font-face`.

## 9. The typeset pass on an existing page

From impeccable typeset (`~/.claude/skills/impeccable-typeset/typeset.md`): inventory every text style in use, collapse near-duplicates into the scale, fix hierarchy so the reading order is obvious in a blurred screenshot, fix measure and line-height, check every breakpoint with the real copy, theme the browser surfaces (selection, underline offset and thickness), then look again.

## Output

State the register, the faces with their roles and licenses, the scale (ratio and the generated steps as tokens), and the loading setup. Then write the tokens and `@font-face` rules.

## Sources

| Need | File |
| --- | --- |
| Registers, catalog by classification, libre fonts, scales, variable fonts, loading, accessibility, OpenType, anti-patterns, licensing | `sources/typography-expert/SKILL.md` |
| Hierarchy pass on existing UI | `~/.claude/skills/impeccable-typeset/typeset.md` |

## outside skills

paths under `~/.claude/skills/` above are other people's skills, not bundled here because they came without a license. they get read if installed, and if not, the rules in this file are enough on their own. `../../external-sources.json` lists them
