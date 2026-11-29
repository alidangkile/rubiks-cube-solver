# Deterministic Rubik's Cube Solver

`main.ts` is a standalone Node solver using a cubie model and Kociemba-style two-phase search. At startup it builds twist, flip, slice, corner permutation, and edge permutation move tables, plus paired-coordinate pruning tables. It searches deterministic phase-one depths, solves the subgroup with phase two, then spends a fixed per-cube node budget looking for shorter answers. Every output is replayed through the internal cubie model before it is written.

Run with Node 22 or later:

```sh
node main.ts
```

The solver reads `/input/<id>/cube.txt` and writes `/output/<id>/solution.txt` by default. `MAKEFUN_INPUT_DIR` and `MAKEFUN_OUTPUT_DIR` override those roots.

The local validation harness uses the kit checker and creates a fixed-seed set of 20 additional scrambles:

```sh
node test/score.mjs /path/to/kit/program/scorer/checker
```
