// Rubik's cube solver entry: reads /input/<id>/cube.txt, writes /output/<id>/solution.txt.
// Every cube is solved on its own node budget (a count, never the clock), independent of the other cubes, so a
// cube's answer never depends on the rest of the set and two runs write byte-identical files.
import fs from 'node:fs';
import path from 'node:path';
import { MOVE_NAMES } from './src/cubie.mjs';
import { solveFacelets } from './src/solver.mjs';
import { SET_NODE_BUDGET, nodeBudgetPerCube } from './src/config.mjs';

const inputRoot = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputRoot = process.env.MAKEFUN_OUTPUT_DIR || '/output';
// Optional override of the whole-set node budget (used by the tests); the grader passes no arguments.
const setNodesFlag = process.argv.indexOf('--set-nodes');
const setBudget = setNodesFlag > 0 ? Number(process.argv[setNodesFlag + 1]) : SET_NODE_BUDGET;

function listInstances() {
  return fs.readdirSync(inputRoot, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
}

const ids = listInstances();
const budget = nodeBudgetPerCube(ids.length, setBudget);
fs.mkdirSync(outputRoot, { recursive: true });

for (const id of ids) {
  let line = ''; // an empty answer is the safe default: it scores nothing but is in the stated format
  try {
    const text = fs.readFileSync(path.join(inputRoot, id, 'cube.txt'), 'utf8');
    const { moves, nodes, notes } = solveFacelets(text, budget);
    for (const note of notes) console.error(`${id}: ${note}`);
    if (moves) line = moves.map(m => MOVE_NAMES[m]).join(' ');
    console.error(`${id}: ${moves ? moves.length + ' moves' : 'unanswered'}, ${nodes} nodes`);
  } catch (error) {
    console.error(`${id}: failed (${error instanceof Error ? error.message : error}); writing an empty answer`);
  }
  try {
    fs.mkdirSync(path.join(outputRoot, id), { recursive: true });
    fs.writeFileSync(path.join(outputRoot, id, 'solution.txt'), line + '\n');
  } catch (error) {
    console.error(`${id}: could not write the answer (${error instanceof Error ? error.message : error})`);
  }
}
