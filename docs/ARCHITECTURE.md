# architecture

rwrapper is about 1,300 lines of plain Node with no dependencies. building the tree and routing a prompt never call a model

```mermaid
flowchart LR
    A["SKILL.md files<br/>~/.claude/skills + plugins"] --> B["scan<br/>lib/scan.mjs"]
    B --> C["analyze<br/>lib/analyze.mjs"]
    C --> D["compile<br/>lib/compile.mjs"]
    D --> H["hubs/*/SKILL.md"]
    D --> T["tree/*.md"]
    D --> R["route.json"]
    D --> G["graph.json"]
    D --> P["settings.proposed.json"]
    P --> S["apply / undo<br/>lib/settings.mjs"]
    R --> K["prompt hook<br/>lib/route.mjs"]
```

## scan

`lib/scan.mjs` lists every `SKILL.md` under `~/.claude/skills` and under each installed plugin's `skills/` folder (from `~/.claude/plugins/installed_plugins.json`). the parsing is spread over up to 8 worker threads (`lib/scan-worker.mjs`)

each record keeps the name, description, a normalized body hash (sha1), a MinHash signature over word 3-shingles, the tokens for search, whether the text is mostly Latin script, and the frontmatter flags that matter (`disable-model-invocation`, `context: fork`, `hooks`, `agent`, `allowed-tools`)

`cache.json` keys on path + mtime + size, so a rebuild only reparses what changed. `CACHE_VERSION` gets bumped when the record shape or the tokenizer changes

## analyze

`lib/analyze.mjs` in order

1. **exact duplicates**: same body hash. one canonical copy wins on a score of English first, then use count, then no `-2` style suffix, then not from a pack prefix, then shorter name
2. **near duplicates**: LSH with 16 bands of 4 over the 64 hash signature finds candidate pairs, each pair is checked with the real similarity, and pairs at 0.62 or more get joined with union find. same canonical rule
3. **merged skills**: `branches/website/merged.json` says which skills each website r-skill replaces
4. **placement**: each leaf is scored against the 10 sections and ~90 subsections in `lib/taxonomy.mjs` with idf weighted keyword hits (name 4, description 2, body 0.35). pack prefixes like `gsd-` or `openmontage-` decide the section first
5. **leftovers** that match nothing go through average link agglomerative clustering (Lance-Williams updates) into labelled groups under `rmisc`
6. **pins**: skills named in `~/.claude/CLAUDE.md`, used 3+ times, in `pins.txt` or `config.json`, or whose frontmatter needs them listed (`context: fork`, `hooks`, `agent`)

## compile

`lib/compile.mjs` writes

- one hub `SKILL.md` per section. its description is picked by greedy max coverage, the keyword that covers the most not yet covered skills goes next, until the per-hub budget (see lint and budget below). candidate keywords have to be taxonomy words or show up in 2+ skill names, which keeps junk out
- subsections with 8 skills or fewer go inline in the hub, bigger ones too while the hub stays under about 4,000 tokens, smallest first. the rest get `tree/<section>-<sub>.md`
- `playbooks/<section>.md` gets appended to its hub when there is one
- `route.json`: the BM25F index over name, aliases (absorbed duplicates), description and body, plus a short doc per leaf (`n` name, `p` path, `s` section, `u` subsection, `h` hub, `l` Latin, `m` merged count)
- ranking (`lib/rank.mjs`): BM25 picks 60 skills, nine learned weights order them. `scripts/train-rank.mjs` prints new ones
- `route.idx`: the same index cut into 256 buckets of terms with byte offsets in a header, so the prompt hook parses only the words in the prompt (`lib/fastindex.mjs`). it carries the size of the route.json it came from and is ignored when that stops matching
- `graph.json` in networkx node-link format with `contains`, `duplicate_of`, `near_duplicate_of`, `merged_into` and `similar_to` edges, so graphify can query it

## apply and undo

`lib/settings.mjs` is the only code that writes `settings.json`

- backs up `settings.json` to `~/.claude/rwrapper/backups/`
- sets every hidden leaf to `"user-invocable-only"` in `skillOverrides`, which keeps it in the / menu but takes it out of the listing the model sees
- adds three read only rules: `Read(~/.claude/skills/**)`, `Read(~/.claude/plugins/cache/**)`, `Read(~/.claude/rwrapper/**)`
- copies the hubs (and website r-skills) into `~/.claude/skills`
- writes `state.json` with every key it added and whether `skillOverrides`, `permissions` and `permissions.allow` existed before

undo takes out exactly those keys and folders and drops containers it created, so settings come back the same as before. skills the user had already overridden are left as they were

## routing

`lib/route.mjs` runs as a UserPromptSubmit hook

1. skips `/` commands, subagent reports and task notifications
2. tokenizes and stems the prompt. a long word the index has never seen falls back to its longest known prefix (so "dockerfile" finds "docker")
3. BM25F over the whole index, then priors: non-English skills ×0.8, r-skills +4% per absorbed source up to 8
4. speaks only when the top score is 13 or more and at least 2 prompt terms matched. then it prints one line naming the skill, its hub and its path, and a close second if it scored within 80%

the hook is fail open: any error and it prints nothing, so a broken index never blocks a prompt

## learn

`lib/learn.mjs` streams `~/.claude/projects/**/*.jsonl` and splits each session into turns, one typed prompt and everything up to the next. subagent records, slash commands that arent skills, and hook or task notices are skipped. per turn it keeps the prompt's stems, the hook's guess (from the `hook_additional_context` attachment) and which skills got used (`Skill` calls and Reads of a `SKILL.md`, resolved to leaf names)

- **hook score**: named, followed, ignored, and quiet while a skill got used
- **replay**: every prompt is scored once on today's index, then thresholds 5 to 40 are swept over those numbers. a new threshold is only suggested with 10+ real hits behind it, and only if it keeps 90% of today's hits with fewer misfires
- **aliases**: words from prompts that led to a skill the index didnt rank first, at least twice and owned by at most 2 skills. theyre learned on the older 80% of turns and checked on the newest 20%. if top-3 hits drop, none are kept. kept ones go into `learned.json` and the alias field of the index on the next build
- a cache keyed on file mtime and size holds stems and skill names only

## density

a confident route also needs `matched terms / prompt terms >= minCoverage` (0.3) and `score / prompt terms >= minDensity` (1). without it a long brief scores high on a few common words

## conflicts

`lib/conflicts.mjs` queries the index with each leaf's own name and description. two leaves in the same subsection that each score the other at 65%+ of their own score are rivals, as long as their names share half their words once pack prefixes (ecc, gsd, core and so on) are dropped, or they score 90%+. the suggested winner is English, used more, has no `-2` style suffix and the shorter name. chains like `x`, `x-2`, `x-4` are grouped so each has one winner

`prefer` in config.json maps loser to winner. on build the loser leaves the index and its name becomes an alias of the winner, and `rivals.json` lists losers by path and name for the PreToolUse hook, which adds one line when a loser is about to load via Skill or Read

## safety scan

`lib/safety.mjs` walks each skill folder (4 levels deep, up to 200 text files, 512KB each, skipping node_modules and .git) and runs line regexes. high rules: injection phrases, bidi and tag unicode, a download from a bare ip, paste or short-link host piped into a shell, request-catcher hosts and a secret file or env dump sent with curl or nc in the same line. medium rules: any other pipe-to-shell, zero-width chars inside words, tunnel and chat webhook urls, `--dangerously-skip-permissions` or `Bash(*)`, base64 blobs over 400 chars. a hit wrapped in quotes or backticks counts as a skill quoting the trick, and "without telling the user" after a never or not counts as protective. results are cached per file by size and mtime in `safety-cache.json`

on build a skill with a high finding, unless its in `trust`, is taken out of the leaves and the pins, so it leaves the hubs and the index and gets `user-invocable-only`. `safety.json` holds every finding and `quarantine.json` lists quarantined skills by path and name for the same PreToolUse hook that handles rivals. quarantine wins if a skill is in both

## lint and budget

`lib/lint.mjs` checks each canonical leaf: body over 2,500 tokens (chars / 4), description missing, under 60 chars, over 1,536 or without a "use when" style cue. the budget is `skillListingBudgetFraction` (default 1%) of `contextWindow`. hub descriptions get `(budget × 0.9 − pinned skills) / hubs` chars each, between 250 and 1,000

## refresh

the SessionStart hook compares mtimes of skill folders with `manifest.json`. if something is newer it starts a detached background build and returns right away

## files

```
~/.claude/rwrapper/
  config.json            optional settings
  manifest.json          stats from the last build
  cache.json             scan cache
  route.json             router index
  route.idx              the same index, laid out for the prompt hook
  graph.json             tree as a graph
  settings.proposed.json what apply would write
  state.json             what apply did write (only while applied)
  hubs/                  built hub skills
  tree/                  subsection files
  backups/               settings.json copies
```
