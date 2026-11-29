# Rubik's cube two-phase solver

A readable Node.js (22+, no dependencies) Kociemba two-phase solver tuned for short solutions in the half-turn metric.
`main.ts` reads `/input/<id>/cube.txt` (a 54-letter facelet string, faces U R F D L B) and writes
`/output/<id>/solution.txt`. Set `MAKEFUN_INPUT_DIR` / `MAKEFUN_OUTPUT_DIR` to run elsewhere.

```sh
MAKEFUN_INPUT_DIR=practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
node test/score.mjs /path/to/kit/program/scorer/checker   # scores with the kit's checker, runs everything twice
```

## How it works

- `src/cubie.mjs` – cubie model (corner/edge permutation and orientation), the 18 moves, facelet parsing.
- `src/coord.mjs` – coordinates (twist, flip, UD-slice, corner permutation, UD-edge permutation, slice permutation)
  and their move tables.
- `src/prune.mjs` – pruning tables built by breadth-first search at start-up (about 1 s): twist×slice, flip×slice and
  twist×flip for phase 1; corner-perm×slice-perm and UD-edge-perm×slice-perm for phase 2.
- `src/views.mjs` – the six views of a cube: the three whole-cube rotations about the URF diagonal (each puts another
  axis on U/D), each as the cube and as its inverse. A solution found in any view is mapped back to the original cube.
- `src/search.mjs` – phase 1 is deepened one move at a time across all six views; every phase-1 endpoint is finished
  by an iterative-deepening phase 2, and the total length of any new solution must be strictly shorter than the best
  so far, so the search keeps improving until its budget is spent.

## Budget, robustness and determinism

- **Per-cube budget** (`src/config.mjs`): the set budget is derived from the contest's rules (60 s wall, 1 CPU, a grader
  up to 2x slower than the box, about 20 M nodes/s here): 250 M nodes for the set, divided by the number of instances
  found in `/input`, capped at 40 M per cube. A set holds exactly 10 cubes (the scorer insists), so each gets 25 M;
  with more cubes each gets less, with fewer, at most 40 M.
- **Independent cubes**: a cube's answer depends only on that cube and the budget, never on other cubes. (An earlier
  version passed unused nodes on to later cubes; in practice every cube used its whole share, so it bought nothing.)
- **Starved budgets**: a cube with no answer yet is searched past its budget (up to 4x, at least 3 M nodes) until the
  first valid solution exists, then improved within the budget.
- **Hard limit**: nothing may cost more than `SET_HARD_NODE_LIMIT` (400 M nodes: 40 s at a 2x slower grader) for the
  whole set, divided evenly per cube, overruns and fallback included. At 10 cubes that is 40 M each; at 1000 cubes 400 k
  each (some cubes may then go unanswered rather than risk the 60 s wall). All counted in nodes, so deterministic.
- **Fallback**: if the six-view search throws, finds nothing or its answer fails replay, the plain cube alone (no
  rotation, inverse or mapping) is searched with a further 20% of the budget, within the hard limit.
- **Validation**: every cube is checked for format, colour counts, centres, valid pieces, corner twist sum, edge flip
  sum and permutation parity. A bad cube is reported on stderr and costs no search nodes; its answer file is empty.
- **Flags**: `--set-nodes N` (tests only) overrides the set budget; a missing or non-numeric N exits with code 2.
- **Robustness**: each cube runs in its own try/catch, so a missing `cube.txt` or garbage never stops the others.
- **Determinism**: searches stop on node counts, never the clock or the environment, so two runs write identical
  files. Every answer is replayed on the cube model before it is written.
- Searching stops early at 14 moves (`FULL_SCORE_LENGTH`: the shortest scramble, 16, less the par margin, 2, so such a
  length already earns the full 1,000 points whatever the par).

## Tests

```sh
npm test                                   # unit tests: moves, tables, facelet IO and validation, view rotation, solver
node test/score.mjs --kit <contest kit dir> --scrambles 20 --random 10
```

`test/score.mjs` scores with the kit's own checker on the practice set, on random 16-18 move scrambles (par = length
- 2) and on uniformly random cube states (harder than any contest cube), running each set twice to compare outputs.
The kit path is `--kit` or `MAKEFUN_KIT`.

## Measured (this box, one core)

| set | cubes | mean moves | score |
| --- | --- | --- | --- |
| kit practice | 10 | 18.3 | 727,974 (house baseline about 550,000) |
| random 16-18 move scrambles | 20 | 16.9 | 811,074 |
| uniformly random states | 10 | 18.8 | all solved |

The practice set takes about 11 s in total (tables about 1 s), so about 22 s at a 2x slower grader.
