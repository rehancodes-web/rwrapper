---
name: rwrapper
description: Manage the rwrapper skill tree - build, inspect, apply, undo, evaluate or refresh it.
disable-model-invocation: true
argument-hint: "[doctor|pack|flow|learn|lint|conflicts|prefer|safety|trust|tree|explain <skill>|route <prompt>|eval|config|apply|undo]"
---

Run the rwrapper CLI for the user and report its output briefly. All of it is local and makes no model calls.

- No argument or `doctor`: run `node "${CLAUDE_PLUGIN_ROOT}/bin/rw.mjs" doctor` and summarise what apply would change.
- `build`: run `node "${CLAUDE_PLUGIN_ROOT}/bin/rw.mjs" build --with-website`.
- `apply`: show the doctor summary first and ask for a clear yes, because apply edits `~/.claude/settings.json` (it backs it up and `undo` reverses it). Then run `node "${CLAUDE_PLUGIN_ROOT}/bin/rw.mjs" apply --with-website` and tell the user to start a new session.
- `undo`: run `node "${CLAUDE_PLUGIN_ROOT}/bin/rw.mjs" undo`.
- `eval`: run `node "${CLAUDE_PLUGIN_ROOT}/bin/rw.mjs" eval` and give the two summary lines.
- `find <words>`: run `node "${CLAUDE_PLUGIN_ROOT}/bin/rw.mjs" find "<wording>" "<another wording>"` with two or three wordings a skill author would use, then Read the file that fits.
- `route <prompt>`: run `node "${CLAUDE_PLUGIN_ROOT}/bin/rw.mjs" route "<prompt>"` and show the top matches.
- `tree [section]`: run `node "${CLAUDE_PLUGIN_ROOT}/bin/rw.mjs" tree [section]` and show it as is.
- `explain <skill>`: run `node "${CLAUDE_PLUGIN_ROOT}/bin/rw.mjs" explain <skill>` and say in one line where the skill sits and why.
- `config`: run `node "${CLAUDE_PLUGIN_ROOT}/bin/rw.mjs" config`. To change a value, edit the file it names (keys: minScore, pins, ignore, nearDuplicate, website, hook) after the user says what they want, then run build.
- `learn`: it reads the user's past session logs in `~/.claude/projects` (skill names and stemmed words are kept, never prompts). The first time, tell them that and ask; only on a yes run `node "${CLAUDE_PLUGIN_ROOT}/bin/rw.mjs" learn --yes`, then summarise the hook score, aliases and suggestion in 3 lines. Only run `learn --apply` after the user says yes, it writes learned.json and may change minScore.
- `pack`: run `node "${CLAUDE_PLUGIN_ROOT}/bin/rw.mjs" pack list` to show the public skill packs rwrapper can fetch. Run `pack add [id ...]` only after the user picks packs (it downloads them from GitHub with git and graphs everything), `pack remove [id ...]` to take a pack's folders out again, and `pack no` when they want to keep just their own skills.
- `lint`: run `node "${CLAUDE_PLUGIN_ROOT}/bin/rw.mjs" lint` and give the counts and the budget line.
- `conflicts`: run `node "${CLAUDE_PLUGIN_ROOT}/bin/rw.mjs" conflicts` and show the top pairs. Run `prefer <winner> <loser>` or `prefer --suggested` only when the user picks.
- `safety`: run `node "${CLAUDE_PLUGIN_ROOT}/bin/rw.mjs" safety` and show what is quarantined and why, with the file and line. Run `trust <skill>` only after the user has read the flagged file and says it is fine.
- `flow [start web|done <n>|back <n>|redo <n>|skip <n>|stop]`: run `node "${CLAUDE_PLUGIN_ROOT}/bin/rw.mjs" flow ... --dir <project folder>` and show the result. Start one when the user builds or redesigns a whole site. `back` and `skip` need `--note` with the reason. Run `stop` only when the user asks, it deletes the run.
- Code questions in a project: when the session-start note says the project has a graphify graph, run `graphify query "<question>"` before reading files. When it has none, build it with `graphify update .` first.
- Questions about the tree: if graphify is installed, run `graphify query "<question>" --graph ~/.claude/rwrapper/graph.json`; otherwise Read `~/.claude/rwrapper/tree/index.md`.

Never Read whole hub or tree files to answer a question that one of these commands answers.
