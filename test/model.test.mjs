// Unit tests for the cube model: moves, coordinate tables, facelet reading and writing, and view rotation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Cube, MOVES, G1_MOVES, INVERSE_MOVE, FACE_OF, parseFacelets, inverseCube } from '../src/cubie.mjs';
import * as C from '../src/coord.mjs';
import { rotateFacelets, buildViews, mapBack } from '../src/views.mjs';
import { solve } from '../src/search.mjs';
import { makeRandom, scramble, randomState } from './helpers.mjs';

const SOLVED = new Cube().toFacelets();

test('the solved cube has the canonical facelet string', () => {
  assert.equal(SOLVED, 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB');
});

test('every move has the right order and inverse', () => {
  for (let m = 0; m < 18; m++) {
    const turns = m % 3 === 1 ? 2 : 4;
    const c = new Cube(); for (let i = 0; i < turns; i++) c.turn(m);
    assert.ok(c.isSolved(), `move ${m} does not have order ${turns}`);
    assert.ok(new Cube().turn(m).turn(INVERSE_MOVE[m]).isSolved(), `move ${m} inverse`);
    assert.equal(INVERSE_MOVE[INVERSE_MOVE[m]], m);
  }
});

test('subgroup moves keep twist, flip and slice at zero', () => {
  for (const m of G1_MOVES) {
    const c = new Cube().turn(m);
    assert.deepEqual([C.twistOf(c), C.flipOf(c), C.sliceOf(c)], [0, 0, 0]);
  }
});

test('coordinate move tables agree with the cubie model', () => {
  const random = makeRandom(7);
  let cube = new Cube();
  for (let step = 0; step < 3000; step++) {
    const m = random(18);
    const t = C.twistOf(cube), f = C.flipOf(cube), s = C.sliceOf(cube), cp = C.cpermOf(cube);
    cube.turn(m);
    assert.equal(C.twistMove[t * 18 + m], C.twistOf(cube));
    assert.equal(C.flipMove[f * 18 + m], C.flipOf(cube));
    assert.equal(C.sliceMove[s * 18 + m], C.sliceOf(cube));
    assert.equal(C.cpermMove[cp * 18 + m], C.cpermOf(cube));
  }
});

test('phase-2 move tables agree with the cubie model inside the subgroup', () => {
  const random = makeRandom(11);
  const cube = new Cube();
  for (let step = 0; step < 3000; step++) {
    const j = random(10);
    const cp = C.cpermOf(cube), e = C.ud8Of(cube), s = C.slicePermOf(cube);
    cube.turn(G1_MOVES[j]);
    assert.equal(C.cpermP2Move[cp * 10 + j], C.cpermOf(cube));
    assert.equal(C.ud8Move[e * 10 + j], C.ud8Of(cube));
    assert.equal(C.slicePermMove[s * 10 + j], C.slicePermOf(cube));
  }
});

test('facelet strings round-trip for scrambles and random states', () => {
  const random = makeRandom(3);
  for (let i = 0; i < 200; i++) {
    const cube = i % 2 ? randomState(random) : new Cube().apply(scramble(random, 1 + random(20)));
    const { cube: back, error } = parseFacelets(cube.toFacelets());
    assert.ok(back, error);
    assert.deepEqual([back.cp, back.co, back.ep, back.eo], [cube.cp, cube.co, cube.ep, cube.eo]);
  }
});

test('invalid or unsolvable facelet strings are rejected with a reason', () => {
  const swap = (s, i, j) => { const a = [...s]; [a[i], a[j]] = [a[j], a[i]]; return a.join(''); };
  const twisted = new Cube(); twisted.co[0] = 1; twisted.co[1] = 0; // one corner twisted in place
  const flipped = new Cube(); flipped.eo[0] = 1; // one edge flipped in place
  const swapped = new Cube(); [swapped.ep[0], swapped.ep[1]] = [swapped.ep[1], swapped.ep[0]]; // parity error
  const cases = {
    'not text': [null, /not text/],
    'short': [SOLVED.slice(1), /expected 54/],
    'bad letter': [SOLVED.replace('U', 'X'), /letters/],
    'colour count': [SOLVED.replace('UUUUUUUUU', 'UUUUUUUUR'), /appears/],
    'wrong centre': [swap(SOLVED, 4, 13), /centre/],
    'duplicate corner': [swap(SOLVED, 8, 29), /corner|edge|appears|no /],
    'twisted corner': [twisted.toFacelets(), /twisted/],
    'flipped edge': [flipped.toFacelets(), /flipped/],
    'parity': [swapped.toFacelets(), /swapped|parit/],
  };
  for (const [name, [input, pattern]] of Object.entries(cases)) {
    const { cube, error } = parseFacelets(input);
    assert.equal(cube, undefined, `${name} was accepted`);
    assert.match(error, pattern, name);
  }
});

test('view rotation: three rotations are the identity and the solved cube stays solved', () => {
  assert.equal(rotateFacelets(rotateFacelets(rotateFacelets(SOLVED))), SOLVED);
  assert.equal(rotateFacelets(SOLVED), SOLVED);
  const random = makeRandom(5);
  for (let i = 0; i < 20; i++) {
    const text = randomState(random).toFacelets();
    assert.equal(rotateFacelets(rotateFacelets(rotateFacelets(text))), text);
    assert.ok(parseFacelets(rotateFacelets(text)).cube, 'a rotated cube is still a valid cube');
  }
});

test('a move of a rotated view equals the matching turn of the original cube', () => {
  // Rotating the whole cube maps face U to R, R to F, F to U (and D to L, L to B, B to D); a quarter turn of the
  // rotated cube's R face is therefore a quarter turn of the original's U face.
  const random = makeRandom(9);
  for (let i = 0; i < 20; i++) {
    const original = randomState(random);
    const text = original.toFacelets();
    const view = buildViews(text)[2]; // rotation 1, not inverted
    for (let m = 0; m < 18; m++) {
      const inView = view.cube.clone().turn(m);
      const [back] = mapBack([m], 1, view);
      const viaOriginal = parseFacelets(rotateFacelets(original.clone().turn(back).toFacelets())).cube;
      assert.deepEqual([inView.cp, inView.co, inView.ep, inView.eo], [viaOriginal.cp, viaOriginal.co, viaOriginal.ep, viaOriginal.eo]);
    }
  }
});

test('inverse view: the inverse cube really inverts', () => {
  const random = makeRandom(13);
  for (let i = 0; i < 20; i++) {
    const cube = randomState(random);
    assert.ok(cube.clone().multiply(inverseCube(cube)).isSolved());
  }
});

test('a solution found in any of the six views solves the original cube', () => {
  const random = makeRandom(17);
  for (let i = 0; i < 4; i++) {
    const original = new Cube().apply(scramble(random, 8));
    const views = buildViews(original.toFacelets());
    assert.equal(views.length, 6);
    for (const view of views) {
      const { moves } = solve([view], 300_000);
      assert.ok(moves, 'a short scramble must be solved quickly');
      assert.ok(original.clone().apply(moves).isSolved(), `view rotation ${view.rotation} inverse ${view.inverse}`);
    }
  }
});

test('face map of the moves is consistent', () => {
  for (let m = 0; m < 18; m++) assert.equal(FACE_OF[m], Math.floor(m / 3));
  assert.equal(MOVES.length, 18);
});
