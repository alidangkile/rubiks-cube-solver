import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const kit = '/workspace/makefun/rubik/rubiks-cube-solver-01-run-20261129-kit';
const checkerPath = process.argv[2] || process.env.CHECKER_DIR || path.join(kit, 'program/scorer/checker');
const { Cube, parseMoves, moveName } = await import(pathToFileURL(path.join(checkerPath, 'cube.mjs')));
const { points } = await import(pathToFileURL(path.join(checkerPath, 'check.mjs')));
const repo = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const practice = path.join(kit, 'practice');
const manifest = JSON.parse(fs.readFileSync(path.join(practice, 'reference/manifest.json'), 'utf8'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rubik-score-'));

function runSet(sourceDir, keys, label) {
  const out = path.join(tmp, `${label}-out`);
  const env = { ...process.env, MAKEFUN_INPUT_DIR: sourceDir, MAKEFUN_OUTPUT_DIR: out };
  const r = spawnSync(process.execPath, [path.join(repo, 'main.ts')], { env, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`solver exited ${r.status}: ${r.stderr}`);
  const again = path.join(tmp, `${label}-again`);
  const r2 = spawnSync(process.execPath, [path.join(repo, 'main.ts')], {
    env: { ...env, MAKEFUN_OUTPUT_DIR: again }, encoding: 'utf8',
  });
  if (r2.status !== 0) throw new Error(`second solver run exited ${r2.status}: ${r2.stderr}`);
  for (const key of keys) {
    const a = fs.readFileSync(path.join(out, key.id, 'solution.txt'));
    const b = fs.readFileSync(path.join(again, key.id, 'solution.txt'));
    if (!a.equals(b)) throw new Error(`${label} ${key.id}: output differs across runs`);
  }
  console.log(`${label}: outputs are byte-identical across two runs`);
  let total = 0;
  for (const key of keys) {
    const cubeFile = path.join(sourceDir, key.id, 'cube.txt');
    const answerFile = path.join(out, key.id, 'solution.txt');
    const result = points({ 'cube.txt': fs.readFileSync(cubeFile, 'utf8') }, key, {
      'solution.txt': fs.readFileSync(answerFile, 'utf8'),
    });
    const n = parseMoves(fs.readFileSync(answerFile, 'utf8').trim())?.length ?? 0;
    if (!result.valid || result.points < 200) throw new Error(`${key.id} invalid: ${result.detail}`);
    total += result.points;
    console.log(`${label} ${key.id}: ${n} moves, par ${key.par}, ${result.points.toFixed(1)} points`);
  }
  console.log(`${label} total: ${total.toFixed(1)} / ${keys.length * 1000}; mean-score scale ${((1000 * total) / keys.length).toFixed(1)}`);
  return out;
}

const practiceKeys = manifest.instances.map(x => ({ id: x.id, L: x.key.L, par: x.key.par }));
runSet(path.join(practice, 'input'), practiceKeys, 'practice');

let seed = 0x51f15e;
function rand(n) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed % n; }
const generatedDir = path.join(tmp, 'generated-input');
fs.mkdirSync(generatedDir);
const genKeys = [];
for (let i = 0; i < 20; i++) {
  const id = `g${String(i + 1).padStart(2, '0')}`;
  const L = 16 + rand(3), seq = [];
  while (seq.length < L) {
    const face = rand(6);
    if (seq.length && face === (seq[seq.length - 1] / 3 | 0)) continue;
    seq.push(face * 3 + rand(3));
  }
  const dir = path.join(generatedDir, id); fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, 'cube.txt'), new Cube().apply(seq).toFacelets());
  genKeys.push({ id, L, par: L - 2 });
}
runSet(generatedDir, genKeys, 'generated');
console.log(`temporary files: ${tmp}`);
