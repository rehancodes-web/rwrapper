# rwrapper site brief

## Objective
One landing page that gets Claude Code users with big skill libraries to install rwrapper. The main action is copying the install command. Success: the command is visible without scrolling at every width, every number on the page traces to README.md or docs/BENCHMARKS.md, and a visitor can say what rwrapper does within 5 seconds.

## Audience
Developers who use Claude Code and have installed skill packs (ecc, gsd, openmontage and others), often hundreds or thousands of skills. They know what a skill and a hook are. They arrive from the GitHub repo, npm, or a post. Mostly desktop, some phone.

## Pages
- `index.html`: the landing page. Main action: copy `npx @rehancodes-web/rwrapper install`. Secondary: open the GitHub repo, read the benchmarks.
- `404.html`: a way back to the landing page.

## Content and assets
All from the repo: README numbers, BENCHMARKS, CHANGELOG, real `rwrapper route` output, and the real tree from `~/.claude/rwrapper/graph.json` (the author's library, with 3 private skill names left out). Logo colors from `docs/assets/logo.svg`. No testimonials, customer logos or ratings exist, so none are shown.

## Brand and direction
See DESIGN.md.

## Tech stack
Plain HTML, CSS and JS with no build step (rfrontend: single landing page). Hosting is planned on GitHub Pages from `/site`, which isn't decided yet, so the canonical URL assumes `https://rehancodes-web.github.io/rwrapper/`.

## Requirements
- WCAG 2.2 AA, keyboard path, reduced motion
- No analytics, cookies or forms, so no consent banner or privacy page (rlegal: nothing to consent to)
- CSP meta tag; scripts are external files
- Title, description, canonical, OG/Twitter card with a 1200x630 image, icons, manifest, JSON-LD SoftwareApplication, robots.txt and sitemap.xml
- Under 200KB of fonts; no layout shift from the hero

## Success criteria
- Install command above the fold at 1440, 1024, 768 and 390 wide
- Zero console errors and no horizontal overflow at those widths
- Every interactive element reachable and operable by keyboard

## Out of scope
- Docs site and blog: README and docs/ already cover them
- Pricing: it's free and MIT
- Analytics: nothing to decide with yet, and it would bring a consent banner

## Open questions
- Host and final URL (GitHub Pages assumed)
