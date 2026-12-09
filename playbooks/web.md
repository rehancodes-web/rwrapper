## Playbook: building a whole site

Use this order when the task is a full site or a redesign. For a single change, skip to the row above that fits. Each step names the skill to Read; the paths are in the lists above.

Track the run so no stage gets dropped between prompts: in the project folder run `{{rw}} flow start web`. The prompt hook then names the stage the project is on every turn. Finish a stage with `{{rw}} flow done <n>`. When a check (accessibility, QA, the anti-slop pass, code review) finds a problem from an earlier stage, run `{{rw}} flow back <n> --note "what broke"` so that stage and the check both run again. For a later redesign or restyle, run `{{rw}} flow redo 3`.

1. **Discovery**: who it is for, the one action a visitor should take, constraints. Read `rdiscovery`. No brief yet: ask before designing.
2. **Brand and voice**: positioning, tone and words to avoid. Read `rbrand`.
3. **Direction**: pick one committed visual world and say it in a sentence. Read `rantislop` (it calls `impeccable` and `taste-skill`).
4. **Design system**: tokens for color, type and spacing, plus the component library choice. Read `rdesignsystem`, then `rtypography`.
5. **Copy**: write real copy before laying out sections. Read `rcopy`, and `rhumanize` for anything that will be read as the owner's words.
6. **Build**: components, routing, state and data. Read `rfrontend`. Forms: `form-validation-architect`.
7. **Imagery**: real photos or generated images, never empty gray boxes. Read `rimagery`.
8. **Motion**: one authored moment, then small interaction states. Read `rmotion`.
9. **Accessibility**: keyboard, screen reader, contrast, reduced motion. Read `raccessibility`.
10. **Performance**: LCP, CLS, INP and bundle size. Read `rperformance`.
11. **SEO and metadata**: titles, schema, sitemap, OG images, favicons. Read `rseo`, then `rmetadata`.
12. **Legal**: cookie consent, privacy policy and terms whenever you collect data or add analytics. Read `rlegal`.
13. **Conversion and analytics**: CTAs, signup flow and event tracking. Read `rcro`, then `ranalytics`.
14. **Security**: headers, input handling and secrets. Read `rsecurity`.
15. **QA**: click every path in a real browser at three widths. Read `rwebqa`.
16. **Anti-slop pass**: run the `rantislop` review on the rendered page and fix what it finds.
17. **Code review**: Read `rcodereview`.
18. **Ship**: deploy, smoke test and watch. Read `rdeploy`.
