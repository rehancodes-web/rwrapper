# changelog

every version that changes what the plugin does gets a bump in `.claude-plugin/plugin.json` and `package.json`, otherwise `claude plugin update` keeps the old copy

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
