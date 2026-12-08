---
name: rdesignsystem
description: Combined design-system skill for websites. Use when setting up or extending design tokens (color, type, spacing, radius, shadow, motion), theming and dark mode, Tailwind CSS v4 @theme configuration, a component library on shadcn/ui and Radix, a portable visual-style.md or DESIGN.md, applying a preset theme, or picking the right UI library for a component (dialogs, toasts, command menus, date pickers, charts, carousels). Merges design-system, tailwind-design-system, visual-style, theme-factory and pick-ui-library; ui-styling and ui-ux-pro-max stay installed and are called by name.
---

# rdesignsystem: one system, not a pile of styles

Five skills merged; two big ones (`ui-styling` for shadcn/Tailwind/canvas visuals, `ui-ux-pro-max` for its searchable style, palette and font databases) stay installed and are invoked by name when needed.

## 1. Start from the direction

Tokens encode decisions already made in `rbrand` (direction) and `rtypography` (type). Don't invent a palette here. If the project already has tokens, extend them; never add a parallel system.

## 2. Token architecture

Three layers:
1. **Primitives:** raw values (`--color-sand-100`, `--space-4`, `--radius-2`).
2. **Semantic:** purpose (`--color-bg`, `--color-surface`, `--color-text`, `--color-text-muted`, `--color-accent`, `--color-border`, `--color-danger`, `--focus-ring`).
3. **Component** (only when needed): `--button-bg`, `--card-radius`.

Components use semantic tokens only. Cover: color (with on-colors and states), type scale and families, spacing scale (4px base), radius (a small set with a reason per size, concentric for nested surfaces), shadow/elevation (2-4 levels, soft and offset), motion (durations and easing from `rmotion`), z-index, breakpoints, container widths.

## 3. Color

- 4-6 core colors from the direction, then generate tints and shades. Prefer OKLCH for even steps.
- Check every text/background pair: 4.5:1 body, 3:1 large text and UI parts (`raccessibility`).
- Dark mode is its own palette, not an inversion: lower-chroma surfaces, raised surfaces lighter, avoid pure #000 on pure #fff extremes, re-check contrast. Switch with `prefers-color-scheme` plus a user toggle stored in localStorage, applied before paint to avoid a flash.
- Theme browser surfaces too: `::selection`, `caret-color`, `accent-color`, scrollbars, `theme-color` meta.

## 4. Tailwind CSS v4

CSS-first config: tokens in `@theme` in your main CSS file, not `tailwind.config.js`.

```css
@import "tailwindcss";
@theme {
  --color-bg: oklch(98% 0.01 85);
  --color-text: oklch(22% 0.02 60);
  --color-accent: oklch(62% 0.17 35);
  --font-display: "Your Display", serif;
  --font-sans: "Your Sans", sans-serif;
  --radius-card: 14px;
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
}
@custom-variant dark (&:where(.dark, .dark *));
```

Use `cva` for variants, `cn()` (clsx + tailwind-merge) for class merging, container queries for components that live in different widths. Migration from v3 and advanced patterns: `~/.claude/skills/tailwind-design-system/SKILL.md`.

## 5. Components

- Start from accessible primitives: shadcn/ui on Radix or Base UI, React Aria. Restyle them with your tokens so they don't look like default shadcn.
- Every component defines: anatomy, variants, sizes, all states (default, hover, active, focus-visible, disabled, loading, error, empty), responsive behavior, and its a11y contract.
- **Pick the library, don't hand-roll** complex widgets (`~/.claude/skills/pick-ui-library`): toasts (Sonner), command menu (cmdk), dialogs/drawers (Radix, Vaul), date pickers, comboboxes, carousels (Embla), charts, virtualization, drag and drop, OTP inputs, number formatting.

## 6. Document it

Write `DESIGN.md` (or `visual-style.md` via `~/.claude/skills/visual-style`) with the direction summary, tokens, type scale, component inventory and do/don't rules, so later work (and other agents) stay inside the system. Preset themes for quick artifacts: `sources/theme-factory` (10 themes, or generate one).

## 7. Check

No hard-coded colors or sizes in components (grep for hex and px outside tokens); one radius scale used with intent; contrast passes in both themes; all states exist; the system still passes the anti-slop check (`rantislop`).

## Sources

| Need | File |
| --- | --- |
| Production design system with a11y, responsiveness, theming, tokens | `~/.claude/skills/design-system/SKILL.md` |
| Tailwind v4 tokens, cva, dark mode, migration | `~/.claude/skills/tailwind-design-system/SKILL.md` |
| Portable visual-style.md create/extract/apply | `~/.claude/skills/visual-style/` |
| Preset themes | `sources/theme-factory/` |
| Which library for which widget | `~/.claude/skills/pick-ui-library/SKILL.md` |
| shadcn/ui + Tailwind implementation, canvas visuals | installed skill `ui-styling` |
| Searchable styles, palettes, font pairings, UX rules | installed skill `ui-ux-pro-max` |

## outside skills

paths under `~/.claude/skills/` above are other people's skills, not bundled here because they came without a license. they get read if installed, and if not, the rules in this file are enough on their own. `../../external-sources.json` lists them
