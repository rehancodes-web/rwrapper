# releasing

1. bump the version in `package.json` and `.claude-plugin/plugin.json` (same number in both)
2. add a `## x.y.z · date` section to CHANGELOG.md
3. `node scripts/check.mjs` and `node --test test/rw.test.mjs`
4. commit, then `git tag vx.y.z` and `git push --follow-tags`
5. the release workflow checks the tag matches, runs the tests, makes the github release from the changelog section and publishes to npm with provenance. without an `NPM_TOKEN` it skips npm with a warning, and it can be rerun later from the actions tab with the tag
6. plugin users get it with `claude plugin marketplace update rwrapper` then `claude plugin update rwrapper@rwrapper`

the npm publish needs an `NPM_TOKEN` secret in the `npm` environment, or trusted publishing set up for this repo on npmjs.com
