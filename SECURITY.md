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
- the safety scan reads every file in a skill folder, any extension, up to 2,000 files and 8 folders deep. it never runs them and never sends them anywhere. scripts are judged as code, so quoting a command doesnt excuse it there. in SKILL.md and other docs a quoted trick counts as medium, since docs often quote one to warn about it, and test fixtures count as medium too. nothing is skipped quietly: a compiled program, a text file over 512KB (only its first 512KB is read), a folder too big to walk and a symlink pointing out of the folder each show up as a finding. high findings are quarantined, medium ones are reported, `"strictSafety": true` in config.json quarantines on medium too. on all 25 packs (2,086 skills) it quarantines 42, nearly all security skills quoting real attacks and installers piped from hosts it doesnt know. its pattern matching, it catches the common tricks and nothing more. a clean scan doesnt mean a skill is safe, so read skills from sources you dont know before you install them
- no telemetry and no model calls. two things touch the network: `rwrapper pack add`, which fetches the exact commit `lib/packs.mjs` pins for each repo only after you (or Claude, once you pick it) run it, and `install`, which downloads graphify from PyPI if you dont have it (skip with `--no-graphify`). if you only added the plugin, the first session does that graphify step in the background instead, once, and `"graphify": false` in config.json stops it. the next session Claude tells you once what was installed, from where and with what, the output is in `~/.claude/rwrapper/graphify.log`, and `rwrapper graphify off` takes it out again. nothing else downloads anything. the packs are downloaded only when you pick "All skills" or run `pack add` yourself
- the only programs it starts are node itself (background rebuild), the `claude` cli during `install` and `uninstall`, `git` for `pack add`, and uv, pipx, pip and `graphify` during `install` and `uninstall`. the graphify code runs them through one helper that refuses anything else, and the check below fails if that list grows
- you dont have to take that on trust: `node scripts/check.mjs` fails if any file in `bin/` or `lib/` loads a network module, calls fetch or starts any other program, and CI runs it on every push
- text from skill files (names, paths, descriptions) is cleaned before it goes into a hub or the hook line: line breaks, control characters, zero-width and bidi marks and backticks are taken out and names keep only plain name characters, so a skill can't sneak instructions into what Claude reads through its name

## install and updates

- `install` pins the plugin by default. it copies the version you ran into `~/.claude/rwrapper/pinned/<version>` and installs the plugin from that copy, so no new code reaches your hooks until you run install again. with npx that copy comes from npm, which publishes with provenance from the release workflow
- `install --follow` lets the hooks update instead. even then they only get tagged releases: the marketplace entry points at the exact commit of the latest release tag (`ref` plus full `sha` in `.claude-plugin/marketplace.json`), never at main. `scripts/pin-marketplace.mjs` moves it after each tag and `scripts/check.mjs` fails if the sha isnt the commit that tag names. every release is in [CHANGELOG.md](CHANGELOG.md)
- adding the plugin with `/plugin` uses the same marketplace entry, so it follows tagged releases the same way `--follow` does
- `install` also adds the website branch: 20 combined skills with their sources, which include some python and typescript scripts. rwrapper never runs them, they're there for the skills that use them. `install --no-website` skips the whole branch

## graphify

`install` installs [graphify](https://github.com/Graphify-Labs/graphify) (Apache-2.0) as `graphifyy==0.9.100` with uv, pipx or pip, whichever you have, then runs `graphify install --platform claude` to add its skill. the double y isnt a typo or a lookalike, its graphify's real PyPI name (https://pypi.org/project/graphifyy/, linked from its GitHub repo). uv and pipx put it in its own environment, pip installs it with `--user`. the version is exact, hashes arent pinned because pip would then need a hash for every dependency on every platform. if you already have graphify it changes nothing. the session-start hook then tells Claude to query the project's graph before opening files, or to build one with `graphify update .` (code only, no model calls) in a project that has none. it says nothing in folders that arent projects or in your home folder. `"graphify": false` in config.json turns the hint off, `install --no-graphify` skips it all, and `uninstall` removes graphify only if rwrapper installed it

## skill packs

small libraries get offered public skill packs (`rwrapper pack list`). the packs live in their own GitHub repos, rwrapper only keeps the list. each pack is pinned to the commit it was scanned at, so a repo pushing something new doesnt change what you get. `pack add` fetches that commit into `~/.claude/rwrapper/pack-cache` and stops if git hands back anything else (`--latest` takes the newest commit instead and says so), copies the skill folders into `~/.claude/skills` with their LICENSE and a `.rwrapper-pack.json` saying the repo and commit, and runs the same safety scan as every build. `pack remove` deletes only folders that carry that file. the weekly packs workflow checks every pin still fetches, and `node scripts/packs-health.mjs --latest --bump` moves pins forward only after showing what the safety scan says about the new commits

## the Read rules

apply adds `Read(~/.claude/skills/**)`, `Read(~/.claude/plugins/cache/*/*/*/skills/**)`, `Read(~/.claude/rwrapper/hubs/**)` and `Read(~/.claude/rwrapper/tree/**)` so hubs can open leaf skill files without a permission prompt each time. theyre read only and cover skill folders and the hub files, not plugin code, hooks or rwrapper's own state. `"readRules": false` in config.json applies without them (you get a prompt each time a hub opens a skill), or take them out with `rwrapper undo`

## supported versions

only the latest release gets fixes
