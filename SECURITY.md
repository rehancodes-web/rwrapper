# security

## reporting

please dont open a public issue for a security problem. use [private vulnerability reporting](https://github.com/rehancodes-web/rwrapper/security/advisories/new) on github and i'll reply within a few days

## what rwrapper touches

- reads every `SKILL.md` under `~/.claude/skills` and `~/.claude/plugins`, and `~/.claude.json` for skill use counts
- writes only inside `~/.claude/rwrapper/`, except on `apply`
- `apply` changes `~/.claude/settings.json` (adds `skillOverrides` and four `Read(...)` permission rules) and copies hub skills into `~/.claude/skills`. it backs up `settings.json` first and `undo` takes out exactly what it added
- the prompt hook reads the prompt from stdin, scores it against a local index and prints one line or nothing. it never writes, never blocks a prompt and exits quietly on any error
- `rwrapper learn` reads your session logs in `~/.claude/projects`, only when you run it and only after you say yes (asked once, or `--yes`). it keeps skill names and stemmed words in `~/.claude/rwrapper/learn-cache.json` and `learned.json`, never whole prompts. delete those two files to forget it all
- the PreToolUse hook only reads `~/.claude/rwrapper/rivals.json` and `quarantine.json`, and prints one line when a skill you ranked below a rival or a quarantined skill is about to load
- the safety scan reads text files inside skill folders (up to 200 files and 512KB each per skill), never runs them and never sends them anywhere. its pattern matching, it catches the common tricks and nothing more. a clean scan doesnt mean a skill is safe, so read skills from sources you dont know before you install them
- no telemetry and no model calls. two things touch the network: `rwrapper pack add`, which runs `git clone` / `git pull` on the repos listed in `lib/packs.mjs` only after you (or Claude, once you pick it) run it, and `install`, which downloads graphify from PyPI if you dont have it (skip with `--no-graphify`). if you only added the plugin, the first session does that graphify step in the background instead, once, and `"graphify": false` in config.json stops it. Claude tells you when it happens, and `rwrapper graphify off` takes it out again. nothing else downloads anything. the packs are downloaded only when you pick "All skills" or run `pack add` yourself
- the only programs it starts are node itself (background rebuild), the `claude` cli during `install` and `uninstall`, `git` for `pack add`, and uv, pipx, pip and `graphify` during `install` and `uninstall`. the graphify code runs them through one helper that refuses anything else, and the check below fails if that list grows
- you dont have to take that on trust: `node scripts/check.mjs` fails if any file in `bin/` or `lib/` loads a network module, calls fetch or starts any other program, and CI runs it on every push
- text from skill files (names, paths, descriptions) is cleaned before it goes into a hub or the hook line: line breaks, control characters, zero-width and bidi marks and backticks are taken out and names keep only plain name characters, so a skill can't sneak instructions into what Claude reads through its name

## install and updates

- `install` adds the plugin from the rehancodes-web/rwrapper marketplace and runs `claude plugin update`, so the hooks follow new releases. every release is in [CHANGELOG.md](CHANGELOG.md)
- to stay on one version: `npx @rehancodes-web/rwrapper@0.6.0 install --pin`. it copies that version into `~/.claude/rwrapper/pinned/` and installs the plugin from there, so nothing changes until you run install again
- `install` also adds the website branch: 20 combined skills with their sources, which include some python and typescript scripts. rwrapper never runs them, they're there for the skills that use them. `install --no-website` skips the whole branch

## graphify

`install` installs [graphify](https://github.com/Graphify-Labs/graphify) (Apache-2.0) at a pinned version with uv, pipx or pip, whichever you have, then runs `graphify install --platform claude` to add its skill. if you already have graphify it changes nothing. the session-start hook then tells Claude to query the project's graph before opening files, or to build one with `graphify update .` (code only, no model calls) in a project that has none. it says nothing in folders that arent projects or in your home folder. `"graphify": false` in config.json turns the hint off, `install --no-graphify` skips it all, and `uninstall` removes graphify only if rwrapper installed it

## skill packs

small libraries get offered public skill packs (`rwrapper pack list`). the packs live in their own GitHub repos, rwrapper only keeps the list. `pack add` clones them into `~/.claude/rwrapper/pack-cache`, copies the skill folders into `~/.claude/skills` with their LICENSE and a `.rwrapper-pack.json` saying the repo and commit, and runs the same safety scan as every build. `pack remove` deletes only folders that carry that file

## the Read rules

apply adds `Read(~/.claude/skills/**)`, `Read(~/.claude/plugins/cache/*/*/*/skills/**)`, `Read(~/.claude/rwrapper/hubs/**)` and `Read(~/.claude/rwrapper/tree/**)` so hubs can open leaf skill files without a permission prompt each time. theyre read only and cover skill folders and the hub files, not plugin code, hooks or rwrapper's own state. take them out with `rwrapper undo` if you dont want them

## supported versions

only the latest release gets fixes
