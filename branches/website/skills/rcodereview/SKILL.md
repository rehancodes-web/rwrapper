---
name: rcodereview
description: Combined code review and simplification skill. Use before merging or shipping website code, when asked to review a diff, branch or PR, or to clean up code without changing behavior - five-axis review (correctness, readability, architecture, security, performance), checking against the repo's own standards, change sizing, dead code, dependency discipline, and simplifying over-engineered components. Merges code-review, code-review-and-quality and code-simplification.
---

# rcodereview: would a senior engineer approve this?

Three skills merged. Review the change against a fixed point (commit, branch, merge-base), not the whole repo, unless asked.

## 1. Two lenses

- **Standards:** does the change follow this repo's documented conventions (CLAUDE.md, CONTRIBUTING, lint config, existing patterns)? Cite the rule.
- **Quality:** is it correct, clear and safe regardless of conventions?

## 2. The five axes

1. **Correctness:** does it do what it claims, including edge cases (empty, null, long, concurrent, slow network)? Are there tests that would fail without the change?
2. **Readability:** names say what things are; small functions; no clever tricks; comments explain why, not what.
3. **Architecture:** right place, right layer, no duplication of existing utilities, no new pattern where one exists, dependencies justified.
4. **Security:** inputs validated server-side, no secrets, no injection or XSS paths (`rsecurity`).
5. **Performance:** no waterfalls, no needless client JS, no N+1, images and fonts handled (`rperformance`).

For UI changes also check accessibility (`raccessibility`), motion (`rmotion` review mode) and anti-slop rules (`rantislop`).

## 3. Process

Read the description and the diff, run it if possible (`rwebqa`), then write findings. Each finding: severity (**blocker**, **should fix**, **nit**), location `file:line`, the problem, a concrete fix. Separate facts from opinions; say what you didn't check. Don't rubber-stamp and don't nitpick taste the repo doesn't care about. Changes over ~400 lines should usually be split.

## 4. Simplify (behavior-preserving)

When asked to clean up, or when the review finds over-engineering:
- Remove dead code, unused props, exports and dependencies.
- Inline single-use abstractions; flatten deep nesting with early returns; replace boolean-prop sprawl with composition.
- Prefer the platform (CSS over JS, native elements over custom widgets).
- One change at a time, tests green after each, no behavior change. If behavior must change, that's a separate change.

## Sources

| Need | File |
| --- | --- |
| Two-axis review against a fixed point | `~/.claude/skills/code-review/SKILL.md` |
| Five-axis review, change sizing, dead code, dependencies, disagreements | `~/.claude/skills/code-review-and-quality/SKILL.md` |
| Simplification principles and process | `~/.claude/skills/code-simplification/SKILL.md` |

## outside skills

paths under `~/.claude/skills/` above are other people's skills, not bundled here because they came without a license. they get read if installed, and if not, the rules in this file are enough on their own. `../../external-sources.json` lists them
