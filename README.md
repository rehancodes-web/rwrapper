<p align="center">
  <img src="docs/assets/logo.svg" alt="rwrapper" width="420">
</p>

<p align="center">
  <a href="https://github.com/rehancodes-web/rwrapper/actions/workflows/ci.yml"><img src="https://github.com/rehancodes-web/rwrapper/actions/workflows/ci.yml/badge.svg?branch=main" alt="ci"></a>
  <a href="https://www.npmjs.com/package/@rehancodes-web/rwrapper"><img src="https://img.shields.io/npm/v/@rehancodes-web/rwrapper?color=e8613a" alt="npm"></a>
  <img src="https://img.shields.io/badge/node-%E2%89%A518.17-2f6fde" alt="node 18.17+">
  <img src="https://img.shields.io/badge/dependencies-0-22c55e" alt="zero dependencies">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-94a3b8" alt="MIT"></a>
</p>

<p align="center">
  <b>a skill tree for Claude Code, so the right skill gets used when you have hundreds or thousands installed</b>
</p>

<p align="center">
  English · <a href="docs/translations/README.zh-CN.md">简体中文</a> · <a href="docs/translations/README.ja-JP.md">日本語</a> · <a href="docs/translations/README.ko-KR.md">한국어</a> · <a href="docs/translations/README.es-ES.md">Español</a> · <a href="docs/translations/README.pt-BR.md">Português</a> · <a href="docs/translations/README.de-DE.md">Deutsch</a>
</p>

---

i had 1,985 skills installed and most of them never got used. the skill listing only gets about 1% of the context window, so with that many skills nearly every description gets cut and Claude is left guessing from names

rwrapper sorts every installed skill into a tree and lists one hub skill per section, like `rwebsite`, `rcode`, `rmedia` and `rtokens`. everything else stays in the / menu but out of the always-on listing. when a hub gets used it points at the right skill file and that one gets read, and a prompt hook names the likely skill before Claude even starts

plain Node, zero dependencies, and building or routing never calls a model so it costs no tokens

there's a [site](https://rehancodes-web.github.io/rwrapper/) that shows the sorting happen, where you can route a prompt and open my real tree of 14 hubs. the sample prompts there are real `rwrapper route` output from my machine

## get started

want to see it first? `npx @rehancodes-web/rwrapper demo` graphs your skills into a temp folder and shows the hubs, the listing before and after and where 5 prompts would go. nothing in `~/.claude` changes

```
npx @rehancodes-web/rwrapper install
```

that builds the tree, backs up `settings.json`, applies it and adds the Claude Code plugin for the prompt hook. start a new session after

running it again later is how you update: since 0.5.1 it also runs `claude plugin update`, so an older plugin copy gets replaced instead of sitting there with old hooks

or as a plugin first, from inside Claude Code

```
/plugin marketplace add rehancodes-web/rwrapper
/plugin install rwrapper@rwrapper
/rwrapper apply
```

`/rwrapper apply` shows what will change and asks before it touches anything

to take it all off: `npx @rehancodes-web/rwrapper uninstall`

since 0.4.2 every npm release is published by the [release workflow](.github/workflows/release.yml) through trusted publishing, so there's no npm token anywhere and each version has a provenance link back to the github build that made it. you can check it on the npm page or with `npm audit signatures`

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

## see it in action

<p align="center">
  <img src="docs/assets/demo.svg" alt="rwrapper build, route and explain in a terminal" width="720">
</p>

no skills of your own to spare? `npm run demo` builds a tree from the 35 made up skills in [`examples/`](examples/) without touching `~/.claude`

## numbers on my machine

- 1,974 skills scanned in 3.8s the first time and 1.1s after that from the cache
- 384 exact duplicates and 230 near duplicates found, and 125 skills folded into the website r-skills
- 1,251 skills left, sorted into 14 hubs. 93% of them land in the hub i'd put them in, checked against 128 i sorted by hand, and 94% averaged hub by hub
- on all 25 packs, checked against the folder each pack's own authors filed the skill under (1,128 skills): 88% right hub, 92% averaged hub by hub so the 871 security skills dont drown out the rest, and 91% reachable once skills that fit two hubs also show up in the second one
- listing goes from about 122k tokens of names and descriptions down to about 1.8k, which fits the 2k budget of a 200k context model
- router gets the right skill in the top 3 on 94% of the test prompts and the right hub on 97%, names alone get 59%. i wrote those 32 prompts myself so take it as a sanity check, not a benchmark
- on the 35-skill demo library in `examples/demo-home` its 84% top 3, scored with `examples/demo-prompts.json` because the main answer key names skills only my machine has. `rwrapper eval` now skips prompts whose answer isnt installed instead of counting them as misses
- hook fires on 0 of 20 chatty prompts like "thanks" or "push it"
- graphify on this repo: 6 code questions came to about 12.6k tokens through `graphify query`, against 52.7k for reading just the 2 files each answer pointed to. 5 of the 6 were cheaper through the graph, the one about the small minhash file was cheaper to just read. with a small skill library this is where most of the saving is
- graphify on code i didnt write: 16 questions over requests (Python), express (JS) and gin (Go) came to 34.5k tokens through the graph against 182.9k reading the 2 files each answer pointed to, cheaper on all 16. the answer named the right function on 14 of them, it missed proxy settings in requests and route groups in gin
- a new session started at 28k to 33k tokens of context instead of 74.6k
- replayed on 2,282 of my real prompts, the hook would have spoken on 639 of them with the old rule and only 9 of those were followed by the skill it named. long pasted briefs piled up score on a few common words. a density check took that to 141, keeping 5 of the 9
- `rwrapper lint` found 324 skills over 2,500 tokens and 655 whose description never says when to use them
- `rwrapper conflicts` found 192 pairs of same-job skills the text dedupe missed, mostly pack copies like `x` and `ecc-x` that drifted apart
- with all 25 packs on top of my own skills: 3,724 skill folders scanned, 53 held back by the safety scan, 2,734 skills left after dedupe under 15 hubs. the listing goes from about 291k tokens down to about 1.8k. on the same 32 prompts the router gets the right hub on 97%, the right skill first on 72% and in the top 3 on 84%, names alone get 44%, so a bigger library costs some top 3 but the hub almost never misses
- since i tuned on those 32, i wrote 40 more in `test/heldout.json` before changing anything and only checked them after, each labelled with the shelf the job belongs on ("add burned in subtitles to this video" → media/video) instead of one skill. with all the packs in: right shelf first on 68%, in the top 3 on 80%, right hub 83%, names alone get 25% first. the hook stays quiet on 10 of the 40, short requests that score under the bar, because lowering the bar to catch them made it fire on things like "what did you change in the last commit"

```mermaid
xychart-beta
    title "skill listing loaded every session (k tokens)"
    x-axis ["before", "after rwrapper"]
    y-axis "k tokens" 0 --> 130
    bar [121.7, 1.8]
```

```mermaid
xychart-beta
    title "right skill in the top 3, 32 test prompts (%)"
    x-axis ["names only", "rwrapper router"]
    y-axis "%" 0 --> 100
    bar [59, 94]
```

full breakdown and the known misses in [docs/BENCHMARKS.md](docs/BENCHMARKS.md)

## what it does

- **finds duplicates**: sha1 for exact copies and MinHash with LSH for near copies, so 6 translated or renamed copies of one skill become 1
- **sorts everything**: 13 sections and about 140 subsections, including cybersecurity (`rcyber`: pentest, red team, AD, DFIR, malware, cloud security, smart contracts, GRC), data (`rdata`: SQL, Postgres, Excel, financial models, pandas, ML) and DevOps (`rdevops`: Docker, Kubernetes, Terraform, CI, observability, serverless, SRE, GitOps). `rcode` has branches for refactoring, profiling, async, shell scripts, desktop apps, editor extensions, compilers and WASM, embedded, auth, payments, queues, caching and search, and `rcyber` has threat modelling, bug bounty, mobile app security, secrets, AI and LLM security and scanning your own app. pack prefixes like `gsd-` decide first. then each section gets scored as a whole, its best subsection plus the others plus a few core words, so a Falco container escape skill goes to `rcyber` and not to DevOps because it says Kubernetes. skills the keywords cant place get voted on by their 9 most similar placed skills (tf-idf), and only whatever is left gets clustered into `rmisc`. on all 25 packs together that puts 88% of skills in the hub their own repo files them under, up from 63% with keywords alone
- **lists a skill in two hubs when it fits both**: Kubernetes pod security is security work and DevOps work, so it lives in `rcyber` and also shows under "also relevant here" in `rdevops`. only about 1 in 10 skills get a second home, the listing stays the same size and the router still has one answer
- **grows hubs from your skills**: when 6 or more skills share a field the built-in sections dont know (like 8 game dev skills), they get their own hub, `rgame` and so on. built-in hubs with only 1 or 2 of your skills fold into `rmisc` once you have 30+ skills, so the listing doesnt fill up with near empty hubs
- **comes with graphify**: install adds [graphify](https://github.com/Graphify-Labs/graphify), which turns a codebase into a graph, and every session Claude gets told to query it before opening files, or to build it first with `graphify update .` (a few seconds, no model calls). so a question about the code costs one query instead of reading 5 whole files. Claude tells you the first time it gets installed, and `rwrapper graphify off` removes it (`on` brings it back) or `install --no-graphify` skips it
- **asks you once: all skills, some domains or just yours**: the first session after install, Claude asks you with buttons. "All skills" comes first and is the recommended one, since the listing stays at about a dozen hubs however many skills you add. if you're in a project it looks at the files first (package.json, requirements.txt, go.mod, Dockerfile, .sql, .ipynb and so on, nothing gets run) and offers "Just what fits this project" second, so a Next.js app with Supabase can take coding, web and data instead of all 2,086 skills. "All skills" fetches 25 public skill packs, 2,086 skills and about 130 MB, from their own GitHub repos. "Pick domains" asks a second question with coding (675 skills), security (915), data and databases (198), web and UI (31), documents (24), product and marketing (157), video (58) and token savers (28), each with its size. "Just my skills" downloads nothing. whatever you pick gets safety-scanned and graphed, the tree gets applied, and `rwrapper pack add code data` or `pack list` work any time after. if the scan holds skills back you get told which ones and why in plain words, security packs trip it because they describe attacks on purpose
- **tells you what changed**: the first session after setup starts with one line from Claude, how many skills went into how many hubs, the listing before and after, and how to undo
- **sets itself up from the plugin alone**: if you only add the plugin and never run install, the first session builds the graph in the background, installs graphify and asks the question above
- **writes hub skills**: each hub description is picked to cover as many of its skills as it can, sized so the hubs and pinned skills fit the listing budget of your context window. small subsections go inline and big ones get their own tree file
- **hides the leaves**: `apply` sets them to `user-invocable-only`, so theyre still in the / menu but out of the listing. Claude reaches them through the hub it loads, which lists every skill in it with its path, and the hook line is only a shortcut on top of that
- **routes prompts**: a hook scores every prompt against the whole index and adds one line naming the skill, only when the match is strong and dense enough that a long brief cant trigger it on a few common words
- **learns from your sessions**: `rwrapper learn` reads your own past sessions locally and shows how often the hook was followed, ignored or quiet when a skill got used, learns your words for skills the index missed (only if they help on your newest prompts) and only suggests a new threshold once there is enough evidence
- **finds rivals**: `rwrapper conflicts` finds same-job skills worded differently, the kind that silently take runs from each other. `rwrapper prefer` picks a winner, the loser leaves the router and a hook flags it if it still gets loaded
- **quarantines risky skills**: every build scans each skill folder, scripts and references included, for prompt injection, hidden unicode, downloads piped into a shell, decoded payloads that get run, reverse shells, request-catcher urls and secrets sent over the network. every file counts, not just text ones, and anything it cant fully read (a compiled program, a huge file, a giant folder, a symlink out) is reported instead of skipped. a skill with a high finding leaves the hubs, the router and the listing, stays in the / menu, and a hook tells Claude to check it with you if it still gets loaded. its pattern matching, so a clean scan isnt a guarantee
- **lints the library**: `rwrapper lint` lists oversized skills, descriptions that get cut or never say when to use them, and whether the listing fits your budget
- **keeps itself current**: on session start it checks if a skill was added or changed and rebuilds in the background
- **exports a graph**: `~/.claude/rwrapper/graph.json` works with [graphify](https://github.com/Graphify-Labs/graphify) so the tree can be queried

skills that need their frontmatter to work (`context: fork`, `hooks`, `agent`) stay listed, and so do skills named in `~/.claude/CLAUDE.md`, ones used 3+ times and anything you pin. `disable-model-invocation` skills are left alone

## the tree

one listed hub per section, the number is how many skills sit under it. this is my machine with all 25 packs added, 2,787 skills after dedupe

```mermaid
flowchart LR
    root(("rwrapper<br/>2,787 skills"))
    root --> cyber["rcyber · 844"]
    root --> code["rcode · 491"]
    root --> ag["ragents · 218"]
    root --> wf["rworkflow · 202"]
    root --> web["rwebsite · 185"]
    root --> data["rdata · 122"]
    root --> res["rresearch · 118"]
    root --> media["rmedia · 115"]
    root --> grow["rgrowth · 101"]
    root --> biz["rbusiness · 96"]
    root --> devops["rdevops · 92"]
    root --> misc["rmisc · 89"]
    root --> docs["rdocs · 59"]
    root --> tok["rtokens · 46"]
    root --> safe["rsafety · 9"]
    cyber --> appsec["application security · 168"]
    cyber --> hunt["threat hunting · 156"]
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
        H->>C: one line, rlegal + its path
        C->>S: Read rlegal/SKILL.md
    else weak match
        H-->>C: nothing added
        C->>S: Skill rwebsite, then Read the matching row's path
    end
```

13 came from scoring 32 real tasks against 20 chatty and meta prompts: the meta ones top out near 12 and real tasks mostly score 14 to 38. how every stage works is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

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
| `rwrapper graphify [on\|off]` | install graphify or take it out and stop the session note |
| `rwrapper lint` | oversized skills, cut or vague descriptions, listing budget |
| `rwrapper conflicts` | same-job skills that compete for the same prompts |
| `rwrapper prefer <winner> <loser>` | pick the winner of a rival pair, `--suggested` takes every suggestion at 0.85+ |
| `rwrapper safety [--all]` | whats flagged by the safety scan and whats quarantined |
| `rwrapper trust <skill>` | let a quarantined skill back in after you read it, `untrust` reverses it |
| `rwrapper route "<prompt>"` | what the router would pick for a prompt |
| `rwrapper eval` | router vs names only on the test prompts |
| `rwrapper config` | config path and the values in use |
| `rwrapper build` | build the tree only, touches nothing else |

`rw` works as a short name. inside a session every one of these is `/rwrapper <command>`

options: `--home <dir>`, `--out <dir>`, `--settings <file>`, `--version`. `install` and `uninstall` take `--no-plugin` to skip the plugin step, `install --no-website` skips the website branch, `install --no-graphify` skips graphify and `install --follow` lets the plugin's hooks update to new tagged releases instead of staying pinned to the version you installed (see [SECURITY.md](SECURITY.md)), `pack add --latest` takes each pack's newest commit instead of the scanned pin, `build` takes `--no-safety` to skip the scan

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
| `graphify` | true | false stops the graphify install and the session note about it |

`~/.claude/rwrapper/pins.txt` still works too, one name per line. run `rwrapper build` after changing either

## environment variables

| variable | what it does |
|---|---|
| `RWRAPPER_MIN_SCORE` | hook threshold, beats `config.json` |
| `RWRAPPER_HOME` | where the tree is written, same as `--out` |
| `RWRAPPER_DEBUG` | set to 1 to print the full error when a command fails |
| `RWRAPPER_USER_HOME` | home folder to read `.claude` from, same as `--home` |

## privacy

everything runs on your machine. no telemetry, no model calls, no API keys, and no network except `rwrapper pack add`, which fetches the packs you pick with git at the commit each one was scanned at, and `install` getting graphify from PyPI when you dont have it. `node scripts/check.mjs` checks that and fails if anything else in the code could reach the network. it reads skill files and `~/.claude.json` for use counts and writes inside `~/.claude/rwrapper`. `rwrapper learn` also reads your session logs in `~/.claude/projects`, only when you run it and say yes, and keeps skill names and stemmed words, never your prompts. the safety scan reads the files in each skill folder and never runs them. the plugin is pinned to the version you installed unless you ask for `--follow`. `apply` is the only thing that changes `settings.json` and it backs it up first. details in [SECURITY.md](SECURITY.md)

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
no, scanning, deduping, sorting and routing are all plain Node. the hook adds about 40 tokens on a routed prompt and 0 otherwise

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

## contributing

prs welcome, especially new test prompts the router gets wrong. see [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) and [CHANGELOG.md](CHANGELOG.md)

## license

rwrapper is MIT. a few skills inside `branches/website` are other peoples work under their own licenses, kept next to them and listed in [NOTICE](NOTICE)
