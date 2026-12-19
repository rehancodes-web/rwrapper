# guide

everything rwrapper does, in detail. the short version is the [README](../README.md)

## what it does

- **finds duplicates**: sha1 for exact copies and MinHash with LSH for near copies, so 6 translated or renamed copies of one skill become 1
- **sorts everything**: 13 sections and about 140 subsections, including cybersecurity (`rcyber`: pentest, red team, AD, DFIR, malware, cloud security, smart contracts, GRC), data (`rdata`: SQL, Postgres, Excel, financial models, pandas, ML) and DevOps (`rdevops`: Docker, Kubernetes, Terraform, CI, observability, serverless, SRE, GitOps). `rcode` has branches for refactoring, profiling, async, shell scripts, desktop apps, editor extensions, compilers and WASM, embedded, auth, payments, queues, caching and search, and `rcyber` has threat modelling, bug bounty, mobile app security, secrets, AI and LLM security and scanning your own app. pack prefixes like `gsd-` decide first. then each section gets scored as a whole, its best subsection plus the others plus a few core words, so a Falco container escape skill goes to `rcyber` and not to DevOps because it says Kubernetes. skills the keywords cant place get voted on by their 9 most similar placed skills (tf-idf), and only whatever is left gets clustered into `rmisc`. on all 25 packs together that puts 88% of skills in the hub their own repo files them under, up from 63% with keywords alone
- **lists a skill in two hubs when it fits both**: Kubernetes pod security is security work and DevOps work, so it lives in `rcyber` and also shows under "also relevant here" in `rdevops`. only about 1 in 10 skills get a second home, the listing stays the same size and the router still has one answer
- **grows hubs from your skills**: when 6 or more skills share a field the built-in sections dont know (like 8 game dev skills), they get their own hub, `rgame` and so on. built-in hubs with only 1 or 2 of your skills fold into `rmisc` once you have 30+ skills, so the listing doesnt fill up with near empty hubs
- **can set up graphify too**: [graphify](https://github.com/Graphify-Labs/graphify) turns a codebase into a graph Claude can query instead of reading whole files. its a separate tool so its off until you ask: `rwrapper graphify on` installs it and gives Claude a one line reminder each session, `graphify off` takes it out again. if an older rwrapper installed it for you and you kept it, it stays on
- **asks you once: all skills, some domains or just yours**: the first session after install, Claude asks you with buttons. "All skills" comes first and is the recommended one, since the listing stays at about a dozen hubs however many skills you add. if you're in a project it looks at the files first (package.json, requirements.txt, go.mod, Dockerfile, .sql, .ipynb and so on, nothing gets run) and offers "Just what fits this project" second, so a Next.js app with Supabase can take coding, web and data instead of all 2,086 skills. "All skills" fetches 25 public skill packs, 2,086 skills and about 130 MB, from their own GitHub repos. "Pick domains" asks a second question with coding (675 skills), security (915), data and databases (198), web and UI (31), documents (24), product and marketing (157), video (58) and token savers (28), each with its size. "Just my skills" downloads nothing. whatever you pick gets safety-scanned and graphed, the tree gets applied, and `rwrapper pack add code data` or `pack list` work any time after. if the scan holds skills back you get told which ones and why in plain words, security packs trip it because they describe attacks on purpose
- **tells you what changed**: the first session after setup starts with one line from Claude, how many skills went into how many hubs, the listing before and after, and how to undo
- **sets itself up from the plugin alone**: if you only add the plugin and never run install, the first session builds the graph in the background and asks the question above
- **writes hub skills**: each hub description is picked to cover as many of its skills as it can, sized so the hubs and pinned skills fit the listing budget of your context window. subsections go inline, smallest first, until the hub reaches about 4,000 tokens, so a small hub lists every skill it has and only a big one sends you to tree files
- **hides the leaves**: `apply` sets them to `user-invocable-only`, so theyre still in the / menu but out of the listing. Claude reaches them through the hub it loads, which lists every skill in it with its path, and the hook line is only a shortcut on top of that
- **routes prompts**: a hook scores every prompt against the whole index and adds one line with the best candidates, up to five, for Claude to pick from, only when the match is strong and dense enough that a long brief cant trigger it on a few common words
- **learns from your sessions**: `rwrapper learn` reads your own past sessions locally and shows how often the hook was followed, ignored or quiet when a skill got used, learns your words for skills the index missed (only if they help on your newest prompts) and only suggests a new threshold once there is enough evidence
- **finds rivals**: `rwrapper conflicts` finds same-job skills worded differently, the kind that silently take runs from each other. `rwrapper prefer` picks a winner, the loser leaves the router and a hook flags it if it still gets loaded
- **quarantines risky skills**: every build scans each skill folder, scripts and references included, for prompt injection, hidden unicode, downloads piped into a shell, decoded payloads that get run, reverse shells, request-catcher urls and secrets sent over the network. every file counts, not just text ones, and anything it cant fully read (a compiled program, a huge file, a giant folder, a symlink out) is reported instead of skipped. a skill with a high finding leaves the hubs, the router and the listing, stays in the / menu, and a hook tells Claude to check it with you if it still gets loaded. its pattern matching, so a clean scan isnt a guarantee
- **lints the library**: `rwrapper lint` lists oversized skills, descriptions that get cut or never say when to use them, and whether the listing fits your budget
- **keeps itself current**: on session start it checks if a skill was added or changed and rebuilds in the background
- **exports a graph**: `~/.claude/rwrapper/graph.json` works with [graphify](https://github.com/Graphify-Labs/graphify) so the tree can be queried

skills that need their frontmatter to work (`context: fork`, `hooks`, `agent`) stay listed, and so do skills named in `~/.claude/CLAUDE.md`, ones used 3+ times and anything you pin. `disable-model-invocation` skills are left alone

## the tree

one listed hub per section, the number is how many skills sit under it. this is my machine with all 25 packs added, 2,823 skills after dedupe, 0.14.0

```mermaid
flowchart LR
    root(("rwrapper<br/>2,823 skills"))
    root --> cyber["rcyber · 821"]
    root --> code["rcode · 491"]
    root --> ag["ragents · 216"]
    root --> wf["rworkflow · 203"]
    root --> web["rwebsite · 196"]
    root --> data["rdata · 119"]
    root --> res["rresearch · 118"]
    root --> media["rmedia · 161"]
    root --> grow["rgrowth · 106"]
    root --> biz["rbusiness · 96"]
    root --> devops["rdevops · 88"]
    root --> misc["rmisc · 89"]
    root --> docs["rdocs · 64"]
    root --> tok["rtokens · 47"]
    root --> safe["rsafety · 8"]
    cyber --> appsec["application security · 166"]
    cyber --> hunt["threat hunting · 153"]
    code --> git["git and releases · 51"]
    code --> test["testing · 48"]
    web --> motion["motion"] --> rmotion["rmotion<br/>(merges 19)"]
    web --> seo["SEO"] --> rseo["rseo<br/>(merges 6)"]
```

`rwrapper tree` prints yours, `rwrapper tree web` lists one section down to the skills

## how a prompt finds its skill

```mermaid
sequenceDiagram
    participant U as prompt
    participant H as route hook
    participant C as Claude
    participant S as skill files
    U->>H: "add a cookie banner for EU visitors"
    H->>H: BM25 over every skill, no model call
    alt score 13 or more
        H->>C: one line, up to five candidates + paths
        C->>S: Read the one that fits
    else weak match
        H-->>C: nothing added
        C->>S: Skill rwebsite, then Read the matching row's path
    end
```

13 came from scoring 32 real tasks against 20 chatty and meta prompts: the meta ones top out near 12 and real tasks mostly score 14 to 38. how every stage works is in [docs/ARCHITECTURE.md](ARCHITECTURE.md)

## website branch

`branches/website/skills` has 20 combined website skills i put together from the ones i had (rmotion, rantislop, rseo, rcopy, raccessibility, rmetadata, rlegal and the rest) plus a form validation skill. `install` adds them next to the hubs and the tree lists them instead of the skills they merged. `playbooks/web.md` gets added to the `rwebsite` hub as an 18 step order for building a whole site

### tracked runs

the playbook is just text, so on its own nothing remembers which stage a site is on or sends work back when a check fails. `rwrapper flow start web` in the project folder writes `.rwrapper/flow.json` with the 18 stages, and from then on the prompt hook tells Claude the stage it's on every turn, with the skill to read, even on prompts like "ok next" that have nothing to route on

```
rwrapper flow start web
rwrapper flow                      # where it is, stage by stage
rwrapper flow done 9               # accessibility done, move to 10
rwrapper flow back 6 --note "command wraps on mobile"   # QA found a build problem: 6 opens again, then QA reruns
rwrapper flow redo 3               # restyle later: direction and every stage after it run again
rwrapper flow stop
```

once every stage is done the hook stays quiet, except on prompts that land in the rwebsite hub, where it suggests `flow redo 3` in case it's a redesign

the hub writes these commands as `node "~/.claude/rwrapper/rw.mjs" flow ...`. that file is a small launcher the build puts there, and it runs the newest plugin copy you have, so the path in the hub keeps working after updates and after npm clears its npx cache

where an r-skill builds on someone elses skill that came without a license, it points at `~/.claude/skills/<name>` instead of bundling a copy, and works fine without it

## index Codex skills

Run `rwrapper install --codex` to build the index and register a local UserPromptSubmit command in `~/.codex/hooks.json`. Open `/hooks` in the Codex CLI and review and trust the rwrapper command. A custom `CODEX_HOME` is supported. An explicit `--home` selects that user's `.codex` folder.

Each prompt is scored locally. The hook groups complementary skills by job stage and tells Codex to read and apply them. It checks individual clauses for specific matches across hubs. For example, cleaning a spreadsheet and making a pitch deck can combine data, slides and investor materials. “Unslop this website” triggers visual review, while “unslop this copy” targets writing.

Run `rwrapper install --codex --native-hubs` to add a native Codex guide per hub, including new hubs grown from your library. Codex can select those guides independently of the hook. Rebuilds refresh the guides. Uninstall removes the generated guides that still match their saved hashes. Use the same output directory throughout.

Preview the skill instructions with `rwrapper route --codex --plan "clean an Excel spreadsheet and create a pitch deck"`. This previews selection. Codex decides how to apply each skill during the turn.

Weak matches and slash commands stay quiet. Run `rwrapper build --codex` after changing skills, using the same `--out` if you chose one. Run `rwrapper uninstall --codex` to remove the hook and keep the index.

Run these commands to build a local index of the skills in `~/.codex/skills` and search it.

```
rwrapper build --codex
rwrapper tree --codex
rwrapper route "audit a website for accessibility" --codex
rwrapper safety --codex
```

The index lives in `~/.codex/rwrapper`. Use `--home` for the parent of `.codex` and `--out` for a separate index directory. With a custom output, `safety --out <dir>` shows the saved Codex report and `safety --codex --out <dir>` refreshes it. Quarantine affects rwrapper's search results. Codex still controls which skills it loads. The listing size is an estimate for the generated hubs.

## commands

| command | what it does |
|---|---|
| `rwrapper install` | build with the website branch, apply, add the plugin |
| `rwrapper uninstall` | undo everything and remove the plugin |
| `rwrapper apply` | install hubs, hide leaves, add Read rules. running it again re-syncs |
| `rwrapper undo` | put `settings.json` and skills back exactly as they were |
| `rwrapper doctor` | what the build found, what apply would change, whats applied |
| `rwrapper tree [section]` | print the tree |
| `rwrapper explain <skill>` | where a skill sits, what it duplicates or merged into |
| `rwrapper learn [--apply]` | score the hook on your own past sessions, learn aliases, suggest a threshold (asks before reading your logs) |
| `rwrapper pack [list\|add\|remove\|no]` | public skill packs by domain (`pack add all`, `pack add code security`, `pack add excel`), fetched from their own repos |
| `rwrapper demo` | see the hubs, the token saving and routing on your library before installing, changes nothing |
| `rwrapper report` | counts only, no skill names or prompts, to paste into a [usage report](https://github.com/rehancodes-web/rwrapper/issues/new?template=report.yml) |
| `rwrapper graphify [on\|off]` | optional, install graphify or take it out again |
| `rwrapper lint` | oversized skills, cut or vague descriptions, listing budget |
| `rwrapper conflicts` | same-job skills that compete for the same prompts |
| `rwrapper prefer <winner> <loser>` | pick the winner of a rival pair, `--suggested` takes every suggestion at 0.85+ |
| `rwrapper safety [--all]` | whats flagged by the safety scan and whats quarantined |
| `rwrapper trust <skill>` | let a quarantined skill back in after you read it, `untrust` reverses it |
| `rwrapper find "<words>" "<other words>"` | search every skill with several wordings at once, this is the one Claude uses |
| `rwrapper route "<prompt>"` | what the router would pick for a prompt |
| `rwrapper eval` | router vs names only on the test prompts |
| `rwrapper config` | config path and the values in use |
| `rwrapper build` | build the tree only, touches nothing else |

`rw` works as a short name. inside a session every one of these is `/rwrapper <command>`

options: `--home <dir>`, `--out <dir>`, `--settings <file>`, `--version`. `install` and `uninstall` take `--no-plugin` to skip the plugin step, `install --no-website` skips the website branch, `install --graphify` also sets up graphify and `install --follow` lets the plugin's hooks update to new tagged releases instead of staying pinned to the version you installed (see [SECURITY.md](../SECURITY.md)), `pack add --latest` takes each pack's newest commit instead of the scanned pin, `build` takes `--no-safety` to skip the scan

## configuration

all optional, in `~/.claude/rwrapper/config.json` (`install` writes one with the defaults)

```json
{
  "minScore": 13,
  "minCoverage": 0.3,
  "minDensity": 1,
  "contextWindow": 200000,
  "pins": ["my-deploy-skill"],
  "prefer": { "ecc-seo-audit": "seo-audit" },
  "ignore": ["work-*", "secret-skill"],
  "trust": [],
  "nearDuplicate": 0.62,
  "website": false,
  "hook": true
}
```

| key | default | what it does |
|---|---|---|
| `minScore` | 13 | how strong a match has to be before the hook says anything. lower talks more |
| `minCoverage` | 0.3 | share of the prompt's words the skill has to match before the hook speaks |
| `minDensity` | 1 | hook score per prompt word, keeps long briefs from triggering on a few words |
| `contextWindow` | 200000 | your model's context in tokens. hub descriptions shrink to fit 1% of it, set 1000000 on a 1M model for longer ones |
| `pins` | `[]` | skills that always stay in the listing |
| `prefer` | `{}` | `{"loser": "winner"}` for rival skills, set by `rwrapper prefer` |
| `ignore` | `[]` | skills rwrapper never hides or moves, `prefix-*` matches a prefix |
| `trust` | `[]` | skills you read and cleared, the scan still reports them but never quarantines them. set by `rwrapper trust` |
| `nearDuplicate` | 0.62 | MinHash similarity for near copies, 0.3 to 0.95 |
| `alsoRatio` | 0.85 | a skill also gets listed in its runner-up hub when that hub scores at least this share of the best one. 1.01 turns it off |
| `website` | false | include the website branch on every build |
| `hook` | true | false turns the prompt hook off without removing the plugin |
| `strictSafety` | false | true quarantines on medium safety findings too (quoted tricks in docs, compiled programs, files too big to read fully), not only high ones |
| `readRules` | true | false applies without the four read-only `Read(...)` rules, so you get a prompt each time a hub opens a skill file |
| `graphify` | off | true adds the session note about graphify. `rwrapper graphify on` sets it and installs graphify, the key by itself never installs anything |

`~/.claude/rwrapper/pins.txt` still works too, one name per line. run `rwrapper build` after changing either

## environment variables

| variable | what it does |
|---|---|
| `RWRAPPER_MIN_SCORE` | hook threshold, beats `config.json` |
| `RWRAPPER_HOME` | where the tree is written, same as `--out` |
| `RWRAPPER_DEBUG` | set to 1 to print the full error when a command fails |
| `RWRAPPER_USER_HOME` | home folder to read `.claude` from, same as `--home` |

## privacy

everything runs on your machine. no telemetry, no model calls, no API keys, and no network except `rwrapper pack add`, which fetches the packs you pick with git at the commit each one was scanned at, and `rwrapper graphify on`, which gets graphify from PyPI. `node scripts/check.mjs` checks that and fails if anything else in the code could reach the network. it reads skill files and `~/.claude.json` for use counts and writes inside `~/.claude/rwrapper`. `rwrapper learn` also reads your session logs in `~/.claude/projects`, only when you run it and say yes, and keeps skill names and stemmed words, never your prompts. the safety scan reads the files in each skill folder and never runs them. the plugin is pinned to the version you installed unless you ask for `--follow`. `apply` is the only thing that changes `settings.json` and it backs it up first. details in [SECURITY.md](../SECURITY.md)

## troubleshooting

- **listing looks the same after apply**: start a new session, the listing is read at session start
- **hook never says anything**: check `rwrapper doctor` shows `hook on`, then try `rwrapper route "<your prompt>"`. if the top score is under 13 the hook stays quiet on purpose. a small library scores lower, try `"minScore": 8`
- **hook says too much**: run `rwrapper learn` to see how often it gets followed, then raise `minScore` or `minDensity`
- **two skills keep fighting over the same job**: `rwrapper conflicts`, then `rwrapper prefer <winner> <loser>`
- **descriptions still cut after apply**: `rwrapper doctor` shows the budget. set `contextWindow` to your model's real size
- **a skill i use got hidden**: add it to `pins` and run `rwrapper apply` again, or call it from the / menu since its still there
- **wrong section**: `rwrapper explain <skill>` shows why, and a [routing issue](https://github.com/rehancodes-web/rwrapper/issues/new/choose) with the output helps fix the taxonomy
- **`claude plugin update` says already latest**: run `claude plugin marketplace update rwrapper` first
- **`'rwrapper' is not recognized` from npx**: you're inside a clone of this repo, so npx looks for the local package. run it from any other folder
- **hub commands point at an old folder**: that's a hub built before 0.5.1. run `npx @rehancodes-web/rwrapper install` once and it switches to the launcher
- **`settings.json is not valid JSON`**: your `~/.claude/settings.json` has a comment or a trailing comma. Claude Code wants plain JSON there too, so fix that line and run install again. rwrapper stops before changing anything when it can't read the file
- **`skipped N skills that could not be read`**: those folders have a `SKILL.md` rwrapper couldn't open, often a permissions problem. the rest of the build is fine
- **something else failed**: run it again with `RWRAPPER_DEBUG=1` in front for the full error, and put that in an [issue](https://github.com/rehancodes-web/rwrapper/issues/new/choose)
- **want it all gone**: `rwrapper uninstall`, then delete `~/.claude/rwrapper` (it keeps your settings backups and the build). any backup in `~/.claude/rwrapper/backups/` restores settings.json as it was before an apply

## faq

**does it delete or edit my skills?**
no. it only writes to `~/.claude/rwrapper`, copies its own hubs into `~/.claude/skills` and adds keys to `settings.json` that `undo` takes back out

**can i still call a hidden skill by name?**
yes, `user-invocable-only` keeps it in the / menu. it just isnt in the listing the model reads every turn

**does it cost tokens to build?**
no, scanning, deduping, sorting and routing are all plain Node. the hook adds about 100 tokens on a routed prompt and 0 otherwise

**what if the hook picks wrong?**
the line tells Claude to follow it only if it fits, and in testing the wrong guesses got ignored. a strong match is needed before it says anything at all

**does it work with plugin skills?**
yes, skills from every installed plugin get scanned and sorted with your own

**i only have 50 skills, is it worth it?**
probably not. it starts paying off once descriptions get cut from the listing, which is somewhere past a couple hundred skills

## from source

```
git clone https://github.com/rehancodes-web/rwrapper
cd rwrapper
node bin/rw.mjs install
node --test test/rw.test.mjs
```

ci runs the checks, tests and demo build on linux and windows with node 18, 20, 22 and 24. macos runs on its own on node 24, because github's macos runners can wait in the queue long enough to time out
