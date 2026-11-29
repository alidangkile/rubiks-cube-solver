# Deterministic Rubik's Cube Solver

This repository contains a readable Node.js two-phase HTM solver. `main.ts` reads
one facelet string from each input child directory and writes a verified move
sequence to the matching output child directory. The solver uses cubie moves,
twist, flip, slice, corner permutation and phase-two edge coordinates, plus
paired-coordinate BFS pruning tables.

Run it with Node 22 or later:

```sh
node main.ts
```

The default roots are `/input` and `/output`. Set `MAKEFUN_INPUT_DIR` and
`MAKEFUN_OUTPUT_DIR` to override them. `SOLVER_NODES` sets the deterministic
node pool; by default it is 14 million nodes per input cube. The pool is shared
evenly and unused nodes pass to later cubes.

The scoring harness uses the kit checker and generates 20 fixed-seed scrambles.
It runs each set twice and compares the output files byte for byte:

```sh
node test/score.mjs /path/to/kit/program/scorer/checker
```

## Current measurements

On this workspace, paired pruning table initialization took about 0.75–0.80 s.
The first practice instance solved in 16 moves; the second solved in 20 moves
under the 14-million-node per-cube budget. The practice run then stopped on the
third instance without finding a verified solution within its budget. The full
practice score, full runtime, and fixed-seed extra-set averages have therefore
not been measured. The current search still needs more work before it meets the
requested all-cube fallback and score targets.
