# changelog

every version that changes what the plugin does gets a bump in `.claude-plugin/plugin.json` and `package.json`, otherwise `claude plugin update` keeps the old copy

## 0.3.0 · 2026-12-08

- `rwrapper learn` reads your own past sessions locally and scores the hook: how often it named a skill, how often that skill got used, and how often it stayed quiet while a skill got used anyway. it also learns your words for skills the index missed, but keeps them only if they dont make the newest 20% of your prompts worse, and it only suggests a new threshold once theres enough evidence. a cache keeps reruns under 4s on 1.4GB of sessions
- the hook now also needs density: at least 30% of the prompt's words matched and a score of 1+ per word. replaying 2,282 real prompts showed the old rule would have spoken on 639 of them with only 9 followed, mostly long pasted briefs. now its 141 with 5 followed, and the test set numbers didnt move
- `rwrapper lint` lists skills over 2,500 tokens, descriptions that are missing, too short, cut at 1,536 chars or never say when to use the skill
- hub descriptions are sized so hubs and pinned skills fit 1% of your context window (`contextWindow`, default 200000). on my library the listing went from 2.9k tokens, which was over the 2k budget, to 1.8k
- doctor and lint show the listing budget for 200k and 1M windows
- `rwrapper conflicts` finds same-job skills worded differently that compete for the same prompts, 192 pairs on my library. `rwrapper prefer <winner> <loser>` or `prefer --suggested` picks winners, the loser leaves the router and a new PreToolUse hook flags it if it still gets loaded
- fixed the frontmatter reader dropping the rest of a description that runs on over indented lines without a `>`
- new config keys `minCoverage`, `minDensity`, `contextWindow` and `prefer`
- 13 tests now

## 0.2.0 · 2026-12-08

- new commands: `install`, `uninstall`, `tree`, `explain <skill>`, `config`, `--version`
- `~/.claude/rwrapper/config.json` for minScore, pins, ignore, nearDuplicate, website and hook, with warnings for bad values instead of a crash
- `ignore` takes names or `prefix-*` and those skills never get hidden or moved
- the hook can be turned off with `"hook": false` without taking the plugin off
- running apply again takes out what the last apply added first and then applies the new build, so a plugin update also refreshes the installed hubs and website skills
- published as an npm package (`npx rwrapper`), with `rwrapper` and `rw` as commands
- website branch only bundles third party skills that came with a license, 12 of them, and the other 83 are looked up in `~/.claude/skills` if installed. `NOTICE` lists who wrote what
- ci on windows, macos and linux with node 18 to 24, plus `scripts/check.mjs` for version sync, license files and module parsing
- demo library in `examples/` so the tree can be tried without touching your own skills
- docs: architecture, benchmarks, faq, security policy, contributing guide and issue templates

## 0.1.5 · 2026-12-08

- hook skips subagent reports and background task notices, they reach the prompt hook like typed prompts but theyre not tasks

## 0.1.4 · 2026-12-08

- diagrams in the readme for the listing size, router accuracy, the tree and how a prompt finds its skill

## 0.1.3 · 2026-12-08

- hook threshold went from 9 to 13 after scoring 32 real tasks against 20 chatty prompts, it now fires on 0 of the 20

## 0.1.2 · 2026-12-08

- readme says `/rwrapper apply` instead of a versioned plugin folder path

## 0.1.1 · 2026-12-08

- plugin install steps in the readme

## 0.1.0 · 2026-12-08

- first version: scan, dedupe with sha1 and MinHash, place with BM25 against a 10 section taxonomy, compile 11 hubs, route with a UserPromptSubmit hook, refresh on session start, graph export for graphify
