# How it works

`main.ts` reads my public git history, draws a disk, some drives, a rack, a power chart and a latency track into `out/`, and writes the profile README. It has no dependencies, Node 24 and git are enough.

```sh
node homelab/main.ts            # clone, count, draw (about a minute, needs `gh auth login` or GITHUB_TOKEN)
node homelab/main.ts --cached   # redraw from the last count, to work on the drawings
```

## When it updates

[A workflow](../.github/workflows/homelab.yml) wakes up every hour. It first asks the GitHub API for the latest commit of each repository and the number of pull requests, which takes a few seconds and no clones. If that matches [`out/state.json`](./out/state.json) it goes back to sleep. If something was pushed or merged it counts everything again and redraws. The first run of each day always redraws, because the head of the disk has moved.

If a run fails, the last good drawings stay where they are.

## What is counted

- **Only public repositories.** Private ones and forks are dropped before anything is cloned. This one is left out, or the robot would count its own work.
- **Commits** are the ones with my name as author on the default branch of my repositories and PoliNetwork's, archived ones included, without merges, each counted once. Many were typed by coding agents working for me, so read them as work done and not as lines I wrote by hand.
- **The disk** covers the last 53 weeks. A ring gets thick at a project's first commit in that time and thin again after its last. The brighter the mark, the more commits that day. Only the busiest projects have a ring, the number in the middle counts all of them.
- **The drives** are chosen by hand, with their descriptions, in `config.ts`. Lights and numbers come from the count.
- **The rack** comes from `git blame` on the source files of every active public PoliNetwork repository. Blank lines, lockfiles, generated files, data, migrations and prose are left out. The percentage in the heading is over all of them, while the units are only the repositories where about a thousand lines or more are mine.
- **Cheap power** is band F3 of Italian electricity bills: 23 to 7 every day, and all of Sunday. Public holidays are F3 on a real bill and are ignored here.
- **Latency** goes from opening to merging, over all my public pull requests that were merged.

Names, limits and exclusions are in [`config.ts`](./config.ts).

## Things to know before changing it

- SVGs in a README cannot load fonts, so a subset of [Bricolage Grotesque](https://github.com/ateliertriay/bricolage) ([OFL](./fonts/OFL.txt)) is embedded in each one. `fonts/widths.json` holds its advance widths, used to fit and wrap text.
- A picture in a README can only have one link, so every drive, port and rack unit is a picture of its own. `align="top"` is what lets the units sit on top of each other without a gap.
- Animations are CSS only and stop for readers who ask for reduced motion.

The idea of a profile drawn from git history comes from [Linea Corallo](https://github.com/lorenzocorallo/lorenzocorallo) by Lorenzo Corallo.
