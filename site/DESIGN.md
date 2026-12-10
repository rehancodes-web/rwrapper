# rwrapper site design

## Positioning (rbrand)
For Claude Code users with hundreds or thousands of skills who watch the wrong skill get picked, rwrapper is the local skill router that shrinks the always-on listing to 11 hub skills and points each prompt at the right one, unlike trimming the listing down to names, which drops what a skill is for.

Pillars, each with its proof:
1. **Less context.** The listing went from about 122k tokens to 1.8k, and a session starts at 28-33k instead of 74.6k.
2. **The right skill.** 84% top 3 and 91% right hub, against 59% for names alone, and 0 of 20 chatty prompts trigger it.
3. **Nothing leaves the machine.** No model calls, zero dependencies, and undo is exact.

Objections:
- "Will it break my setup?" `apply` shows the changes first, backs up settings.json, and `undo` restores it exactly.
- "Will my hidden skills disappear?" They stay in the / menu.

## Voice (rbrand, from README.md)
The author writes lowercase, with short plain lines, few full stops, real numbers and names, and reasons tucked in with "so". Proper nouns keep their capitals (Claude, Claude Code, GitHub). No hype words, no "seamless", no not-X-but-Y lines.

## Direction (rbrand, rantislop)
The page is built out of the product's own data: the listing as a wall of real skill names, and the tree as a real outline you can open. It's a light, cool page with a dark ink color for terminal output. Boldness goes in one place: the hero wall of 1,950 names, where everything dims except the 11 hubs.

The plan was checked against the anti-slop list, and these changed:
- The particle canvas from the first version was replaced by real names. Dots could describe any product; names can only describe this one.
- A dark hero was dropped, since near-black with one accent is a known cluster. The hero is light and the dark is kept for real terminal output.
- No cream: the logo's orange on cream is the terracotta cluster, so the paper is a cool grey.
- No identical feature cards: the tools are a single terminal transcript.

## Tokens (rdesignsystem)
| token | value | use |
|---|---|---|
| --paper | #eef1f4 | page |
| --paper-2 | #e2e6ec | quiet surfaces |
| --ink | #10141c | text, terminal ground |
| --ink-2 | #1a2030 | raised terminal surface |
| --muted | #566072 | secondary text, 5.6:1 on paper |
| --line | #cdd3dc | rules |
| --orange | #e8613a | root, accent fills (logo) |
| --orange-text | #b23f1c | orange text on paper, 5.4:1 |
| --blue | #2f6fde | hubs (logo) |
| --blue-text | #2257bd | blue text on paper, 5.9:1 |

Spacing is on a 4px base. Radius: 8 for chips, 14 for panels, 999 for pills. Shadows: one soft level for panels.

## Type (rtypography)
- **Register:** industrial and technical, but warm.
- **Faces:** Mona Sans, a variable sans (wdth 75-125, wght 200-900, OFL), used for everything, with wide 800 for display and condensed for the name wall. JetBrains Mono (OFL) only for real commands and output.
- **Scale:** ratio 1.333, display set fluidly with clamp up to 6rem.
- **Loading:** fonts come from Google Fonts CSS with `display=swap`, which is a known deviation from self-hosting. Self-hosting would need the font files downloaded into the repo, so it's left for later.

## Motion (rmotion)
- **Tier:** rare, the marketing hero. **Purpose:** explanation.
- **The hero sequence, about 2.3s:**
  - 0-900ms: the wall reveals top to bottom (clip-path)
  - 1200ms: non-hub names dim (opacity, 700ms ease-out)
  - 1400ms: hub names light up and the counter changes
- **Everything else:** CSS transitions under 300ms for UI, and bars that grow once when seen.
- **Reduced motion:** the end state is shown with no movement.

## Revision, 9 Dec 2026: lighter look
- Taken as loose inspiration from getgraphify.com, with no shared assets, copy or layout: a centred hero over a live product window, a tangle-to-branches line drawing, one strike and marker line, and an FAQ.
- Paper is now near-white #fbfbfa, ink #111, lines #e3e3e0. Orange stays for the root, the install button's hover and search hits.
- Headings are Mona Sans 560 at normal width instead of 800 wide.
- The name wall hero was replaced by `hero-graph.js`: a force layout of the root, 11 hubs and 90 sections, with the 1,262 skills placed around their section. It has a hub filter, skill search and draggable nodes.

## Revision, 9 Dec 2026: own look
- The getgraphify.com-style parts came out: the centred hero with a pill over a product window, the strike-and-marker statement with the tangle drawing, the pastel feature cards, the dark closing band with the giant wordmark, and the labels above headings.
- In their place: a split hero where a live panel types a real prompt and walks root → hub → section → skill to the hook line Claude sees, and a wall of all 1,950 public skill names that a switch collapses to the 11 hubs.

## revision, 9 dec 2026: Pip's sorting office

the owner said the plain look read as generated and asked for something playful, animated and with a mascot. the page now lives in one world: a post office sorting room.
- Pip, a round yellow sorter in an indigo postal cap, drawn as inline SVG so the eyes, arms and body move on their own. Pip blinks, follows the pointer, waves on load, leans toward the hole a prompt belongs in and hops when the slip lands
- the hero cabinet is the author's real 11 hubs as pigeonholes, with paper stacks sized by skill count
- the routing slip is real `rwrapper route` output for the sample prompts. a typed prompt gets an in-browser guess from skill and section names, stamped GUESS so it can't pass for the real router
- Pip shows up three more times: squashed under the full listing and fine again on the 11 hubs, waving at the install section, and in the footer
- palette: periwinkle paper #f1f2ff, indigo ink #1b1a5e, ultramarine #3d4bff, sunflower #ffd23f, bubblegum #ff86c1. type: Bricolage Grotesque, condensed and heavy for headings
- reduced motion: Pip stays still, the slip and stamp appear without moving

## revision, 10 dec 2026: dark technical
- Pip and the sorting office are gone. the hero is now a live route: a real prompt types in, the hook lights the hub, then the branch, then the top 3 skills with their real scores, wired together with animated SVG lines
- palette: near-black #06080d with blue #5b8cff, cyan #38d6ff for routing, orange #ff7a45 for the picked skill, green #3ddc97 for done. faint grid behind the hero
- type: Geist for text and headings, Geist Mono for commands, scores and labels
- new sections: why it matters (three pains with real numbers) and what happens when you install (six-step timeline next to what the next session looks like)
- the 3D graph keeps its data and steps, recoloured for the dark background
- reduced motion: the route shows its end state without typing or moving wires

## revision, 10 dec 2026: terminal session
- the whole page is one terminal session. each section is a real rwrapper command (`build`, `why`, `route`, `tree`, `install`, `eval`, `--help`, `flow start web`) with its output underneath
- tokens are the ANSI roles, not one accent: red for before and cut, green for after and done, yellow for numbers and the guess tag, blue for hubs, magenta for skill names, cyan for commands and links, orange for the root and the caret. ground #121419, text #e7e9ee, dim #9ba3b4 at 7:1
- type: JetBrains Mono for everything, since the medium is a terminal. 800 for headings
- the one moment is the hero build output printing line by line and the listing meter shrinking from ~122k to ~1.8k. everything else is still until you use it
- the 3D graph (graph.js) is gone. the tree is now a real expandable outline with grep, and routing takes typed prompts with an in-browser guess marked as one
- reduced motion: all output shows at once

## revision, 10 dec 2026: sell it
- the owner said the terminal page was boring, with no picture of what happens, and asked for a page that markets the product
- hero is now a canvas stage built from the real library: 1,869 skill dots packed into the listing budget with everything past the cut line in red, then they fly into 14 hub clusters around an orange root, then real sample prompts fire a beam from the root to a hub and to the skill, with its real score. phase chips and a token meter (122,000 → 1,800) say what's happening. it has a pause button and stops when offscreen; under reduced motion it shows the routed state
- headline: "Claude has 1,974 skills. It can't see most of them." in Archivo at 900 and wide. JetBrains Mono only for commands, names and numbers
- new sections: four big numbers, a before and after of what Claude reads at session start (a scrolling wall of real names with cut descriptions next to the 14 hubs), a route pipeline that lights prompt → hook → hub → branch → skill, and six features each led by a real number
- palette: ground #0b0c10, orange #ff7a45 for the root and the main action, blue for hubs, violet for skills, red for cut, green for after, 14 hub colors in the stage
