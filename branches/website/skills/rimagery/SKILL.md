---
name: rimagery
description: Combined website imagery skill. Use when a site needs images - deciding between real photography, licensed stock, illustration, product UI screenshots or AI generation; writing image-generation prompts (FLUX and other models: structure, hex colors, typography in images, multi-reference editing); hero, section and blog images; consistent art direction across a site; and preparing images for the web (formats, sizes, compression, alt text). Merges image and flux-best-practices. OG and favicon files go to rmetadata.
---

# rimagery: real-looking, on-brand, fast images

Two skills merged. Images often decide whether a site looks real or generated.

## 1. Choose the approach

| Need | Best source |
| --- | --- |
| A real place, team, product the client has | The client's photos (ask first), or a shoot |
| A physical product with no photos | Licensed stock of the same kind of thing, clearly listed as stand-ins |
| Software | Its real UI as screenshots or live HTML, never a generic dashboard |
| Concepts, editorial heroes, textures, backgrounds | AI generation or illustration in one consistent style |
| Icons | One real icon library (Lucide, Phosphor, Tabler) or real brand icons, never emoji |

Never present AI images as real people, real customers, real premises or real product results. No fake team photos or testimonials.

## 2. Art direction

Write it once (in `brand/direction.md`): subject matter, lighting, palette (hex), lens/framing, texture, what to avoid. Every image follows it, so the set looks like one shoot. No captions under images on marketing pages; credits in one footer line.

## 3. Prompting (FLUX and similar)

- Structure: subject → action/pose → setting → composition and framing → lighting → style/medium → color palette with hex values → mood. Specific nouns beat adjectives.
- Put any text that must appear in quotes, keep it short, specify font style and placement; check spelling in the output.
- Use reference images for consistency (multi-reference editing) and keep a seed log.
- Generate several, pick, then edit (inpaint/outpaint) rather than re-rolling endlessly.
- Avoid the AI look: overly smooth skin, symmetrical centered compositions, generic bokeh, purple-blue glow, plastic 3D blobs.
- Full rules and structured JSON prompting: `~/.claude/skills/flux-best-practices/`. API integration (async polling, webhooks): installed skill `bfl-api`. Generation tools in this setup: the installed media-generation connectors when the user wants them used.

## 4. Web preparation

- Export at the largest displayed size x2, then serve responsive `srcset` sizes; AVIF/WebP with fallback.
- Compress (hero under ~200KB, others under ~100KB where possible), strip metadata, explicit `width`/`height` or `aspect-ratio`.
- Hero: `fetchpriority="high"`, not lazy; everything below the fold lazy-loaded.
- Alt text describes purpose; decorative images `alt=""`.
- Inset 1px neutral outline so photos don't bleed into the background (`rantislop`).

## Sources

| Need | File |
| --- | --- |
| Choosing approach, marketing image workflows, optimization, common mistakes | `~/.claude/skills/image/SKILL.md` |
| FLUX prompting rules and examples | `~/.claude/skills/flux-best-practices/` |

## outside skills

paths under `~/.claude/skills/` above are other people's skills, not bundled here because they came without a license. they get read if installed, and if not, the rules in this file are enough on their own. `../../external-sources.json` lists them
