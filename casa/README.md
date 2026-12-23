# How the house works

`main.ts` reads my public git history, draws the house, the meter, the floor plan and the stairs into `out/`, and writes the profile README. It has no dependencies, Node 24 and git are enough. [A workflow](../.github/workflows/casa.yml) runs it twice a day.

```sh
node casa/main.ts            # clone, count, draw (a minute or two, needs `gh auth login` or GITHUB_TOKEN)
node casa/main.ts --cached   # redraw from the last count, to work on the drawings
```

## What you are looking at

| In the drawing | In the data |
| --- | --- |
| A window | A public repository I started, oldest at the bottom left |
| Light on, light off, shutters closed | Last commit within 7 days, within 90, longer ago |
| A flower pot | 50 commits, up to four pots |
| The washing | Languages, by how many of my commits touched them |
| The shop | PoliNetwork repositories I committed to, yellow if it was this week |
| The house number | How many windows there are |
| Smoke from the chimney | A commit in the last 24 hours |
| Day or night | Your GitHub theme |
| The moon | Tonight's real phase |
| The flowers and the tree | The season in Milan, with fairy lights in December |

The cat is just the cat.

## How it is counted

- **Only public repositories.** Private ones and forks are dropped before anything is cloned.
- **Commits** are the ones with my name as author on the default branch of my repositories and PoliNetwork's, without merges, each counted once. Many were typed by coding agents working for me, so read them as work done and not as lines I wrote by hand.
- **The cheap rate** is band F3 of Italian electricity bills: 23 to 7 every day, and all of Sunday. Public holidays count as F3 on a real bill and are ignored here.
- **Thousandths** come from `git blame` on the source files of every active public PoliNetwork repository. Blank lines, lockfiles, generated files, data, migrations and prose are left out.
- **Pull requests** are timed from opening to merging, over all the public ones that were merged.

Names, thresholds and exclusions are in [`config.ts`](./config.ts).

## Things to know before changing it

- SVGs in a README cannot load fonts, so a subset of [Bricolage Grotesque](https://github.com/ateliertriay/bricolage) ([OFL](./fonts/OFL.txt)) is embedded in each one. `fonts/widths.json` holds its advance widths, used to fit and wrap text.
- Animations are CSS only and stop for readers who ask for reduced motion.
- Anything random is seeded, so the same count always gives the same files.

The idea of a profile drawn from git history comes from [Linea Corallo](https://github.com/lorenzocorallo/lorenzocorallo) by Lorenzo Corallo.
