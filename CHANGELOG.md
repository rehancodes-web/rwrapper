# changelog

every version that changes what the plugin does gets a bump in `.claude-plugin/plugin.json` and `package.json`, otherwise `claude plugin update` keeps the old copy

## 0.14.0 · 2026-12-19

- new ranker. word matching still picks 60 skills, then nine learned weights put them in order by how much of the request a skill covers, words sitting side by side, where they match and what the rest of the shelf looks like. `scripts/train-rank.mjs` learns them from the tuning half and they stay close to the old formula unless the evidence is strong. still no model and no dependency. with the deeper reading below, right skill first went 49% to 55% on 1,179 listed jobs and 35% to 38% on 157 quoted requests, all on skills i didnt tune on
- `rwrapper find "<words>" "<other words>"` searches with several wordings at once and merges them. Claude is told about it at session start and in every hub, so when the hook stays quiet or misses it can ask again in the words a skill author would use
- the hook names up to five candidates instead of one and lets Claude pick, and says the shared folder once. when it speaks on an unseen request the right skill is in the list 77 to 78% of the time
- the router reads the first 900 words of a skill instead of 220
- small hubs list every skill they hold, with its path. any group over 8 skills used to be hidden in a second file, so rtokens showed 4 of its 40. groups go inline smallest first until the hub reaches about 4,000 tokens, which covers every hub up to 79 skills on my library
- the prompt hook is faster on a big library, 272 ms to about 175 ms on my 3,763 skills and around 110 ms of that is Node starting. it was parsing all of route.json on every prompt, even for "thanks". the build writes route.idx next to it now and the hook only reads the parts it needs. if the two files ever stop matching it goes back to route.json
- graphify is opt-in now. `rwrapper graphify on` or `install --graphify` sets it up, nothing gets installed otherwise. if an older version installed it and you kept it, it stays on. 0.13 wrote `"graphify": true` into every config even after `--no-graphify`, so an old no still counts as a no and updating never installs it
- new eval on requests other people wrote, `scripts/trigger-eval.mjs`: it hides example requests and "when to use" jobs from the index, then routes them. half the skills are for tuning and half for reporting. lines pasted into several skills are left out since nobody could say which one they mean, and a skill merged into a combined one counts under its new name
- `scripts/ab-bench.mjs` runs the same prompts through Claude with and without rwrapper in two throwaway folders
- 60 more chatty prompts in test/negatives.json, 80 in total. the hook fires on 2
- tried and left out: a synonym list, related words learned from the library itself (LSA), a small neural ranker, and "is in English" as a ranking signal, which only looked good because the test requests are in English
- a Codex install copies whatever the hook imports instead of a fixed list of files
- the README is short now and the detail moved to docs/GUIDE.md

## 0.13.1 · 2026-12-12

- the router ranks by shelf as well as by skill now. a shelf scores by its best three matches and each skill ranks on a blend of its own score and its shelf's, so one rare word cant drag in a lone skill from the wrong place ("build an mcp tool that queries our jira" used to go to jira-expert). scores themselves dont change, so the hook fires on the same things it did
- wrote 40 new prompts in test/heldout.json before touching the router and only checked them after. with every pack installed, right shelf first went 63% → 68% and right hub 78% → 83%. on the packs alone 65% → 68% and 85% → 88%, the 32 tuning prompts went 72% → 75% there and stayed the same on my library, the demo library didnt move
- eval counts a pack's renamed copy of the wanted skill as right (ecc-django-tdd-2 for django-tdd), takes shelf labels like `sub:media/video`, and the names-only baseline gets shelf info too. with the copies counted my library is 72% first and 84% top 3 on the 32 prompts, it was showing 69% and 81%
- tried and left out: normalising each field by its own length (BM25F) was a wash, and firing a little under the bar when the top three agree caught 2 more quiet requests but also fired on "what did you change in the last commit". the hook still stays quiet on 10 of the 40 held-out requests

## 0.13.0 · 2026-12-12

- Codex support. `rwrapper install --codex` indexes `~/.codex/skills` into `~/.codex/rwrapper` and adds a local UserPromptSubmit command to `~/.codex/hooks.json`, which you trust in Codex `/hooks`. `--native-hubs` also writes one small guide skill per hub, and uninstall only removes the guides that still match the hash they were written with. build, tree, route, eval, safety and config take `--codex` too, and a Claude build refuses an output folder that holds a Codex index and the other way round
- the Codex hook splits a prompt into job stages and points at every skill a stage needs, so "clean this spreadsheet and make a pitch deck" gets data, slides and investor skills together. `route --codex --plan "<prompt>"` previews it
- web jobs get role groups (UX, visual direction, UI system, copy, frontend, motion, accessibility, QA and so on) and hubs list the job stages that fit them, plus a web development workflow page in the tree
- rmotion has a web effects reference now: particle lettering, glass breaking into dust in the swipe direction, soft edges, pointer hands, endless galleries and exploded diagrams, each with a reduced motion path
- undo only puts an override back if it still says what rwrapper wrote, so a skill you changed by hand after install stays the way you left it. undo and apply also stop on a settings.json whose skillOverrides or permissions isnt an object, before touching anything
- an empty settings.json still counts as no settings at install, but at undo it stops, since a blank file after install means something wiped it
- `flow stop` deletes only flow.json and leaves anything else you put in the project's .rwrapper folder
- writes that cant replace a locked file on Windows now fail with an error and leave the old file, instead of falling back to a plain write that could leave half a file
- the router looks up unknown long words by the prefix lengths the index actually has instead of trying every length, and reloads route.json each time instead of keeping a stale copy
- 55 tests, routing unchanged at 81% top 3 on my library

## 0.12.0 · 2026-12-11

- `install` pins the plugin now. the hooks run a copy of the version you installed and nothing new reaches them until you run install again. `install --follow` is the old behaviour, and `--pin` still works but does nothing extra
- the marketplace entry points at the exact commit of the latest release tag, ref plus full sha, so `/plugin` users and `--follow` only ever get a tagged release that passed CI, never a push to main. `scripts/pin-marketplace.mjs` moves it after each tag and `check.mjs` fails if the sha isnt the commit the tag names
- every pack is pinned to the commit i scanned it at. `pack add` fetches that commit and stops if git gives back anything else, `pack add --latest` takes the newest one and says so. `packs-health.mjs --latest --bump` moves the pins only after showing what the scan finds in the new commits
- the safety scan reads every file now, not just text ones, up to 2,000 files a skill instead of 200. a compiled program, a text file over 512KB, a folder too big to walk and a symlink out of the folder used to be skipped without a word, now each one is a finding
- a quoted or backticked hit used to be dropped. in scripts it counts like any other line now, in docs it counts as medium so its reported but not quarantined
- curl or wget piped into a shell from a host it doesnt know is high now, so its quarantined. well known installers like astral.sh or rustup stay medium, and piping data into a local script like `| python3 parse.py` doesnt count since nothing downloaded runs
- 2 new rules: decoding a payload and running it (`eval(atob(...))`, `exec(b64decode(...))`), and reverse shells. detection regexes inside security tools dont trip the pipe rules anymore
- on all 25 packs thats 42 of 2,086 quarantined instead of 26, and 53 of 3,724 on my whole library. routing didnt move, 97% right hub and 81% top 3 on my 32 prompts. a cold scan of my library takes 40s instead of 25s, after that the cache makes it near free
- `"strictSafety": true` in config.json quarantines on medium findings too, `"readRules": false` applies without the 4 Read rules
- the first session after graphify gets installed in the background, Claude says once what went in, which version, from where and with what. the output goes to `~/.claude/rwrapper/graphify.log` instead of nowhere. graphify still installs without asking
- a test now fails if `learn` or anything it imports loads a network or process module

## 0.11.3 · 2026-12-10

- a build from an older copy no longer overwrites a tree a newer version wrote. updating to 0.11.2 while other Claude Code sessions were open left a tree built by 0.11.1, because a session still running the old plugin rebuilt in the background right after install. the older copy now says so and leaves it, `--force` overrides

## 0.11.2 · 2026-12-10

- with all 25 packs in, the listing went over budget: 2,459 tokens on a 2k budget. the hubs were only 813 of it, the rest was 12 pack skills kept listed because their frontmatter has hooks, an agent or context: fork. those now stay listed only once you've used one. until then they sit behind their hub with a note telling Claude to have you run /name. your own skills keep the old rule. back to 1.8k
- known: on my library with every pack in, routing top 3 is 81% on my 32 prompts. 4 of the 6 new misses are fine pack skills the answer key doesnt know (gstack-review for a PR review, diagramming-code for mermaid), 2 are real misses

## 0.11.1 · 2026-12-10

- "All skills" is the first answer in the question again and marked recommended, since the listing stays at about a dozen hubs however many skills come in. the project match moved to second as "Just what fits this project", then pick domains, then just mine

## 0.11.0 · 2026-12-10

- skills that fit two hubs about as well show up in both. the router keeps one home, the second hub lists them under "also relevant here". on the 25 packs that's 200 of 2,016 skills, and it rescues 32 that were filed in a hub the pack authors wouldn't pick: 88.2% → 91.1% reachable. 93.0% → 93.8% on my library. listing size and routing unchanged. `alsoRatio` in config.json tunes it, 1.01 turns it off
- `rwrapper demo` graphs your skills (or the 35 bundled demo skills if you have under 20) into a temp folder and shows the hubs, the listing before and after and where 5 prompts would go, without touching ~/.claude. the demo skills ship in the npm package now
- measured graphify on code i didnt write: 16 questions over requests, express and gin, 34.5k tokens through the graph against 182.9k reading the 2 files each answer pointed to. right function named on 14 of 16
- accuracy numbers now also say how they look hub by hub, because 871 of the 1,128 pack labels are security: 92% averaged over hubs on the packs, 94% on my library

## 0.10.0 · 2026-12-10

- the first question looks at the project you're in and puts "Recommended for this project" first. it reads file names and package.json, requirements.txt and pyproject.toml only, nothing gets run, so a Next.js app with Supabase gets coding, web and data (904 skills) instead of all 2,086. empty folders and your home folder get no pick
- small libraries hear where the saving is: graphify. measured on this repo, 6 code questions took about 12.6k tokens through `graphify query` against 52.7k reading the 2 files each answer pointed to
- the hook reads its input once and shares it, the first session read it twice before

## 0.9.2 · 2026-12-10

- rmisc branches got named after a run of Japanese text when a cluster's skills only had a Japanese description (one showed up as `gateguard-およびllm…` in the hub listing). branch names take plain latin words only now
- install's pack message lists the 8 domains with skill counts and sizes and shows `pack add all` and `pack add code data`, it still said pack add fetches everything

## 0.9.1 · 2026-12-10

- the new weekly pack check caught career-ops on its first run: its SKILL.md is a symlink, so Linux got 0 skills and Windows got a 43 byte file holding only a path. the pack now points at the real folder, and a SKILL.md that is a link, or only a link's path, is never counted as a skill

## 0.9.0 · 2026-12-10

- the first question has three answers now: all skills, pick domains, or just mine. domains are coding, security, data and databases, web and UI, documents, product and marketing, video and token savers, and each one shows its skill count and size, measured on a real download (2,086 skills and 130 MB for all of it). `pack add` takes domains too, `pack add code data`
- `pack list` is grouped by domain with the skill count of every pack
- after a download the safety scan says in plain words which new skills it held back and why, grouped by reason, with how to look and how to let one in. the two security packs hold back 22
- the first session after setup gets one line from Claude: how many skills went into how many hubs, the listing before and after, and how to undo
- a plugin-only install says up front that graphify is being installed and that `rwrapper graphify off` removes it. `graphify on` turns it back on
- new `rwrapper report` prints counts only, no skill names, paths or prompts, for a new usage report issue form. with `learn` turned on it adds how often Claude used the skill the hook named
- a weekly packs workflow fetches every pack and fails if one comes back empty or under half its listed size, so a repo that moves its skills shows up within a week instead of when someone notices

## 0.8.1 · 2026-12-10

- 38 more subsections, about 140 now. code got refactoring and legacy, profiling, async and concurrency, shell and CLI, desktop apps, editor extensions, compilers and WASM, embedded and robotics, auth, payments, queues and realtime, caching, search engines. cyber got threat modelling, bug bounty, mobile app security, secrets, AI and LLM security, scanning your own app. data got vector DBs, NoSQL and graph DBs, MySQL/SQLite/ORMs, stats and forecasting, MLOps, fine-tuning. devops got serverless, SRE, GitOps, FinOps, backups. agents got RAG, browser agents, voice agents, web got CMS, i18n and PWAs, docs got LaTeX and API docs
- on the 25 packs 125 skills moved into those new branches instead of sitting in big mixed ones. right hub stays 88% there and 93% on my library, routing unchanged at 81% top 1 and 94% top 3
- hub descriptions share one budget, split by how many subsections each hub has, and name the biggest ones that fit with "and N more" for the rest. before, every subsection name went in whatever the budget said, and with the new ones rcode hit 602 chars and the listing went over 2k. its 1.8k now

## 0.8.0 · 2026-12-10

- every library gets asked once now, not only ones under 300 skills: "All skills" or "Just my N skills", as a question Claude asks with buttons. nothing gets downloaded unless you pick all skills, and both answers apply the tree
- 9 more packs, 25 in all and about 2,100 skills: superpowers, wshobson/agents, alirezarezvani/claude-skills, K-Dense scientific skills, supabase, neon, an Excel pack, Anthropic-Cybersecurity-Skills and trailofbits. packs are shallow sparse clones now so the big repos dont pull their whole history, and gstack works again after it moved its skills to the repo root
- 3 new hubs: `rcyber` (14 subsections from appsec to GRC), `rdata` (SQL, Postgres, DB design, spreadsheets, financial models, analysis, charts, ML, pipelines) and `rdevops`. docs split office into PDF and Word, research got biology and chemistry
- placement scores whole sections instead of the single best subsection, with a few core words per section, then a nearest-neighbour vote (9 most similar placed skills) for what the keywords miss. on all 25 packs it went from 63% to 88% in the right hub, on my own library 91% to 93% (checked against 128 i sorted by hand). routing top 3 went 91% to 94%, still 0 of 20 false fires
- grown hubs skip words that are mostly verbs ("analyzing", "detecting") and stop at 4, the big pack library was growing 18 junk hubs like `ranalyz`
- plugin-only installs set themselves up: the first session builds the graph in the background, installs graphify (skipped with `"graphify": false`) and asks the question
- hub descriptions start shorter so 14 hubs still fit the 2k listing budget
- 25 skills from the cyber pack get quarantined by the safety scan, theyre attack tooling docs so the patterns fire. they stay in the / menu, `rwrapper safety` shows why and `rwrapper trust` lets them in

## 0.7.0 · 2026-12-10

- install now installs graphify too (Apache-2.0, pinned to 0.9.100) with uv, pipx or pip, whichever is there, and runs graphify's own installer for its Claude skill. if you already have it nothing changes. `--no-graphify` skips it
- graphify is the default for looking around code: at session start Claude gets told to query the project's graph before opening files, or to build one with `graphify update .` (about 3s, no model calls) when theres none yet. quiet in folders that arent projects and in your home folder, off with `"graphify": false` in config.json
- if the installer's bin folder isnt on PATH yet, rwrapper finds graphify there and gives Claude the full path
- uninstall takes graphify out only if rwrapper installed it
- check.mjs makes sure the graphify code only ever starts graphify, uv, pipx or python

## 0.6.0 · 2026-12-10

- hubs grow from what you have installed. 6 or more skills in a field the built-in sections dont cover get their own hub (8 game skills became `rgame`), and built-in hubs holding only 1 or 2 of your skills fold into `rmisc` once you have 30+
- placement is stricter: the subsection word has to be in the skill's name or twice in its description, so game skills stopped getting spread over 5 hubs by one stray word
- rwrapper stopped reading its own installed hubs back in as skills. on my library that was 11 fake entries, and one of them grew a bogus `rcouncil` hub
- the tree's subsection words now count a little in routing. on my library top 1 went 78% to 81%, top 3 84% to 91%, right hub 91% to 97%, hook silent on 1 of 32 instead of 4, and still 0 of 20 false fires
- `rwrapper eval` skips prompts whose expected skills arent installed, and takes `--prompts <file>`. the demo library has its own answer key in `examples/demo-prompts.json`: 81% top 1, 84% top 3, where the old key scored it 66% because it asked for skills only my machine has
- new `rwrapper pack` command: list, add, remove or say no to 16 public skill packs. they're fetched from their own GitHub repos with git, keep their license and a file saying the repo and commit, and `pack remove` only deletes folders it added. libraries under 300 skills get asked once by Claude at session start (up to 3 sessions if theres no answer) and once at the end of install
- skill names, paths and descriptions are cleaned before they go into hub files or the hook line: no line breaks, control characters, zero-width or bidi marks, or backticks, and names keep plain name characters only
- the Read rules are narrower: plugin skill folders only (`plugins/cache/*/*/*/skills/**`) instead of all plugin code, and rwrapper's hubs and tree instead of its whole folder. all 1,251 skill paths on my machine are still covered
- `scripts/check.mjs` fails if anything in `bin/` or `lib/` loads a network module, calls fetch or starts a program other than node, claude or git (git only in the pack code)
- `install --no-website` skips the website branch, and install now says how many files and scripts that branch has. `install --pin` installs the plugin from a local copy of that version so it doesnt follow new releases
- `learn` says what it reads and keeps and asks before reading your session logs, once. `--yes` for scripts
- on Windows the `claude` cli calls quote paths with spaces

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
