import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Cube, MOVE_NAMES } from './src/cubie.mjs';
import { solve } from './src/search.mjs';
import { initMilliseconds } from './src/prune.mjs';

const inputRoot = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputRoot = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const ids = fs.readdirSync(inputRoot).filter(id => fs.statSync(path.join(inputRoot, id)).isDirectory()).sort();
fs.mkdirSync(outputRoot, { recursive: true });
let pool = Number(process.env.SOLVER_NODES || 14_000_000 * ids.length);
for (let i = 0; i < ids.length; i++) {
  const id = ids[i];
  const cube = Cube.fromFacelets(fs.readFileSync(path.join(inputRoot, id, 'cube.txt'), 'utf8').trim());
  if (!cube) throw new Error(`invalid cube: ${id}`);
  const budget = Math.floor(pool / (ids.length - i));
  const result = solve(cube, budget);
  pool -= result.nodes;
  const outDir = path.join(outputRoot, id);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'solution.txt'), result.moves.map(m => MOVE_NAMES[m]).join(' '));
  console.error(`${id}: ${result.moves.length} moves, ${result.nodes} nodes, budget ${budget}`);
}
console.error(`table initialization: ${initMilliseconds.toFixed(0)} ms`);
