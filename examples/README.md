# demo library

`demo-home/.claude/skills` has 35 small made up skills across every section, plus one near copy (`seo-audit-2`), so the tree can be tried without touching your own `~/.claude`

```
npm run demo
```

that builds into `examples/demo-home/.claude/rwrapper` (git ignored) and prints the tree. then try

```
node bin/rw.mjs route "add a cookie banner for EU visitors" --home examples/demo-home --out examples/demo-home/.claude/rwrapper
node bin/rw.mjs explain seo-audit-2 --home examples/demo-home --out examples/demo-home/.claude/rwrapper
node bin/rw.mjs apply --home examples/demo-home --out examples/demo-home/.claude/rwrapper
node bin/rw.mjs undo --home examples/demo-home --out examples/demo-home/.claude/rwrapper
```

apply and undo there only change `examples/demo-home/.claude/settings.json`

what it gave on my machine

```
rwrapper build: 35 skills in 82 ms
  unique bodies 35 · exact dups 0 · near dups 1 · merged into r-skills 0 · non-English 0
  tree: 10 hubs → 34 canonical leaves

> add a cookie banner for EU visitors
 20.52  cookie-banner                      rwebsite › legal
> pin the hero and scrub it on scroll
 16.21  gsap-scroll                        rwebsite › motion
> thanks that worked
no match
```

a library this small scores lower than a real one, so the hook threshold of 13 is tuned for hundreds of skills, not 35
