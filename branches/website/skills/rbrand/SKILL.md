---
name: rbrand
description: Combined brand skill for websites. Use when a site needs a brand identity or has to stay on-brand - discovering purpose, positioning, audience and personality through structured interviews, writing a positioning statement and messaging framework, building a voice and tone profile from real writing, choosing a visual direction (style references, mood, palette and type direction), narrative and storytelling structure for a page, and brand consistency checks across pages and assets. Merges brand, brand-discovery, brand-voice and storytelling. Logo and asset generation live in the installed `design` skill.
---

# rbrand: who this is, how it sounds, how it looks

Four skills merged. A website is the brand's most-used surface; settle these before design tokens or copy.

## 1. Discover (if there's no brand yet)

From brand-discovery: structured interview, one question at a time, across modules, saving answers to a state file (`brand/discovery.md`) so it can resume across sessions:

1. **Purpose:** why it exists beyond money.
2. **Positioning:** for [audience] who [need], [brand] is the [category] that [key difference], unlike [alternative].
3. **Audience:** primary and secondary, their situation and language.
4. **Personality:** 3-5 traits, each with what it is *not* ("confident, not arrogant").
5. **Proof:** the facts that back the claims (customers, numbers, credentials). No invented proof.
6. **Visual cues:** references they love and hate and why; materials, era, places from the subject's world.

With multiple founders, collect separately, then reconcile.

## 2. Messaging framework

- One-line value proposition in the customer's words (from `rdiscovery` research).
- Three supporting pillars, each with proof.
- Objections and answers.
- Words to use and words to avoid.

## 3. Voice and tone

From brand-voice: build the profile from **real writing** (the founder's posts, emails, existing site, docs), not from adjectives. Extract sentence length and rhythm, vocabulary, how they open and close, humor, formality, what they never say. Output a short voice profile with do/don't examples, then reuse it for all copy (`rcopy`). Tone flexes by context (error message vs hero) while voice stays fixed. Hard bans: hype words with no proof, fake urgency, AI tells.

## 4. Visual direction

- Derive from the subject's world, not from category habit. A bakery's direction comes from flour, paper bags, chalkboards; a dev tool's from its own UI and terminal.
- Produce a direction board in words: 3-5 reference sites/artifacts with what to take from each, mood, a draft palette (4-6 named colors), type register (`rtypography`), imagery style (photography vs illustration vs product UI), motion personality (`rmotion`).
- Style presets installed as skills can seed a direction when the user asks for one by name (`minimal`, `editorial`, `brutalism`, `neobrutalism`, `glassmorphism`, `claymorphism`, `bento`, `premium`, `refined`, `paper`, `spacious`, `sleek`, `bold`, `vintage`, `riso`, `material`, `apple-design` and more). Treat them as a starting point to adapt, never a finished look.
- Run the anti-slop check on the direction (`rantislop` section 2) before it becomes tokens.

## 5. Story on the page

From storytelling: a page is a sequence of beats, not a stack of sections. Open with the customer's problem or desire, show the product resolving it, prove it, remove the risk, ask for the action. Each section earns the next. Visuals, copy and motion carry the same story.

## 6. Consistency

Keep `brand/` (or a section of DESIGN.md) as the source of truth: positioning, messaging, voice profile, visual direction, logo usage. Check new pages and assets against it: name and logo usage, colors from tokens only, voice, claims backed by proof.

## Deliverables

`brand/discovery.md`, `brand/messaging.md`, `brand/voice.md`, `brand/direction.md`. Then hand off to `rdesignsystem` (tokens) and `rcopy` (words).

## Sources

| Need | File |
| --- | --- |
| Brand voice, identity, messaging frameworks, asset management, consistency scripts | `~/.claude/skills/brand/` |
| Multi-session discovery interview with state file | `~/.claude/skills/brand-discovery/SKILL.md` |
| Voice profile from real writing | `~/.claude/skills/brand-voice/SKILL.md` |
| Narrative-driven page design | `~/.claude/skills/storytelling/SKILL.md` |
| Logos, corporate identity, banners | installed skills `design`, `banner-design` |

## outside skills

paths under `~/.claude/skills/` above are other people's skills, not bundled here because they came without a license. they get read if installed, and if not, the rules in this file are enough on their own. `../../external-sources.json` lists them
