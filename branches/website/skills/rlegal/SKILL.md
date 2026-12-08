---
name: rlegal
description: Combined website privacy and legal-compliance skill. Use when a site needs or is being reviewed for a cookie consent banner, consent-gated analytics and ad pixels, third-party cookies, a privacy policy page and footer link, terms of service and signup acceptance, GDPR, ePrivacy, UK GDPR or CCPA/CPRA basics, or Google Consent Mode. Merges four Front-End-Checklist rules (cookie-consent, privacy-policy, terms-of-service, third-party-cookies). Not legal advice; anything legally binding goes to a lawyer.
---

# rlegal: consent, cookies and the legal pages

Four checklist rules merged into one build-and-review procedure. Full rule text, framework code and test steps are in `sources/<rule>/references/rule.md`.

**This is engineering guidance, not legal advice.** You can build compliant mechanics and draft plain-language pages from the facts the user gives you. Say clearly that the final policy and terms need review by someone qualified for their jurisdiction, and never invent company facts (entity name, address, DPO, retention periods, processors). Leave clearly marked placeholders instead.

## 1. Inventory first

Before building anything, list what the site actually does with data:

| Item | Find it in |
| --- | --- |
| Cookies and localStorage keys set | Browser DevTools > Application, after a fresh load with no consent |
| Third-party scripts and pixels (analytics, ads, chat, video embeds, fonts, maps) | Network tab, `<script>` tags, tag manager |
| Forms and what they collect | Contact, signup, newsletter, checkout |
| Processors that receive personal data | Hosting, email provider, analytics, payment, CRM |
| Where users are | Decides GDPR/ePrivacy (EU/EEA/UK), CCPA/CPRA (California), others |

Classify each cookie or tracker: **strictly necessary** (session, CSRF, login, cart, load balancing, the consent record itself), **preferences**, **analytics**, **marketing**. Only strictly necessary ones run without consent.

## 2. Cookie consent that actually works

- **Block before consent.** Non-essential scripts and pixels must not load until the user opts in to that category: render them as `type="text/plain" data-category="analytics"` and activate on consent, or gate initialization in code. A banner that shows while trackers already fired is non-compliant.
- **Equal choice.** "Accept all" and "Reject all" on the first layer, same prominence and size. No pre-ticked boxes, no "by continuing to browse you agree", no cookie wall blocking content.
- **Granular** per category in a second layer, with a short description of each.
- **Withdraw as easily as given:** a persistent "Cookie settings" link in the footer that reopens the preferences, and revoking stops the trackers and clears their cookies.
- **Store the decision** (category choices, timestamp, policy version) in a first-party strictly-necessary cookie; ask again when categories or the policy change, and at most every 6-12 months.
- **Google tags:** use Consent Mode v2 (`ad_storage`, `analytics_storage`, `ad_user_data`, `ad_personalization` default `denied`, update on consent) when GA4/Ads are used.
- **Third-party embeds** (YouTube, maps, social widgets) are trackers too: use privacy-enhanced modes (`youtube-nocookie.com`) or click-to-load placeholders.
- **Prefer cookieless analytics** (Plausible, Fathom, Umami, self-hosted) when the user doesn't need ad attribution; it can remove the need for a banner for analytics. Say "may" and let them confirm with counsel.
- Build with a maintained CMP or a small accessible custom banner. Either way the banner is keyboard reachable, focus-managed, screen-reader labeled, and doesn't trap focus or cover the whole page on mobile.
- **California:** honor Global Privacy Control (`navigator.globalPrivacyControl`) and add "Do Not Sell or Share My Personal Information" when selling or sharing for ads applies.

## 3. Privacy policy page

- Linked from the footer of **every** page with the text "Privacy Policy" (or the local equivalent), and from every form that collects personal data.
- Plain language. Covers: who the controller is and how to contact them; what data is collected and from where; purposes and legal bases (GDPR); cookies (or a link to a cookie policy listing each cookie, purpose, provider and duration); processors and international transfers; retention periods; user rights and how to exercise them; children; changes and the effective date.
- Draft from the inventory; placeholders for anything the user hasn't told you.

## 4. Terms of service

- Linked in the footer; needed whenever there are accounts, purchases, subscriptions or user content.
- At signup, acceptance is an explicit unticked checkbox (or clear "By creating an account you agree to the Terms and Privacy Policy" next to the button, depending on jurisdiction and risk), with both linked. Record the version and timestamp accepted server-side.
- Covers at least: who the agreement is with, eligibility, accounts, acceptable use, payments and refunds, IP, termination, disclaimers and liability limits, governing law, changes.

## 5. Third-party cookies

- Audit every response that sets cookies from other domains (`curl -sI` on pixel URLs, DevTools cookie table filtered by third-party).
- Remove what isn't needed; gate the rest behind consent. Browsers increasingly block third-party cookies, so don't build features that depend on them.
- First-party cookies the site sets: `Secure`, `HttpOnly` where scripts don't need them, `SameSite=Lax` by default.

## 6. Verify

1. Fresh profile, no consent: reload and confirm no analytics/marketing cookies or requests (Network and Application tabs).
2. Accept a single category: only that category's scripts load.
3. Reject all, then reopen settings from the footer and change your mind: behavior follows each change.
4. Footer links to Privacy Policy, Terms and Cookie settings on every template.
5. Keyboard and screen reader pass on the banner.
6. Report anything you couldn't confirm and every placeholder left for the user or their lawyer.

## Sources

| Rule | File |
| --- | --- |
| Cookie consent (categories table, CMP setup, framework code) | `sources/cookie-consent/references/rule.md` |
| Privacy policy link and contents | `sources/privacy-policy/references/rule.md` |
| Terms of service and acceptance flows | `sources/terms-of-service/references/rule.md` |
| Third-party cookie audit | `sources/third-party-cookies/references/rule.md` |
