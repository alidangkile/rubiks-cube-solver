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

## Determinism and time

The search is bounded by a node count (250 million nodes for the whole set, shared evenly; a cube that stops early
passes its remainder on), never by the clock, so two runs write byte-identical files. Every answer is replayed on the
cube model before it is written. The 10-cube practice set takes about 10 s on one core.

## Measured (practice set of the kit)

Solution lengths 16, 17, 18, 20, 17, 19, 20, 19, 20, 17 (mean 18.3), score about 728,000 of 1,000,000, against about
550,000 for the house two-phase baseline (22 moves per cube).
