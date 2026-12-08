---
name: rmetadata
description: Combined page-metadata and web-asset skill. Use when adding, generating or auditing a site's head tags and share assets - page titles, meta descriptions, canonical URLs, robots meta, Open Graph and Twitter/X cards, social preview (OG) images, favicons, favicon.ico, apple-touch-icon, PWA app icons, web app manifest, theme-color, JSON-LD defaults, html lang and hreflang alternates. Also when a shared link shows the wrong title, no image, or a blank tab icon. Merges fixing-metadata (popey/claude-code-skills) and web-asset-generator (alonw0).
---

# rmetadata: what the tab, the search result and the shared link show

Two skills merged: an audit rulebook (fixing-metadata) and an asset generator (web-asset-generator). Search-ranking strategy lives in `rseo`; this skill owns the tags and files themselves.

## 1. Define metadata in one place

- One source of truth per page: the framework's metadata API (Next.js `metadata`/`generateMetadata`, Nuxt `useHead`, Astro layout props, SvelteKit `<svelte:head>`), or one shared `<Seo>` component. Never two competing systems.
- Site-wide defaults in the root layout (site name, default description, default OG image, icons, theme-color); pages override.
- Deterministic and escaped: no random values, sanitize any user-generated strings.
- Follow the project's existing pattern; don't migrate SEO libraries unless asked. Keep diffs scoped to metadata.

## 2. The minimum every public page ships

```html
<html lang="en">
<title>Page name | Site</title>
<meta name="description" content="Plain-text reason to click, ~150 characters.">
<link rel="canonical" href="https://example.com/page">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Site">
<meta property="og:title" content="Page name">
<meta property="og:description" content="...">
<meta property="og:url" content="https://example.com/page">
<meta property="og:image" content="https://example.com/og/page.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="What the image shows">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<meta name="theme-color" content="#hex-from-the-palette">
```

Rules that matter most:
- **No duplicates** of title, description, canonical or robots in the rendered HTML (check the built output, not the source).
- **Title, description, canonical and `og:url` agree.** `og:url` equals the canonical.
- **OG and Twitter images use absolute URLs**, 1200x630 (1.91:1), under ~5MB, PNG or JPG, with text kept inside a safe central area. `twitter:card` is `summary_large_image` by default.
- **`og:type`**: `website` for most pages, `article` for posts (add `article:published_time`).
- **Previews and staging** carry `noindex`.
- **`html lang`** always; `og:locale` and `hreflang` only when localized pages really exist.
- **JSON-LD** only for content that's really on the page (details in `rseo`).

## 3. Icons and manifest

| File | Size | Purpose |
| --- | --- | --- |
| `favicon.ico` | 32x32 (multi-size 16/32/48 ok) | Legacy browsers, `/favicon.ico` requests |
| `icon.svg` | vector | Modern browsers; can include a `prefers-color-scheme` dark variant |
| `apple-touch-icon.png` | 180x180, no transparency | iOS home screen |
| `icon-192.png`, `icon-512.png` | 192, 512 | Manifest; add a `maskable` 512 with safe padding |

The manifest has `name`, `short_name`, `icons`, `start_url`, `display`, `theme_color`, `background_color`. Set `theme-color` deliberately from the palette (per color scheme if the site has dark mode). Icons are stable, cacheable paths.

## 4. Generating the assets

Ask (with AskUserQuestion) only what's missing: which assets (favicons, app icons, social images, or all), the source (logo file, emoji, text, logo + text), and for text images the colors.

- **Preferred for a designed site:** build the OG image from the site's own design system, the same way pages are built. Next.js `opengraph-image.tsx` / `@vercel/og` (Satori), or an HTML template rendered at 1200x630 and screenshotted with Playwright. One per page type (home, post, product) with the real title.
- **Quick generation from a logo, emoji or text:** the bundled Python scripts. They need Python 3 and Pillow (optional `pilmoji` and `emoji<2.0.0` for emoji). Check with `python sources/web-asset-generator/scripts/check_dependencies.py`, then:
  - favicons and app icons: `sources/web-asset-generator/scripts/generate_favicons.py`
  - social images: `sources/web-asset-generator/scripts/generate_og_images.py`
  Read `sources/web-asset-generator/SKILL.md` for arguments, platform sizes and the HTML it emits. If Python isn't installed, say so and use the HTML-screenshot route instead; don't install packages without the user's OK.
- Platform sizes and specs: `sources/web-asset-generator/references/specifications.md`.

## 5. Verify

1. Read the built HTML head of each page type and check for duplicates and disagreements.
2. Open each icon and OG image URL directly; confirm 200 and the right size.
3. Social cards only verify on a real public URL, not localhost: use the platform debuggers (Facebook Sharing Debugger, LinkedIn Post Inspector, X card preview via a draft post) after deploy, and re-scrape after changes.
4. Validate the manifest in Chrome DevTools (Application tab) and check the tab icon in light and dark browser themes.

## Audit report format

Prioritized table: priority (correctness and duplication, then title/description, canonical/indexing, social cards, icons/manifest, structured data, locale), page, problem, evidence (tag and value), fix. Fix critical issues first and keep the diff to metadata only.

## Sources

| Need | File |
| --- | --- |
| Full audit rules by priority | `sources/fixing-metadata/SKILL.md` |
| Generator workflow, question patterns, script usage | `sources/web-asset-generator/SKILL.md`, `CLAUDE.md` |
| Platform image and icon specs | `sources/web-asset-generator/references/specifications.md` |
