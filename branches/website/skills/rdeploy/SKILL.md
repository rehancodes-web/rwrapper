---
name: rdeploy
description: Combined deploy and launch skill for websites. Use when putting a site live or shipping a change to production - choosing hosting (Vercel, Netlify, Cloudflare Pages, a VPS with Docker), environment variables, domains and DNS, HTTPS, CI quality gates in GitHub Actions, preview deployments, health checks, staged rollouts and feature flags, rollback plans, post-deploy canary monitoring, and the launch itself (pre-launch checklist, announcement plan, Product Hunt). Merges deployment-patterns, shipping-and-launch, ci-cd-and-automation, canary-watch and launch.
---

# rdeploy: ship it safely, then tell people

Five skills merged: getting the site live and keeping it healthy (deploy), and getting it noticed (launch).

## 1. Hosting

| Site | Default |
| --- | --- |
| Next.js | Vercel (or Netlify, Cloudflare via OpenNext) |
| Static / Astro / Vite SPA | Cloudflare Pages, Netlify, Vercel |
| Needs a server, DB, long-running jobs | Container on Fly.io, Railway, Render, or a VPS with Docker + reverse proxy |

Domain on a reputable registrar, DNS at the host or Cloudflare, HTTPS automatic, `www`/apex redirect chosen once. Email DNS (SPF, DKIM, DMARC) if the domain sends mail.

## 2. CI quality gate

On every PR: install with the lockfile, typecheck, lint, unit tests, build, e2e smoke on the preview URL (`rwebqa`), Lighthouse CI budgets (`rperformance`), axe checks (`raccessibility`). Merge only when green. Preview deployments per PR, noindexed. Secrets live in the host/CI secret store. Feed CI failures back with the exact log line, not a guess.

## 3. Pre-launch checklist

- Content: no lorem ipsum or placeholders left; legal pages and cookie consent (`rlegal`); 404 and error pages designed.
- Metadata: titles, descriptions, OG images, favicons, manifest (`rmetadata`); `robots.txt` and sitemap; staging noindex removed on production only (`rseo`).
- Quality: anti-slop pass (`rantislop`), accessibility (`raccessibility`), performance budgets met on mobile (`rperformance`), security headers and form protection (`rsecurity`).
- Forms deliver (test submissions arrive), analytics and conversions verified after consent (`ranalytics`).
- Redirects from any old URLs mapped; monitoring and error tracking on (Sentry or the host's); uptime check; backups if there's data.
- Rollback plan written: how to revert (host instant rollback or redeploy previous commit), who decides, what triggers it.

## 4. Release

- Small changes ship continuously; risky ones behind a feature flag or staged rollout.
- Database migrations backward-compatible (expand, migrate, contract).
- Health check endpoint for server apps; zero-downtime deploys.

## 5. After deploy: canary watch

Watch the live URL for the first hour (and after each big change): HTTP status of key pages, console errors, failed requests, Core Web Vitals, error-tracker spikes, form and checkout flows, compared with before the deploy. Regression → roll back first, debug second. Report a short canary summary.

## 6. Launch (getting noticed)

- Readiness gate: is it good enough for the people you'll tell first?
- Owned, rented, borrowed channels (ORB): your list and site; social and communities; partners, press, newsletters, directories.
- Phases: internal → alpha/friends → beta/waitlist → public launch → ongoing launches of new features.
- Product Hunt and launch-day plans, post copy (`rcopy`), assets (OG images, screenshots, a short demo video) in `~/.claude/skills/launch/SKILL.md`.

## Sources

| Need | File |
| --- | --- |
| Deploy strategies, Docker, health checks, rollback, readiness | `~/.claude/skills/deployment-patterns/SKILL.md` |
| Pre-launch checklist, flags, staged rollout, monitoring, rollback plan | `~/.claude/skills/shipping-and-launch/SKILL.md` |
| CI pipelines, GitHub Actions, environments | `~/.claude/skills/ci-cd-and-automation/SKILL.md` |
| Post-deploy regression watching | `~/.claude/skills/canary-watch/SKILL.md` |
| Launch strategy, ORB, Product Hunt | `~/.claude/skills/launch/SKILL.md` |

## outside skills

paths under `~/.claude/skills/` above are other people's skills, not bundled here because they came without a license. they get read if installed, and if not, the rules in this file are enough on their own. `../../external-sources.json` lists them
