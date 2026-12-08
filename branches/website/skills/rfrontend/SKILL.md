---
name: rfrontend
description: Combined frontend engineering skill for building website pages and components - React 18/19 and Next.js App Router patterns, Server vs Client Components, Suspense and error boundaries, state location, data fetching, component composition (compound components, avoiding boolean-prop sprawl), custom hooks, responsive layout, loading and transition states, and design-system adherence. Use when writing or refactoring the actual UI code of a site. Merges frontend-ui-engineering, frontend-patterns, react-patterns and vercel-composition-patterns. Framework-specific build tooling lives in nextjs-turbopack and vite-patterns.
---

# rfrontend: production UI code

Four skills merged. The look comes from `rantislop` + `rdesignsystem`; this skill is how the code is built.

## 1. Match the project first

Read package.json, the framework version, the router, styling approach, component library, lint and test setup. Use what's there; don't introduce a second state library, styling system or component kit. Verify with the project's own commands (typecheck, lint, test, build).

## 2. Choosing a stack for a new site

| Site | Default |
| --- | --- |
| Marketing/content site, mostly static | Astro, or Next.js with static generation |
| Site plus app, auth, dynamic data | Next.js App Router |
| SPA/tool behind login | Vite + React |
| Single landing page, no build wanted | Plain HTML/CSS/JS |

Styling: Tailwind v4 with tokens (`rdesignsystem`) or CSS modules with custom properties. Build tooling details: installed skills `nextjs-turbopack`, `vite-patterns`.

## 3. Components

- Small, single-purpose, named for what they are. Composition over configuration: when a component grows boolean props (`isCompact`, `showIcon`, `hasFooter`), split into compound components (`<Card><Card.Header/>...`) or explicit variants (`~/.claude/skills/vercel-composition-patterns`).
- Semantic HTML first; style only through tokens; all states designed (hover, focus-visible, active, disabled, loading, error, empty).
- No component definitions inside other components; stable keys; props typed with TypeScript.

## 4. React and Next.js

- **Server Components by default**; add `"use client"` only at the leaves that need state, effects, browser APIs or event handlers. Pass serializable props; keep secrets server-side.
- **Data:** fetch on the server close to where it's used, in parallel; stream slow parts with `Suspense`; `error.tsx`/error boundaries around risky regions; `loading.tsx` skeletons sized like the content.
- **Mutations:** Server Actions or route handlers; validate on the server (`form-validation-architect`); optimistic UI with rollback for actions that rarely fail.
- **State location:** URL (filters, tabs, pagination) > server > local component state > context for truly shared UI state > a store only when needed. Derive instead of syncing; no `useEffect` to copy props into state.
- **Hooks discipline:** effects only for synchronizing with external systems; complete dependency arrays; cleanup subscriptions and listeners.
- **Images and fonts:** `next/image` with sizes, `next/font` (`rperformance`, `rtypography`).

## 5. Layout and responsiveness

Mobile-first CSS, fluid type and spacing with `clamp()`, CSS grid for page layout, flex for components, container queries for components used at many widths, `min-width: 0` on flex children with text, `dvh` units for full-height mobile sections, safe-area insets for fixed bars, logical properties (`margin-inline`) for i18n. Test at 1440, 1024, 768, 390.

## 6. Loading and transitions

Skeletons for content past ~1s, spinners only after 300ms, pending states on buttons, `useTransition` for non-urgent updates, no layout shift when content arrives. Motion rules: `rmotion`.

## 7. Done means

Typecheck, lint and build pass; no console errors; it works at four widths and by keyboard (`rwebqa`); components use tokens only; accessibility basics in place (`raccessibility`).

## Sources

| Need | File |
| --- | --- |
| Component architecture, state, design-system adherence, responsive, loading | `~/.claude/skills/frontend-ui-engineering/SKILL.md` |
| React/Next.js component, hook, state, form, error boundary patterns | `~/.claude/skills/frontend-patterns/SKILL.md` |
| React 18/19 hooks, RSC boundaries, Suspense, data fetching matrix | `~/.claude/skills/react-patterns/SKILL.md` |
| Composition rules (compound components, no boolean props) | `~/.claude/skills/vercel-composition-patterns/` |

## outside skills

paths under `~/.claude/skills/` above are other people's skills, not bundled here because they came without a license. they get read if installed, and if not, the rules in this file are enough on their own. `../../external-sources.json` lists them
