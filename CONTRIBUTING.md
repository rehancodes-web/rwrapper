# contributing

thanks for looking. rwrapper is plain Node with zero dependencies and i want to keep it that way, so please dont add packages

## setup

```
git clone https://github.com/rehancodes-web/rwrapper
cd rwrapper
node --test test/rw.test.mjs
npm run demo
```

node 18.17 or newer. nothing to install

## before a pr

- `node --test test/rw.test.mjs` and `node scripts/check.mjs` both pass
- if you touched routing, the taxonomy or the stemmer, run `node bin/rw.mjs eval` before and after and put both summary lines in the pr. a change that gets one prompt right and two wrong doesnt go in
- new prompts for `test/prompts.json` are very welcome, especially ones the router gets wrong now. same for chatty or meta prompts in `test/negatives.json` that it fires on
- add a line to CHANGELOG.md under the next version

## where things are

- `bin/rw.mjs` the cli
- `lib/scan.mjs` + `lib/scan-worker.mjs` read every SKILL.md over worker threads with an mtime cache
- `lib/analyze.mjs` dedupe, merge, placement, clustering, pins
- `lib/taxonomy.mjs` the 10 sections and their keywords, this is the file most prs touch
- `lib/rank.mjs` learned order for the router's matches, weights from `scripts/train-rank.mjs`
- `lib/compile.mjs` hub skills, tree files, route.json, route.idx, graph.json
- `lib/route.mjs` the prompt hook
- `lib/settings.mjs` apply and undo, the only code that writes to `settings.json`
- `docs/ARCHITECTURE.md` how all of it fits together

## rules for code that touches settings.json

apply has to stay exactly reversible. undo must leave `settings.json` byte for byte the same as before apply when nothing else changed it, and the test for that has to keep passing. anything new that apply writes goes into `state.json` so undo knows to take it out

## website skills

new third party skills only go into `branches/website` if they come with a LICENSE or NOTICE file, and they get a line in `NOTICE`. `scripts/check.mjs` fails otherwise

## releases

see [RELEASING.md](RELEASING.md)
