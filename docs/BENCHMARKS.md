# benchmarks

all numbers from my own machine (Windows 11, node 22), 8 Dec 2026, with the website branch on. rerun them with `rwrapper eval` and `rwrapper build`

## library

| | |
|---|---|
| skills scanned | 1,985 |
| exact duplicates | 384 |
| near duplicates (MinHash ≥ 0.62) | 230 |
| folded into website r-skills | 125 |
| not in English | 407 |
| canonical leaves after all that | 1,262 |
| hubs | 11 |

## listing size

the skill listing is what Claude Code puts in context every session so the model knows which skills exist

| | tokens |
|---|---|
| every name + description | ~121.7k |
| after apply (11 hubs + pinned skills) | ~2.9k |

the listing budget is about 1% of the context window, so before rwrapper nearly every description got cut and only names were left

## routing

32 real prompts in `test/prompts.json`, each labelled with the skills that would be right

| | top 1 | top 3 | right hub |
|---|---|---|---|
| names only (what the cut listing leaves) | 50% | 59% | |
| rwrapper router | 78% | 84% | 91% |

20 chatty and meta prompts in `test/negatives.json` ("thanks", "push it", "ok continue"): the hook fired on 0 of them. it stays quiet on 4 of the 32 real prompts too, because their best score is under 13

## live session

headless `claude -p` runs with the tree applied and the plugin on

- a new session started at 28k to 33k tokens of context instead of 74.6k
- on 4 of 6 test prompts the hook named the right skill (gsd-new-milestone, headroom, rlegal, investor-materials) and it got read straight away
- the other 2 guesses were wrong and Claude ignored them, which is why the hook line says to follow it only if it fits

## speed

| | |
|---|---|
| first build, 1,985 skills | 3.8 s |
| rebuild from the mtime cache | 1.1 s |
| hook per prompt | a few ms after node starts |
| demo build, 35 skills | 82 ms |

## known misses

- "text to speech" and "speech to text" prompts can swap, both share every word after stemming
- a translated copy of a skill sometimes ranks above the English one when the prompt uses a word only the translation keeps in English
