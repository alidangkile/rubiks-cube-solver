// Rubik's cube solver entry: reads /input/<id>/cube.txt, writes /output/<id>/solution.txt.
// Every search is bounded by a node count (never the clock), so two runs give byte-identical answers.
import fs from 'node:fs';
import path from 'node:path';
import { Cube, MOVE_NAMES } from './src/cubie.mjs';
import { buildViews } from './src/views.mjs';
import { solve } from './src/search.mjs';

const inputRoot = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputRoot = process.env.MAKEFUN_OUTPUT_DIR || '/output';
// Total node pool for the whole set, shared evenly; a cube that finishes early leaves its remainder to the next ones.
const POOL = 250_000_000;
// If the budget runs out before any solution exists, keep searching with this many more nodes (rare).
const EMERGENCY_NODES = 400_000_000;

const ids = fs.readdirSync(inputRoot).filter(id => fs.statSync(path.join(inputRoot, id)).isDirectory()).sort();
fs.mkdirSync(outputRoot, { recursive: true });

let pool = POOL;
for (let i = 0; i < ids.length; i++) {
  const id = ids[i];
  const text = fs.readFileSync(path.join(inputRoot, id, 'cube.txt'), 'utf8').trim();
  const original = Cube.fromFacelets(text);
  let moves = [];
  if (original) {
    const views = buildViews(text);
    const budget = Math.floor(pool / (ids.length - i));
    let result = solve(views, budget);
    pool -= result.nodes;
    if (!result.moves || !original.clone().apply(result.moves).isSolved()) {
      result = solve(views, EMERGENCY_NODES, 31);
    }
    if (result.moves && original.clone().apply(result.moves).isSolved()) moves = result.moves;
    console.error(`${id}: ${moves.length} moves, ${result.nodes} nodes, bound ${result.lowerBound}${result.optimal ? ', optimal' : ''}`);
  }
  const outDir = path.join(outputRoot, id);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'solution.txt'), moves.map(m => MOVE_NAMES[m]).join(' ') + '\n');
}
