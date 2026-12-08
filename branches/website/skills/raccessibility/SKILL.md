---
name: raccessibility
description: Combined web accessibility skill. Use when building or auditing a website or web app for WCAG 2.2 AA - semantic HTML and landmarks, headings, ARIA roles and labels, keyboard navigation and focus management (menus, dialogs, tabs, comboboxes), visible focus, skip links, color contrast, form labels and error messages, alt text, captions, reduced motion, touch target size, zoom and reflow, and screen reader testing, including React and Next.js patterns. Merges accessibility (WCAG 2.2, English edition), frontend-a11y and impeccable's audit playbook.
---

# raccessibility: usable by everyone, checked not assumed

Target **WCAG 2.2 Level AA**. Accessibility ships with each component, not as a later pass. Semantic HTML first; ARIA only when no native element does the job ("no ARIA is better than bad ARIA").

## 1. Structure

- One `h1` per page, headings in order (no skipping levels for size; style with CSS).
- Landmarks: `header`, `nav` (labeled if more than one), `main` (exactly one), `footer`, `aside`. A "Skip to main content" link as the first focusable element.
- `html lang` set; `lang` on passages in another language.
- Page `title` unique and descriptive; on client-side route changes, update the title and move focus to the new page's `h1` (or announce it).
- Lists are `ul`/`ol`, tables have `th` with `scope` and a caption when data is tabular. Never tables for layout.

## 2. Keyboard and focus

- Everything interactive is reachable and operable by keyboard, in a logical order matching the visual order. No positive `tabindex`.
- Buttons are `<button>`, links are `<a href>`. A `div` with `onClick` is a bug.
- **Visible focus** on every focusable element: `:focus-visible` outline at least 2px with 3:1 contrast against its surroundings, never `outline: none` without a replacement. Focus not hidden by sticky headers (WCAG 2.4.11).
- Dialogs: focus moves in on open, is trapped while open, Escape closes, focus returns to the trigger. Use `<dialog>` or a tested library primitive (Radix, React Aria, Base UI, Headless UI).
- Menus, tabs, comboboxes, listboxes follow the WAI-ARIA Authoring Practices keyboard patterns (arrow keys, Home/End, typeahead). Prefer a library primitive over hand-rolling.
- No keyboard traps. Drag interactions have a single-pointer alternative (2.5.7).

## 3. Names, roles, states

- Every control has an accessible name: visible `<label for>`, `aria-label` for icon-only buttons, `aria-labelledby` when a visible label exists elsewhere. The visible label text is contained in the accessible name (2.5.3).
- States are exposed: `aria-expanded`, `aria-pressed`, `aria-selected`, `aria-current="page"` in nav, `aria-invalid` on fields with errors, `aria-busy` while loading.
- Dynamic updates announced with a polite live region (`role="status"`); errors that need attention with `role="alert"` sparingly.
- Decorative icons and images `aria-hidden="true"` / `alt=""`.

## 4. Visual

- Contrast: text 4.5:1, large text (24px, or 18.66px bold) 3:1, UI components and graphical objects 3:1 (1.4.11). Check every theme including dark mode and hover/disabled states.
- Color is never the only signal (errors get an icon and text, links in text get an underline).
- Text resizes to 200% and the page reflows at 320 CSS px wide without horizontal scrolling (1.4.10). Text spacing overrides don't break layout (1.4.12).
- Touch/pointer targets at least 24x24px (2.5.8 AA), 44x44px preferred.
- `prefers-reduced-motion` respected (gentler motion, not none); no flashing more than 3 times a second; auto-playing motion over 5s has a pause control.

## 5. Forms

- Every input has a persistent visible label (placeholders aren't labels). Group related inputs with `fieldset`/`legend`.
- Required fields marked in text, not only with color or `*` alone; `autocomplete` tokens on personal data fields (1.3.5).
- Errors: describe the problem and the fix, tie them to the field with `aria-describedby`, set `aria-invalid`, and on submit move focus to an error summary or the first invalid field. Don't clear the user's input.
- Don't make people re-enter information already given in the same flow (3.3.7); no cognitive tests for login without an alternative (3.3.8). Detailed form patterns: `form-validation-architect`.

## 6. Media and images

- Meaningful images: `alt` describing purpose, not "image of". Complex charts get a text summary or data table.
- Video: captions; audio-only content: transcript; audio description when visuals carry meaning. No autoplay with sound.

## 7. React and Next.js specifics

- Use `next/link` and native elements; set `lang` in the root layout; manage focus on route change in SPAs; use `useId` for label/description ids; keep `eslint-plugin-jsx-a11y` on. Patterns in `~/.claude/skills/frontend-a11y/SKILL.md`.

## 8. Test

1. Automated: axe (DevTools extension, `@axe-core/playwright` in e2e tests, or Lighthouse). Catches roughly a third of issues; zero violations is the floor, not proof.
2. Keyboard only: complete every key flow without a mouse.
3. Screen reader: VoiceOver (Safari, macOS/iOS) or NVDA (Firefox/Chrome, Windows) through the main flows; check headings and landmarks lists.
4. Zoom to 200% and a 320px-wide viewport.
5. Contrast checker on every text/background pair and every state.

Report findings as: WCAG criterion, severity (blocker, serious, moderate), location, what fails, fix.

## Sources

| Need | File |
| --- | --- |
| WCAG 2.2 AA design, implementation and audit across web and native | `~/.claude/skills/accessibility/SKILL.md` |
| React/Next.js accessibility patterns | `~/.claude/skills/frontend-a11y/SKILL.md` |
| Technical audit playbook (a11y, perf, responsive) | `~/.claude/skills/impeccable-audit/audit.md` |

## outside skills

paths under `~/.claude/skills/` above are other people's skills, not bundled here because they came without a license. they get read if installed, and if not, the rules in this file are enough on their own. `../../external-sources.json` lists them
