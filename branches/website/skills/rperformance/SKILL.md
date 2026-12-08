---
name: rperformance
description: Combined web performance skill. Use when a website or web app needs to load or respond faster, or when Core Web Vitals (LCP, INP, CLS) or Lighthouse scores are poor - image and font optimization, render-blocking resources, JavaScript bundle size and code splitting, third-party scripts, caching and CDN headers, React and Next.js rendering performance (waterfalls, Server Components, Suspense, re-renders, memoization), and measuring with field and lab data. Merges performance-optimization, react-performance, vercel-react-best-practices (57 rules) and impeccable's optimize playbook. Animation frame drops go to rmotion.
---

# rperformance: fast on a mid-range phone

Four sources merged. **Measure first, fix the biggest cause, measure again.** Never optimize on a hunch, and never judge from a fast laptop on fast Wi-Fi.

## Targets

Core Web Vitals at the 75th percentile, mobile: **LCP ≤ 2.5s, INP ≤ 200ms, CLS ≤ 0.1**. Budgets to hold for a marketing site: JS under ~170KB compressed on the critical path, total page weight under ~1.5MB, fonts under ~100-200KB, LCP image under ~200KB.

## 1. Measure

- Field data first: CrUX / PageSpeed Insights / Search Console, or `web-vitals` reporting to analytics.
- Lab: Lighthouse and the DevTools Performance panel with 4x CPU throttling and Slow 4G. Find the LCP element, the long tasks, the layout shifts.
- Bundle: `next build` output, `@next/bundle-analyzer`, `vite-bundle-visualizer` or `source-map-explorer`.

## 2. Priority order (Vercel's ranking, highest impact first)

1. **Eliminate waterfalls.** Start independent work in parallel (`Promise.all`), start promises early and await late, fetch in parallel in nested Server Components, use Suspense boundaries to stream instead of blocking the whole page.
2. **Bundle size.** No barrel-file imports of big libraries (import the exact path, or use `optimizePackageImports`); `next/dynamic` / `import()` for heavy below-the-fold or interaction-only components; load conditional code only when needed; defer third-party scripts until after hydration or interaction; preload what the next interaction needs.
3. **Server-side.** Cache with `React.cache` per request and LRU across requests where safe; hoist static I/O out of handlers; don't serialize more props than the client uses; use `after()` for non-blocking work.
4. **Client data.** Dedupe requests (SWR/React Query), passive event listeners, versioned localStorage schemas.
5. **Re-renders.** Derive state instead of syncing it in effects; functional `setState`; lazy state init; move work from effects to event handlers; `useTransition`/`useDeferredValue` for expensive updates; memo only where measured; never define components inside components.
6. **Rendering.** `content-visibility: auto` for long off-screen sections; hoist static JSX; avoid hydration flicker; resource hints; `defer`/`async` scripts correctly.
7. **JS micro-optimizations** last (Set/Map lookups, early exits, combined iterations).

Each rule has a bad/good example in `~/.claude/skills/vercel-react-best-practices/rules/`.

## 3. LCP

- The LCP element (usually the hero image or headline) is in the server HTML, not injected by JS.
- Hero image: modern format (AVIF/WebP), correct size via `srcset`/`sizes`, `fetchpriority="high"`, never `loading="lazy"`; preload it if it's a CSS background. In Next.js use `next/image` with `priority`.
- Cut render-blocking CSS and JS in `<head>`; inline critical CSS for static sites; `preconnect` to required origins only.
- Fonts: self-hosted WOFF2, preload the one critical face, `font-display: swap` (details in `rtypography`).
- Server: fast TTFB through static generation or edge caching; compress with Brotli.

## 4. INP

- Break long tasks (over 50ms): yield with `scheduler.yield()` or `setTimeout`, move heavy work off the main thread (Web Worker), debounce input handlers.
- Keep hydration small: fewer client components, islands where the framework supports them.
- Show feedback on the same frame as the input, then do the work.
- Audit third-party scripts (chat widgets, tag managers, A/B tools); load them late or on interaction, remove what isn't used.

## 5. CLS

- Explicit `width`/`height` or `aspect-ratio` on images, video, iframes and ad slots.
- Reserve space for anything injected (banners, consent bar, embeds); consent banners overlay instead of pushing content.
- Font fallback metrics matched (`size-adjust`) so the swap doesn't reflow.
- Animate with `transform`, not layout properties (see `rmotion`).

## 6. Images and media

Responsive `srcset`, AVIF/WebP with fallback, lazy-load below the fold, compress (target under ~100-200KB for large photos), SVG for icons and logos (optimized with SVGO), video with `preload="none"` and a poster, or a lightweight facade for YouTube embeds.

## 7. Caching and delivery

Hashed static assets with `Cache-Control: public, max-age=31536000, immutable`; HTML with short cache or `stale-while-revalidate`; CDN in front; HTTP/2 or 3; Brotli. In Next.js choose static, ISR or dynamic per route on purpose.

## 8. Report

For each fix: the metric it targets, the measured cause (evidence: trace, waterfall, bundle chart), the change, and before/after numbers. Say which numbers are lab and which are field, and what still needs a real-device check.

## Sources

| Need | File |
| --- | --- |
| 57 prioritized React/Next.js rules with examples | `~/.claude/skills/vercel-react-best-practices/` (start at `SKILL.md`, full doc `AGENTS.md`) |
| React/Next.js performance patterns | `~/.claude/skills/react-performance/SKILL.md` |
| Full-stack optimization workflow and patterns | `~/.claude/skills/performance-optimization/` |
| UI performance diagnosis playbook | `~/.claude/skills/impeccable-optimize/optimize.md` |
| Animation jank | `rmotion` (Performance section) |

## outside skills

paths under `~/.claude/skills/` above are other people's skills, not bundled here because they came without a license. they get read if installed, and if not, the rules in this file are enough on their own. `../../external-sources.json` lists them
