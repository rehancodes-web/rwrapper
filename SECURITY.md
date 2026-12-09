# security

## reporting

please dont open a public issue for a security problem. use [private vulnerability reporting](https://github.com/rehancodes-web/rwrapper/security/advisories/new) on github and i'll reply within a few days

## what rwrapper touches

- reads every `SKILL.md` under `~/.claude/skills` and `~/.claude/plugins`, and `~/.claude.json` for skill use counts
- writes only inside `~/.claude/rwrapper/`, except on `apply`
- `apply` changes `~/.claude/settings.json` (adds `skillOverrides` and three `Read(...)` permission rules) and copies hub skills into `~/.claude/skills`. it backs up `settings.json` first and `undo` takes out exactly what it added
- the prompt hook reads the prompt from stdin, scores it against a local index and prints one line or nothing. it never writes, never blocks a prompt and exits quietly on any error
- `rwrapper learn` reads your session logs in `~/.claude/projects`, only when you run it. it keeps skill names and stemmed words in `~/.claude/rwrapper/learn-cache.json` and `learned.json`, never whole prompts. delete those two files to forget it all
- the PreToolUse hook only reads `~/.claude/rwrapper/rivals.json` and `quarantine.json`, and prints one line when a skill you ranked below a rival or a quarantined skill is about to load
- the safety scan reads text files inside skill folders (up to 200 files and 512KB each per skill), never runs them and never sends them anywhere. its pattern matching, it catches the common tricks and nothing more, so read skills from sources you dont know before you install them
- no network calls at all, no telemetry, no model calls. the only process it starts is itself (background rebuild) and the `claude` cli during `install` and `uninstall`

## the Read rules

apply adds `Read(~/.claude/skills/**)`, `Read(~/.claude/plugins/cache/**)` and `Read(~/.claude/rwrapper/**)` so hubs can open leaf skill files without a permission prompt each time. these are read only and scoped to skill folders. take them out with `rwrapper undo` if you dont want them

## supported versions

only the latest release gets fixes
