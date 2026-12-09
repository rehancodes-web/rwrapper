# changelog

every version that changes what the plugin does gets a bump in `.claude-plugin/plugin.json` and `package.json`, otherwise `claude plugin update` keeps the old copy

## 0.5.3 · 2026-12-09

- a settings.json with a comment or trailing comma used to crash install with a stack trace. now it stops with one line naming the file and the spot, before anything is changed
- settings.json saved with a BOM (Notepad does this) is read fine
- one skill that can't be read no longer stops the whole build or the session-start refresh. it's skipped and named in the build output
- settings.json, the apply state, config.json and the scan cache are written to a temp file and renamed, so a crash or full disk can't leave them half written
- apply is all or nothing: if copying a skill fails, everything copied is taken out again and settings.json is left as it was
- undo removes the settings.json and skills folder apply created on a fresh machine, instead of leaving an empty {} and an empty folder. undo also reads settings.json before removing anything, so a broken file stops it with everything still in place
- the hooks run from a small entry (bin/hook.mjs) that loads only what each hook needs, and stay quiet before the first build
- the background rebuild on session start no longer flashes a console window on Windows
- errors print as one line. RWRAPPER_DEBUG=1 shows the full stack
- uninstall says where the backups and build folder are, for anyone who wants every trace gone
- routing didn't change: the eval gives the same numbers as 0.5.2

## 0.5.2 · 2026-12-09

- the npm page now shows the same readme as github: the ci badge follows main only, and a line under from source says what ci tests
- ci runs linux and windows on node 18, 20, 22 and 24. macos moved to its own workflow on node 24, because its runners kept timing out in the queue and failing ci when the code was fine
- nothing about install, routing or the hooks changed

## 0.5.1 · 2026-12-09

- install updates the plugin after adding it. before, an older copy stayed in place and printed a hint, so the new hooks never showed up until you ran `claude plugin update` yourself
- hubs now name `~/.claude/rwrapper/rw.mjs` for their commands, a small launcher that runs the newest installed plugin copy (0.10.0 beats 0.9.0) or the copy that built it. before, the path was whichever copy ran the build, often npx's cache that npm clears, or a plugin folder named after a version that goes away on update
- no more DEP0190 warning from node when install calls the claude CLI on Windows

## 0.5.0 · 2026-12-09

- tracked playbook runs. `rwrapper flow start web` writes `.rwrapper/flow.json` in the project with the 18 stages read from playbooks/web.md, and the prompt hook then names the stage the project is on every turn with the skill to read, even on prompts like "ok next" that have nothing to route on
- `flow done`, `flow back <n> --note` when a check finds a problem from an earlier stage (that stage opens again and the check reruns after it), `flow redo <n>` for a restyle, `flow skip` with a reason, `flow stop`
- a finished flow stays quiet unless a prompt lands in its hub, then it suggests `flow redo 3` in case it's a redesign
- the rwebsite hub's playbook says how to start one, with the real command path filled in at build time so it works from the plugin too
- routing itself didn't change: eval is still 78% top-1, 84% top-3, 91% right hub

## 0.4.2 · 2026-12-09

- tags now publish to npm straight from the release workflow with trusted publishing, no npm token stored anywhere, and each version gets a provenance link back to the github build
- RELEASING.md has the npm trust command in case it ever needs redoing

## 0.4.1 · 2026-12-09

- the npm package is now `@rehancodes-web/rwrapper` since npm turned down `rwrapper` as too close to an existing `r-wrapper`. install with `npx @rehancodes-web/rwrapper install` or `npm i -g @rehancodes-web/rwrapper`, the commands are still `rwrapper` and `rw`
- nothing else changed

## 0.4.0 · 2026-12-09

- every build now runs a local safety scan over each skill folder, SKILL.md plus scripts and reference files, up to 200 files a skill. high findings are prompt injection lines, bidi and tag unicode, downloads from a bare ip or paste host piped into a shell, request-catcher urls like webhook.site and secrets read and sent in one command
- a skill with a high finding is quarantined: out of the hubs, the router and the listing, still in the / menu. the PreToolUse hook that warns about rivals also warns when a quarantined skill gets loaded and tells Claude to check with the user before running anything from it
- medium findings like vendor installers (`curl ... | bash` from bun.sh), tunnel urls, `Bash(*)` and long base64 blobs are reported only
- quoted examples, like a skill warning about "ignore previous instructions", and lines such as "never do X without telling the user" dont count, so skills that defend against these tricks dont get flagged. on my 1,985 skills the first draft of the rules flagged 70 as high and the final ones flag 0, with 22 medium
- `rwrapper safety` shows the findings, `rwrapper trust <skill>` clears one you read yourself and `untrust` reverses it. new config key `trust`
- the scan caches by file size and mtime so a rebuild with nothing changed still takes about 4s on my library
- 15 tests now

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
