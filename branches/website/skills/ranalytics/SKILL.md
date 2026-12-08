---
name: ranalytics
description: Combined website analytics and conversion-tracking skill. Use when setting up or auditing what a site measures - tracking plans, event naming, GA4, Google Tag Manager, privacy-friendly analytics (Plausible, Fathom, Umami, PostHog), UTM conventions, key events and funnels, and sending conversions to Google Ads, Meta, LinkedIn and TikTok (pixels, Conversions API, enhanced conversions, deduplication), plus debugging missing or doubled conversions. Merges analytics and conversion-tracking.
---

# ranalytics: measure what decides things

Two skills merged. Measure the few things that answer real questions; respect consent (`rlegal`).

## 1. The key distinction

**Analytics** tells you what people do on the site (to improve it). **Conversion tracking** tells ad platforms which clicks became customers (to optimize spend). Different tools, different consent categories, different accuracy needs. Decide which ones the site needs; many small sites need only privacy-friendly analytics.

## 2. Pick the tool

| Need | Tool |
| --- | --- |
| Simple traffic and goals, no cookie banner hassle | Plausible, Fathom, Umami (cookieless) |
| Product analytics, funnels, session replay, feature flags | PostHog |
| Google Ads, broad marketing stack | GA4 (+ GTM), with Consent Mode v2 |
| Paid social optimization | Meta Pixel + Conversions API, LinkedIn Insight, TikTok Pixel + Events API |

## 3. Tracking plan first

A table before any code: event name, when it fires, properties, which question it answers, destination(s). Keep it in the repo (`analytics/tracking-plan.md`).

- Naming: `object_action` in snake_case (`signup_completed`, `form_submitted`, `cta_clicked`), consistent tense, no PII in names or properties.
- Essential website events: page views, primary CTA clicks, form submits (success, not just attempts), signup/booking/purchase completed with value and currency, outbound link clicks, file downloads, key scroll depth only if used.
- UTM convention written down: lowercase, `utm_source` = site, `utm_medium` = channel type, `utm_campaign` = campaign slug. Never UTM internal links.

## 4. Implementation

- One analytics module in code (`track(event, props)`) wrapping the vendor, so vendors can change. Fire conversions on confirmed success (server response), not on button click.
- Gate non-essential tags behind consent; Consent Mode v2 defaults denied for Google tags.
- Server-side events (Conversions API, Measurement Protocol) for purchases and leads, with an `event_id` shared with the browser event for **deduplication**.
- Enhanced conversions / advanced matching only with consent and hashed identifiers.

## 5. Verify

GA4 DebugView / Tag Assistant, Meta Events Manager test events, platform debuggers, network tab. Check each event fires once, with the right properties, only after consent, and that conversions appear deduplicated in the ad platform. Document what was tested.

## 6. Audit

Missing conversions: consent blocking, tag firing on click instead of success, redirects stripping parameters, ad blockers (server-side fixes this), wrong domain in config. Doubled conversions: client + server without dedup, tag in both GTM and code, SPA route changes firing page views twice.

## Sources

| Need | File |
| --- | --- |
| Tracking plans, naming, GA4, GTM, UTMs, debugging, privacy | `~/.claude/skills/analytics/` |
| Ad-platform conversions, CAPI, dedup, audit flow, tool choice | `~/.claude/skills/conversion-tracking/` |

## outside skills

paths under `~/.claude/skills/` above are other people's skills, not bundled here because they came without a license. they get read if installed, and if not, the rules in this file are enough on their own. `../../external-sources.json` lists them
