---
name: rcro
description: Combined conversion-rate skill for websites. Use when a page, form or flow needs more signups, bookings, purchases or leads, or when asking why a page isn't converting - landing and homepage CRO, signup and registration flows, form field cuts, popups, modals, sticky bars and exit intent, trust and friction, pricing-page psychology, persuasion principles used honestly, and planning and reading A/B tests (hypotheses, sample size, significance). Merges cro, signup, popups, ab-testing and marketing-psychology.
---

# rcro: more of the right people take the main action

Five skills merged. CRO here means removing confusion and friction and adding honest proof, not dark patterns.

## 1. Analyze in this order

1. **Value clarity:** within 5 seconds, can a new visitor say what this is, who it's for and what to do next?
2. **Relevance:** does the page match where traffic comes from (ad promise, search query)?
3. **Action:** one primary CTA per screen, visible without hunting, worded as the outcome.
4. **Proof:** real testimonials with names, logos, numbers, reviews, near the claims they support.
5. **Objections:** price, risk, effort, trust, "is this for me?", answered where they arise.
6. **Friction:** fields, steps, load time, surprise costs, forced accounts, broken mobile.
7. **Distraction:** competing CTAs, nav leaks on landing pages, autoplay, popups at the wrong time.

Output: prioritized findings (impact x confidence / effort), each with evidence and a concrete change, then experiment ideas.

## 2. Forms and signup

- Every field must earn its place; ask only what's needed now, enrich later. Email first; name and company only if used.
- Social sign-in (Google, Apple, GitHub for dev tools) alongside email; no password confirmation field (show/hide toggle instead).
- Single step for short forms; multi-step with progress for long ones, easiest questions first.
- Inline validation on blur, clear error text, keep input on error, correct mobile keyboards and `autocomplete`.
- Don't require a card for a trial unless the model demands it; say so near the button either way.
- After submit: confirm what happens next, deliver value immediately (onboarding, the download, the booking confirmation).
- Implementation and validation: `form-validation-architect`; accessibility: `raccessibility`.

## 3. Popups and banners

Only when they help the visitor: exit intent or scroll depth over 50% rather than on load; easy close (X, Escape, outside click); frequency caps (don't show again for days after dismiss); never on mobile as a full-screen interstitial that hides content; offer something real. They must be accessible dialogs and not fight the cookie banner.

## 4. Persuasion, honestly

Use real social proof, specificity, anchoring on pricing tables (show the recommended plan), loss framing only when true, reciprocity (give value first), commitment ladders (small first step). Never fake scarcity, fake countdowns, confirmshaming, hidden costs, pre-ticked add-ons or roach-motel cancellation. Full model list: `~/.claude/skills/marketing-psychology/SKILL.md`.

## 5. A/B tests

- Test only with enough traffic: compute sample size first (baseline rate, minimum detectable effect, 95% significance, 80% power). Low traffic → make the change and measure before/after instead.
- One hypothesis: "Because [evidence], changing [X] for [audience] will increase [metric]".
- One primary metric chosen up front, guardrail metrics alongside. Run full weeks, don't peek and stop early, check sample ratio mismatch.
- Document results, including losers.

## Sources

| Need | File |
| --- | --- |
| Page CRO framework and page-specific playbooks | `~/.claude/skills/cro/` |
| Signup and registration flows | `~/.claude/skills/signup/` |
| Popups, modals, banners | `~/.claude/skills/popups/SKILL.md` |
| Experiment design and analysis | `~/.claude/skills/ab-testing/` |
| Mental models and persuasion | `~/.claude/skills/marketing-psychology/SKILL.md` |

## outside skills

paths under `~/.claude/skills/` above are other people's skills, not bundled here because they came without a license. they get read if installed, and if not, the rules in this file are enough on their own. `../../external-sources.json` lists them
