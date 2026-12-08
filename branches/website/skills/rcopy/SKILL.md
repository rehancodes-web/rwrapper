---
name: rcopy
description: Combined website copy skill. Use when writing, rewriting, editing or de-AI-ing words on a website - homepage, landing, pricing, feature and about pages, headlines and value propositions, CTAs, microcopy (buttons, labels, errors, empty states), and tightening or proofreading existing copy. Also when text sounds AI-written (not-X-but-Y contrasts, rule-of-three lists, inflated vocabulary, em-dash pileups). Merges copywriting, copy-editing and humanizer; for text the user will publish as themselves it also follows the installed rhumanize skill.
---

# rcopy: words that sell plainly and sound like a person

Three skills merged. Copy is design content, not decoration: specific beats clever, clear beats complete.

If the project has `.agents/product-marketing.md`, a voice profile (`brand/voice.md`) or customer research, read them first. When the copy will be published as the user's own words (their site's about page, their bio, their posts), also load the installed **`rhumanize`** skill and follow it.

## 1. Diagnose before drafting

What is the page's one job and main action? Who arrives, from where (ad, search, referral), and what do they already know (awareness stage)? What's the single most important thing they must believe to act? What objections stop them? Use the customer's own words from research; don't make up claims, numbers, testimonials or logos. Leave `[placeholder]` where proof is missing.

## 2. Page structure (marketing pages)

1. **Hero:** headline that says what it is and who it's for, in plain words; a subhead with the specific outcome; one primary CTA; the real product or place visible.
2. **Proof early:** customer logos, numbers, a short quote, only if real.
3. **Problem → outcome:** the situation in the reader's words, then what changes.
4. **How it works:** 3-4 concrete steps or features, each tied to a benefit and shown, not just told.
5. **Objection handling:** pricing clarity, risk reversal (trial, refund), FAQ from real questions.
6. **Final CTA** that repeats the main action.

Page-specific guidance (pricing, about, feature, comparison, contact) is in `~/.claude/skills/copywriting/SKILL.md`.

## 3. Writing rules

- Plain verbs, sentence case, active voice, short sentences mixed with longer ones.
- Specific over vague: "Payroll for 3-50 person teams, filed in 10 minutes", not "Streamline your workflow".
- Benefits tied to features, numbers when you have them, the reader as "you".
- CTAs say what happens: "Start free trial", "Book a table", "Get the quote". Same action name through the whole flow ("Publish" → "Published").
- Microcopy: labels by what users understand, errors say what went wrong and how to fix it (never apologize vaguely), empty states invite the next action.
- On tech pages roughly 60-80 words per screen outside UI mockups.

## 4. Kill AI tells (humanizer)

Remove on sight:
- **Staging instead of stating:** "It's not X, it's Y", "Here's the thing:", rhetorical questions answered immediately, "Let's dive in".
- **Rhythm by rule:** everything in threes, every paragraph the same length, a punchy fragment after each sentence.
- **Inflation and borrowed authority:** "seamless", "robust", "leverage", "unlock", "elevate", "game-changing", "cutting-edge", "in today's fast-paced world", "studies show" with no study.
- **Formatting by rule:** bolded lead-ins on every bullet, headings on everything, em-dash pileups, emoji bullets.
- **Chat leftovers:** "Great question", "I hope this helps", "Certainly!".
- **Wrong reader:** explaining things the reader knows, hedging everything.
Rewrite so it reads like the writer, without changing what it says. Don't over-correct into a different voice.

## 5. Editing existing copy (seven sweeps)

From copy-editing, one sweep per pass: clarity, voice and tone, so-what (every claim tied to a benefit), prove-it (claims backed), specificity, heightened emotion (where it fits), zero risk (objections answered, friction words removed). Then a quick pass: cut filler, fix passive voice, check consistency of terms, proofread. Keep what works; edit, don't rewrite from scratch unless asked.

## 6. Output

Copy in page order with section labels, 2-3 headline options with the reasoning for the recommended one, and a list of placeholders and claims that need the user's proof.

## Sources

| Need | File |
| --- | --- |
| Drafting protocol, page frameworks, CTA guidelines, page-specific guidance | `~/.claude/skills/copywriting/` |
| Seven sweeps, expert panel scoring, refresh editing | `~/.claude/skills/copy-editing/` |
| AI-tell catalog and rewrite method | `sources/humanizer/` |
| Writing as the user | installed skill `rhumanize` |

## outside skills

paths under `~/.claude/skills/` above are other people's skills, not bundled here because they came without a license. they get read if installed, and if not, the rules in this file are enough on their own. `../../external-sources.json` lists them
