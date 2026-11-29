// Score the solver with the contest kit's own checker, on the kit's practice set and on extra generated sets,
// running everything twice to confirm byte-identical output.
//
//   node test/score.mjs --kit /path/to/rubiks-cube-solver-01-...-kit [--scrambles 20] [--random 10]
//   (or MAKEFUN_KIT=/path/to/kit)
//
// --scrambles N  N random 16-18 move scrambles, scored with par = length - 2 (the contest's own distribution)
// --random N     N uniformly random cube states (much harder; reported as solution lengths only, no par exists)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Cube } from '../src/cubie.mjs';
import { makeRandom, scramble, randomState } from './helpers.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const option = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback; };
const kit = option('--kit', process.env.MAKEFUN_KIT);
const scrambleCount = Number(option('--scrambles', 20));
const randomCount = Number(option('--random', 10));
if (!kit) { console.error('usage: node test/score.mjs --kit <kit dir> [--scrambles N] [--random N]  (or set MAKEFUN_KIT)'); process.exit(2); }

const checkerDir = path.join(kit, 'program/scorer/checker');
const { parseMoves } = await import(pathToFileURL(path.join(checkerDir, 'cube.mjs')));
const { points } = await import(pathToFileURL(path.join(checkerDir, 'check.mjs')));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rubik-score-'));

function runTwice(inputDir, ids, label) {
  const outputs = [0, 1].map(k => {
    const out = path.join(tmp, `${label}-out${k}`);
    const started = process.hrtime.bigint();
    const r = spawnSync(process.execPath, [path.join(repo, 'main.ts')], {
      encoding: 'utf8', env: { ...process.env, MAKEFUN_INPUT_DIR: inputDir, MAKEFUN_OUTPUT_DIR: out },
    });
    const seconds = Number(process.hrtime.bigint() - started) / 1e9;
    if (r.status !== 0) throw new Error(`solver exited ${r.status}: ${r.stderr}`);
    if (k === 0) console.log(`${label}: ${seconds.toFixed(1)} s for ${ids.length} cubes`);
    return out;
  });
  for (const id of ids) {
    const a = fs.readFileSync(path.join(outputs[0], id, 'solution.txt'));
    const b = fs.readFileSync(path.join(outputs[1], id, 'solution.txt'));
    if (!a.equals(b)) throw new Error(`${label} ${id}: output differs between two runs`);
  }
  console.log(`${label}: outputs are byte-identical across two runs`);
  return outputs[0];
}

function length(file) {
  return parseMoves(fs.readFileSync(file, 'utf8').trim())?.length ?? 0;
}

function scoreWithPar(inputDir, keys, label) {
  const out = runTwice(inputDir, keys.map(k => k.id), label);
  let total = 0, moves = 0;
  for (const key of keys) {
    const answer = path.join(out, key.id, 'solution.txt');
    const result = points({ 'cube.txt': fs.readFileSync(path.join(inputDir, key.id, 'cube.txt'), 'utf8') }, key, {
      'solution.txt': fs.readFileSync(answer, 'utf8'),
    });
    if (!result.valid || result.points < 200) throw new Error(`${key.id} invalid: ${result.detail}`);
    total += result.points; moves += length(answer);
    console.log(`${label} ${key.id}: ${length(answer)} moves, par ${key.par}, ${result.points.toFixed(1)} points`);
  }
  console.log(`${label}: mean ${(moves / keys.length).toFixed(2)} moves, score ${(1000 * total / keys.length).toFixed(0)} of 1000000`);
}

function writeSet(name, cubes) {
  const dir = path.join(tmp, name);
  cubes.forEach((cube, i) => {
    const id = `i${String(i + 1).padStart(3, '0')}`;
    fs.mkdirSync(path.join(dir, id), { recursive: true });
    fs.writeFileSync(path.join(dir, id, 'cube.txt'), cube.toFacelets());
  });
  return dir;
}

// 1. The kit's practice set.
const manifest = JSON.parse(fs.readFileSync(path.join(kit, 'practice/reference/manifest.json'), 'utf8'));
scoreWithPar(path.join(kit, 'practice/input'), manifest.instances.map(x => ({ id: x.id, L: x.key.L, par: x.key.par })), 'practice');

// 2. Fresh scrambles from the contest's distribution.
const random = makeRandom(0x51f15e);
if (scrambleCount > 0) {
  const lengths = Array.from({ length: scrambleCount }, () => 16 + random(3));
  const cubes = lengths.map(L => new Cube().apply(scramble(random, L)));
  const dir = writeSet('scrambles', cubes);
  scoreWithPar(dir, lengths.map((L, i) => ({ id: `i${String(i + 1).padStart(3, '0')}`, L, par: L - 2 })), 'scrambles');
}

// 3. Uniformly random states: harder than anything in the contest, a stress test of search depth.
if (randomCount > 0) {
  const dir = writeSet('random', Array.from({ length: randomCount }, () => randomState(random)));
  const ids = Array.from({ length: randomCount }, (_, i) => `i${String(i + 1).padStart(3, '0')}`);
  const out = runTwice(dir, ids, 'random-state');
  let total = 0;
  for (const id of ids) {
    const n = length(path.join(out, id, 'solution.txt'));
    total += n;
    const result = points({ 'cube.txt': fs.readFileSync(path.join(dir, id, 'cube.txt'), 'utf8') }, { L: 20, par: 18 }, {
      'solution.txt': fs.readFileSync(path.join(out, id, 'solution.txt'), 'utf8'),
    });
    if (!result.valid || result.points < 200) throw new Error(`random-state ${id} not solved: ${result.detail}`);
    console.log(`random-state ${id}: ${n} moves`);
  }
  console.log(`random-state: mean ${(total / ids.length).toFixed(2)} moves (all solved)`);
}
console.log(`temporary files: ${tmp}`);
