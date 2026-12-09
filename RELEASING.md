# releasing

1. bump the version in `package.json` and `.claude-plugin/plugin.json` (same number in both)
2. add a `## x.y.z · date` section to CHANGELOG.md
3. `node scripts/check.mjs` and `node --test test/rw.test.mjs`
4. commit, then `git tag -a vx.y.z -m vx.y.z` and `git push --follow-tags` (it has to be an annotated tag: `--follow-tags` skips plain ones, and then the release never starts)
5. the release workflow checks the tag matches, runs the tests, makes the github release from the changelog section and publishes `@rehancodes-web/rwrapper` to npm with provenance. if that version is already on npm it skips the publish, and a failed run can be rerun from the actions tab with the tag
6. plugin users get it with `claude plugin marketplace update rwrapper` then `claude plugin update rwrapper@rwrapper`

npm publishing uses trusted publishing, no token. npm trusts `release.yml` in this repo running in the `npm` environment, set up with:

```
npm trust github @rehancodes-web/rwrapper --file release.yml --repo rehancodes-web/rwrapper --env npm --allow-publish
```

renaming the workflow file or the environment breaks it until the trust is redone (`npm trust list`, `npm trust revoke --id <id>`, then the command above)
