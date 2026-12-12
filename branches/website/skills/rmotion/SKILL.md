---
name: rmotion
description: Web motion and interactive effects including glass titles that shatter into dust, directional swipe physics, dust holograms, action spirals, dynamic hands, infinite galleries, zero gravity, 3D environments and exploded software stacks. Use for anything that moves on a web page - deciding whether something should animate, building hover/press/entrance/exit/scroll/page-transition animations, springs and gestures, GSAP ScrollTrigger and Lenis scroll experiences, Motion (Framer Motion) in React, Lottie, animated component libraries, finding where motion is missing, auditing or reviewing existing animation code, fixing dropped frames, or naming an effect the user describes loosely. Merges animate, emil-design-eng, charles-ux-animation, apple-design, review-animations, improve-animations, find-animation-opportunities, animation-performance, animation-vocabulary, awwwards-animations, the gsap-* skills, framer-motion, lottie-bodymovin and animated-component-libraries.
---

# rmotion: one motion skill for the web

This skill folds 19 motion skills into one procedure. The rules below are the merged core and settle the places where the sources disagree. When you need exact recipes, library API detail or a full rule catalog, open the matching file under `sources/` (table at the end). Resolve each source's relative links from its own folder.

## Interactive web effects

For particle lettering, directional glass breakup, action spirals, pointer hands, endless galleries, floating objects, camera tours, exploded diagrams and scroll effects, read [Web effects](references/web-effects.md). Use the matching recipe and its browser checks. Keep a readable resting state, keyboard alternatives for actions and a reduced-motion path.

## Pick the mode first

| The user wants to | Mode | Go to |
| --- | --- | --- |
| Add or build a specific animation | **Build** | Steps 1-7 below, then recipes |
| Know where a page or app should animate | **Find** | "Find mode" |
| Check a diff or a component's motion | **Review** | "Review mode" |
| Audit a whole codebase's motion and plan fixes | **Audit** | "Audit mode" |
| Fix jank or dropped frames | **Perf** | "Performance" |
| A cinematic marketing site (scroll story, smooth scroll, custom cursor, page transitions) | **Showcase** | "Showcase sites" plus steps 1-7 |
| Know what an effect is called | **Name it** | `~/.claude/skills/animation-vocabulary/SKILL.md`; lead with the term, quote its glossary line |

Never present motion as a menu of options. Make the call, give the reason in one line, write the code.

## Build: the sequence (run it in order)

### 1. Should it animate at all?

| How often one person sees it | Decision |
| --- | --- |
| 100+ times a day, or triggered from the keyboard (shortcuts, ⌘K, arrow keys, tab switches, focus moves) | **No animation.** The new state shows on the next frame. |
| Tens of times a day (hover, list navigation) | Near-imperceptible or nothing. Press and hover feedback stays at 100-150ms; that's the response itself. |
| Occasional (modal, drawer, popover, toast, form save) | Standard animation within the timing table |
| Rare or first-time (onboarding, first success, a marketing hero) | Delight budget lives here: each move up to 500ms, a whole sequence up to about 2.5s |

Nothing that is already on screen at first paint plays an entrance in an app. (`initial={false}` on `AnimatePresence` around toggles, tabs and icon swaps.) Marketing pages are the exception: a hero entrance and scroll reveals count as the rare tier.

If the request fails this gate, say so and offer the non-motion alternative.

### 2. Name the purpose in one word

Feedback, spatial consistency, state indication, preventing a jarring change, explanation (marketing or onboarding only), or delight (rare tier only). Can't name it, don't build it. Data the user is reading or acting on doesn't move for style.

### 3. Cheapest tool that works

| Need | Tool |
| --- | --- |
| Hover, press, color, class/attribute state toggle | CSS transition |
| Entry on mount, no JS state | CSS `@starting-style` |
| Predetermined motion that must stay smooth while the page loads | CSS animation (off the main thread) |
| Programmatic control at CSS speed | WAAPI `element.animate()` |
| Springs, layout animation, exit animation, gestures | Motion (`motion` package) |
| Scroll-linked timelines, pinning, scrub, complex sequenced timelines | GSAP + ScrollTrigger (`useGSAP` in React) |
| Smooth scroll on a showcase site | Lenis, wired to ScrollTrigger |
| Designer-made vector animation from After Effects | Lottie |
| Shimmer text, marquees, bento reveals and other ready-made effects | Magic UI or React Bits (see `~/.claude/skills/animated-component-libraries`) |

Match the stack the project already uses before adding a library. Don't install a library for a fade. If the task is really a component (toast, drawer, dropdown, command menu), use an accessible library component instead of hand-rolling it.

### 4. Properties

- Animate `transform` and `opacity`. `clip-path` is the sanctioned third. `height` only for accordions.
- Never `scale(0)`. Start at `scale(0.9-0.97)` plus `opacity: 0`.
- Popovers, dropdowns, tooltips and menus scale from their trigger (`transform-origin: var(--transform-origin)` or equivalent). Modals stay centered.
- Prefer percentages in `translate()` (relative to the element itself).
- In Motion, animate the full transform string (`animate={{ transform: "translateX(100px)" }}`) for motion that runs while the page is busy. The `x`/`y`/`scale` shorthands drop frames under load.
- Never drive a child's transform from a CSS variable on its parent.
- Never `transition: all`. Name the properties.

### 5. Easing, duration, or a spring

Easing, in decision order: entering or exiting `ease-out`; moving on screen `ease-in-out`; hover/color `ease`; constant motion `linear`. **Never `ease-in` on UI.** The built-in curves are too weak, so use these tokens (extend the project's tokens if it already has them):

```css
--ease-out: cubic-bezier(0.23, 1, 0.32, 1);      /* UI enter/exit */
--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);  /* on-screen movement */
--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);   /* iOS-like sheet */
```

| Element | Duration |
| --- | --- |
| Press, hover, color | 100-160ms |
| Tooltip, small popover | 125-200ms |
| Dropdown, select | 150-250ms |
| Modal, drawer, sheet, toast | 200-300ms (drawers up to 500ms) |
| Marketing, explanatory | Longer is allowed |

UI stays under 300ms unless there's a stated reason. Put durations, curves and springs in named tokens; a sequence of three or more stages gets a storyboard comment.

Use a **spring** for drags with momentum, anything the user can grab or reverse mid-flight, "alive" elements and pointer-following effects. Start critically damped (`{ type: "spring", duration: 0.5, bounce: 0 }`), keep bounce 0.1-0.3, and save bounce for drag-to-dismiss and playful moments. For gesture work (1:1 tracking, grab offset, velocity hand-off, rubber-banding, momentum projection) follow `~/.claude/skills/apple-design/SKILL.md`.

### 6. Interruption, exits, attention

- Transitions or springs, never keyframes, for anything a user can fire twice in a second (toasts, toggles). Transitions retarget from the current value.
- Gesture motion animates from the live on-screen value and never locks input.
- Exit the way it entered. Asymmetric timing where the user decides: slow deliberate phase (hold-to-confirm 2s linear), snappy system response (200ms ease-out).
- One primary motion at a time; everything else holds still or recedes.
- Stagger (30-80ms per item) only for content that arrives on its own. Content riding in on a moving container arrives with it in one piece.
- Exaggerate only where a moment must register (an error on submit, a first success).
- Response under 400ms: pressed state on the same frame as input; optimistic updates for actions that almost never fail; spinners only after 300ms and held at least 500ms; skeletons past 1s.

### 7. Ship with accessibility

```css
@media (prefers-reduced-motion: reduce) { /* keep opacity/color, drop movement */ }
@media (hover: hover) and (pointer: fine) { .card:hover { transform: translateY(-2px); } }
```

Reduced motion means fewer and gentler, not zero. In GSAP use `gsap.matchMedia()` for both breakpoints and reduced motion. Gate hover motion so touch taps don't fire false hovers.

## Showcase sites (Awwwards-style)

For portfolio, launch and brand sites where motion is the product. Open `~/.claude/skills/awwwards-animations/SKILL.md` and its references; GSAP specifics in `~/.claude/skills/gsap-*`.

- Register GSAP plugins once in a client module; in React always use `useGSAP` (scoped, auto-cleanup). Kill or revert on unmount.
- Lenis + ScrollTrigger must share one clock: `lenis.on('scroll', ScrollTrigger.update)` and drive Lenis from `gsap.ticker`. Disable smooth scroll under reduced motion and keep native keyboard/anchor scrolling working.
- Pin a wrapper and animate its children, never the pinned element itself. Create ScrollTriggers in page order (or set `refreshPriority`) and call `ScrollTrigger.refresh()` after images and fonts load.
- `markers: true` only in development.
- Split-text and kinetic type: keep the real text in the DOM for screen readers (`aria-label` on the parent, split spans `aria-hidden`).
- Custom cursors: only with `(pointer: fine)`, never hide the native cursor on form fields, and keep it in a transform-only rAF loop.
- 60fps on a mid-range phone is the bar, not a fast laptop.

## Find mode

Read-only; propose, don't implement (`~/.claude/skills/find-animation-opportunities`). Every candidate must pass frequency, purpose, speed and function. Expect to reject most. Cap at 5-7 for a whole app, ordered by leverage, each with exact values. Hunt in: pressables with no `:active`, state that teleports (content swaps, list insert/remove, tab content), missing origin awareness, unbridged loading states, and one rare moment worth delight.

## Review mode

Default to flagging; approval is earned (`~/.claude/skills/review-animations`). Measure against: justified motion, frequency fit, responsive easing, sub-300ms UI, correct origin, interruptibility, GPU-only properties, accessibility, asymmetric enter/exit, cohesion with the product's personality.

Flag on sight: `transition: all`, `scale(0)`, `ease-in` on UI, animation on keyboard or 100+/day actions, unexplained UI duration over 300ms, `transform-origin: center` on anchored popovers, keyframes on toasts or toggles, animated layout properties, Motion shorthands under load, parent CSS variable driving child transforms, missing reduced-motion, ungated hover, symmetric timing on press-and-hold, everything entering at once.

Fix in this order of preference: delete, reduce, fix easing, fix origin, make interruptible, move to the GPU, asymmetric timing, polish (blur over crossfades, stagger, `@starting-style`), accessibility and cohesion.

Output findings as one markdown table with `| Before | After | Why |` columns (add severity and location when reviewing a codebase). Never a "Before:/After:" list.

## Audit mode

For a whole codebase (`~/.claude/skills/improve-animations`). Read-only; plans go under `plans/`. Recon first (stack, where motion lives, existing tokens, personality, frequency map), then audit the eight categories in `~/.claude/skills/improve-animations/AUDIT.md`, vet every finding yourself, present one table ordered by leverage, list 2-4 missed opportunities separately, then stop for the user to pick which become plans. Plans are fully self-contained with exact values (template in `PLAN-TEMPLATE.md`).

## Performance

Name the cause before changing code (`~/.claude/skills/animation-performance`). Budget: 16.7ms per frame at 60Hz, 8ms at 120Hz. Symptoms to fixes: stutter, swap layout properties for transform/opacity; choppy shadow, `filter: drop-shadow()` or animate a pseudo-element's opacity; jank only while loading, move to CSS/WAAPI; Motion `x`/`y` dropping frames, full transform string; hand-rolled React animation, write to `ref.current.style`, not state; drag slows as the list grows, stop animating inherited CSS variables; Safari blur lag, keep `blur()` under 20px; 1px shift at start/end, then and only then `will-change: transform`. Never conclude "it's fine" from a fast machine; say what still needs a real-device recording.

## Never ship

`transition: all` · `scale(0)` entrances · `ease-in` on UI · built-in `ease-out` on a deliberate animation · animation on keyboard or 100+/day actions · unexplained UI duration over 300ms · centered origin on anchored popovers · keyframes on rapid triggers · animated width/height/margin/padding/top/left · Motion shorthands under load · ungated hover motion · missing reduced-motion · everything entering at once.

## Output

Write the code. Then, in a few lines: the gate result (tier and purpose, and anything rejected and why); the ingredients (tool, properties, curve, duration or spring); what to feel-check (play at 2-5x duration or step it in the DevTools animation panel, test gestures on a real phone).

## Sources (open for detail)

| Need | File |
| --- | --- |
| Recipes with exact values: button, dropdown, tooltip, modal, drawer, toast, accordion, stagger, hold-to-confirm, tab indicator, scroll reveal, drag-to-dismiss | `~/.claude/skills/animate/RECIPES.md`, `~/.claude/skills/charles-ux-animation/references/recipes.md` |
| Full UX/animation principles, laws of UX, verification checks | `~/.claude/skills/charles-ux-animation/SKILL.md` |
| Polish philosophy and component craft | `~/.claude/skills/emil-design-eng/SKILL.md` |
| Springs, gestures, momentum, interruption | `~/.claude/skills/apple-design/SKILL.md` |
| Review standards catalog | `~/.claude/skills/review-animations/STANDARDS.md` |
| Codebase audit rules and plan template | `~/.claude/skills/improve-animations/AUDIT.md`, `PLAN-TEMPLATE.md` |
| Finding opportunities | `~/.claude/skills/find-animation-opportunities/SKILL.md` |
| Frame budget diagnosis | `~/.claude/skills/animation-performance/SKILL.md` |
| Effect names | `~/.claude/skills/animation-vocabulary/SKILL.md` |
| Awwwards-level React patterns, Lenis, cursors, page transitions, SVG, canvas, p5, physics | `~/.claude/skills/awwwards-animations/` |
| GSAP core, timeline, ScrollTrigger, plugins, React, performance | `~/.claude/skills/gsap-core`, `gsap-timeline`, `gsap-scrolltrigger`, `gsap-plugins`, `gsap-react`, `gsap-performance` |
| Disney's 12 principles in Motion / Lottie | `~/.claude/skills/framer-motion`, `~/.claude/skills/lottie-bodymovin` |
| Ready-made animated components | `~/.claude/skills/animated-component-libraries/` |

## outside skills

paths under `~/.claude/skills/` above are other people's skills, not bundled here because they came without a license. they get read if installed, and if not, the rules in this file are enough on their own. `../../external-sources.json` lists them
