// Tests of the solver proper: independence, determinism, bad input and the main program's robustness.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Cube, MOVE_NAMES } from '../src/cubie.mjs';
import { solveFacelets } from '../src/solver.mjs';
import { nodeBudgetPerCube, SET_NODE_BUDGET, PER_CUBE_NODE_CAP, FULL_SCORE_LENGTH } from '../src/config.mjs';
import { makeRandom, scramble, randomState } from './helpers.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('per-cube budget scales with the set size and is capped', () => {
  assert.equal(nodeBudgetPerCube(10), SET_NODE_BUDGET / 10);
  assert.equal(nodeBudgetPerCube(1), PER_CUBE_NODE_CAP);
  assert.equal(nodeBudgetPerCube(1000), Math.floor(SET_NODE_BUDGET / 1000));
  assert.equal(nodeBudgetPerCube(0), PER_CUBE_NODE_CAP);
  assert.equal(FULL_SCORE_LENGTH, 14);
});

test('a cube solves the same alone and after other cubes (no budget donation)', () => {
  const random = makeRandom(21);
  const [a, b] = [0, 1].map(() => new Cube().apply(scramble(random, 17)).toFacelets());
  const alone = solveFacelets(b, 300_000);
  solveFacelets(a, 300_000);
  const after = solveFacelets(b, 300_000);
  assert.deepEqual(after.moves, alone.moves);
  assert.equal(after.nodes, alone.nodes);
});

test('solutions replay to solved on scrambles and random states', () => {
  const random = makeRandom(23);
  for (let i = 0; i < 6; i++) {
    const cube = i % 2 ? randomState(random) : new Cube().apply(scramble(random, 16 + random(3)));
    const { moves } = solveFacelets(cube.toFacelets(), 1_000_000);
    assert.ok(moves && cube.clone().apply(moves).isSolved());
  }
});

test('an unsolvable cube is rejected without spending search nodes', () => {
  const twisted = new Cube(); twisted.co[0] = 1; twisted.co[1] = 0;
  const result = solveFacelets(twisted.toFacelets(), 10_000_000);
  assert.equal(result.moves, null);
  assert.equal(result.nodes, 0);
  assert.match(result.notes[0], /rejected cube/);
});

test('a starved budget still yields a valid answer (first solution is searched past the budget)', () => {
  const random = makeRandom(29);
  for (let i = 0; i < 3; i++) {
    const cube = new Cube().apply(scramble(random, 18));
    const result = solveFacelets(cube.toFacelets(), 5);
    assert.ok(result.moves && cube.clone().apply(result.moves).isSolved());
  }
});

test('main.ts survives missing and garbage instances and answers the rest', () => {
  const random = makeRandom(31);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rubik-main-'));
  const input = path.join(dir, 'in'), output = path.join(dir, 'out');
  const good = new Cube().apply(scramble(random, 16));
  fs.mkdirSync(path.join(input, 'i001'), { recursive: true });
  fs.writeFileSync(path.join(input, 'i001', 'cube.txt'), good.toFacelets() + '\n');
  fs.mkdirSync(path.join(input, 'i002')); // no cube.txt
  fs.mkdirSync(path.join(input, 'i003'));
  fs.writeFileSync(path.join(input, 'i003', 'cube.txt'), 'not a cube');
  const twisted = new Cube(); twisted.co[0] = 1; twisted.co[1] = 0;
  fs.mkdirSync(path.join(input, 'i004'));
  fs.writeFileSync(path.join(input, 'i004', 'cube.txt'), twisted.toFacelets());
  const run = () => spawnSync(process.execPath, [path.join(root, 'main.ts'), '--set-nodes', '4000000'], {
    cwd: dir, encoding: 'utf8', env: { ...process.env, MAKEFUN_INPUT_DIR: input, MAKEFUN_OUTPUT_DIR: output },
  });
  const r = run();
  assert.equal(r.status, 0, r.stderr);
  const answer = id => fs.readFileSync(path.join(output, id, 'solution.txt'), 'utf8');
  const moves = answer('i001').trim().split(/\s+/).map(name => MOVE_NAMES.indexOf(name));
  assert.ok(good.clone().apply(moves).isSolved());
  for (const id of ['i002', 'i003', 'i004']) assert.equal(answer(id), '\n');
  assert.match(r.stderr, /i002: failed/);
  assert.match(r.stderr, /i003: rejected cube/);
  assert.match(r.stderr, /i004: rejected cube/);
  const first = answer('i001');
  fs.rmSync(output, { recursive: true });
  assert.equal(run().status, 0);
  assert.equal(answer('i001'), first, 'two runs must write identical files');
});
