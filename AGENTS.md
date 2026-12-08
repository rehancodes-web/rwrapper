# notes for coding agents

- zero dependencies, node 18.17+, ES modules only. dont add packages
- run `node --test test/rw.test.mjs` and `node scripts/check.mjs` after any change
- routing changes need `node bin/rw.mjs eval` numbers before and after
- `lib/settings.mjs` is the only code allowed to write `settings.json`, and undo has to stay exact
- the hook in `lib/route.mjs` must never throw, never print on a weak match and never take more than a few ms
- every version bump touches `package.json`, `.claude-plugin/plugin.json` and CHANGELOG.md together
- tests use a temp home with `--home` and `--out`, never the real `~/.claude`
