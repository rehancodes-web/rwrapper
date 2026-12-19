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

i had 1,985 skills installed when i started this and most of them never got used, now its 3,763. Claude Code gives the skill listing about 1% of the context window, so past a couple hundred skills the descriptions get cut and Claude is left guessing from names

rwrapper sorts every skill you have into a tree and lists about a dozen hubs instead, like `rwebsite`, `rcode` and `rmedia`. the rest stay in the / menu, and a hook names the best few candidates when a prompt clearly matches something

its plain Node with zero dependencies, it never calls a model, and one command undoes all of it. theres a [site](https://rehancodes-web.github.io/rwrapper/) that shows the sorting happen

## is it for you

- **under 200 skills**: probably not, your listing still fits
- **a few hundred or more**: yes, this is what its for
- **you want lots of skills but dont have them yet**: it can fetch 25 public packs and sort them in, only the ones you pick

## try it

see what it would do first, nothing in `~/.claude` changes

```
npx @rehancodes-web/rwrapper demo
```

then install it and start a new session. running it again later is how you update

```
npx @rehancodes-web/rwrapper install
```

to take it all off: `npx @rehancodes-web/rwrapper uninstall`

or as a plugin from inside Claude Code. `/rwrapper apply` shows what will change and asks before it touches anything

```
/plugin marketplace add rehancodes-web/rwrapper
/plugin install rwrapper@rwrapper
/rwrapper apply
```

<p align="center">
  <img src="docs/assets/demo.svg" alt="rwrapper build, route and explain in a terminal" width="720">
</p>

## what you get

- **a listing that fits**: hubs instead of thousands of cut descriptions
- **duplicates folded**: exact and near copies of a skill become one
- **a prompt hook**: up to five candidates on a strong match, silence on "thanks" or "push it"
- **a search for Claude**: `find` takes the job in a few different wordings, so when your words dont match a skill Claude can ask again in words that do
- **a safety scan**: prompt injection, hidden unicode, downloads piped into a shell and so on. risky skills get held back until you clear them. its pattern matching, so a clean scan isnt a guarantee
- **an undo**: `settings.json` is backed up first and goes back how it was

theres more in the [guide](docs/GUIDE.md): skill packs, rivals, learning from your own sessions, tracked website builds, Codex support and every command and setting

## whats in mine right now

counted on 19 Dec 2026 with 0.14.0 and all 25 packs in. 3,763 skills installed and 2,651 of them sit in the tree, under 15 hubs and 154 branches. 825 of the others are copies (510 exact, 315 near) and most of the rest do the same job as a skill i ranked higher or got combined into a website one

| hub | skills | whats in it |
|---|---|---|
| `rcyber` | 815 | pentesting, threat hunting, forensics, malware, compliance |
| `rcode` | 455 | git, testing, architecture, mobile, most languages |
| `rwebsite` | 191 | components, design, motion, SEO, accessibility, 3D |
| `ragents` | 187 | agents, evals, MCP servers, prompts, Claude tooling |
| `rworkflow` | 168 | planning, specs, brainstorming, project process |
| `rmedia` | 157 | video, audio, images, motion graphics |
| `rdata` | 119 | SQL, Postgres, Excel, analysis, ML |
| `rresearch` | 112 | science, biology, deep research |
| `rgrowth` | 96 | marketing, content, sales, launches |
| `rdevops` | 88 | Docker, Kubernetes, cloud, CI |
| `rbusiness` | 79 | finance, legal, operations, careers |
| `rmisc` | 76 | whatever fits nowhere else |
| `rdocs` | 61 | PDFs, Word, slides, diagrams, writing |
| `rtokens` | 40 | context and cost saving |
| `rsafety` | 7 | a hub it grew by itself |

the 25 packs hold 2,086 skills and about 130 MB, and you pick which ones you want

| pack group | skills | packs |
|---|---|---|
| security | 915 | 2 |
| coding | 675 | 4 |
| data and databases | 198 | 4 |
| product and marketing | 157 | 4 |
| video and motion | 58 | 2 |
| web and UI design | 31 | 4 |
| token savers | 28 | 2 |
| documents | 24 | 3 |

the safety scan read all 3,763, flagged 92 and is holding 1 back

## numbers

| | before | with rwrapper |
|---|---|---|
| every name and description | ~295k tokens | ~1.8k |
| hook time on a prompt, about 100 ms of it is Node starting | | ~175 ms |
| build with a warm cache | | 6 to 16 s |

routing, on requests i didnt write. `scripts/trigger-eval.mjs` takes example requests skill authors quote and jobs they list under "when to use", hides them from the index and routes them, with 2,839 skills to pick from. this is the half of the skills i never tuned on, next to the same test on 0.13.1's router

| | 157 quoted requests | 1,179 listed jobs |
|---|---|---|
| right skill first | 35% → 38% | 49% → 55% |
| right skill in the ones it can name | 48% → 58% | 65% → 77% |
| right skill named, when the hook speaks | 68% → 78% | 69% → 77% |
| hook speaks | 28% → 32% | 82% → 85% |

it fires on 2 of 80 chatty prompts like "close the issue". on 40 prompts i wrote myself and never tuned on, the right hub came first on 83%

### what isnt proven yet

- those numbers are about the router, not about Claude doing better work. `scripts/ab-bench.mjs` runs the same prompts through Claude with and without rwrapper, and i havent published a run yet
- when i replayed 2,282 of my own prompts on an older version, the hook would have spoken on 141 and i only ended up using the skill it named on 5. the hubs matter more than the hook
- the hook is word matching, so a request that shares no words with the right skill gets missed. thats what `find` is for, and i havent measured how often Claude uses it by itself

the rest, misses included, is in [docs/BENCHMARKS.md](docs/BENCHMARKS.md)

## privacy

everything runs on your machine, no telemetry and no API keys. the network is only used when you ask for skill packs or for the optional graphify add-on, and `node scripts/check.mjs` fails if anything else in the code could reach it. details in [SECURITY.md](SECURITY.md)

## contributing

prs welcome, especially prompts the router gets wrong. see [CONTRIBUTING.md](CONTRIBUTING.md), [how it works](docs/ARCHITECTURE.md) and the [changelog](CHANGELOG.md)

## license

MIT. a few skills inside `branches/website` are other peoples work under their own licenses, listed in [NOTICE](NOTICE)
