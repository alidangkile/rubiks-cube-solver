// Shared test helpers: a seeded generator, scrambles and uniformly random cube states.
import { Cube, FACE_OF } from '../src/cubie.mjs';

export function makeRandom(seed) {
  let state = seed >>> 0 || 1;
  return function random(n) { // xorshift32; returns an integer in [0, n)
    state ^= state << 13; state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5; state >>>= 0;
    return state % n;
  };
}

/** A random face-turn scramble of the given length with no two same-face (cancelling) neighbours. */
export function scramble(random, length) {
  const moves = [];
  while (moves.length < length) {
    const m = random(18);
    if (moves.length && FACE_OF[m] === FACE_OF[moves[moves.length - 1]]) continue;
    moves.push(m);
  }
  return moves;
}

function shuffled(random, n) {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = random(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function parityOf(a) {
  let swaps = 0;
  for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (a[i] > a[j]) swaps++;
  return swaps & 1;
}

/** A uniformly random solvable cube state (the kind a 20-move-deep cube is: far harder than a 16-18 move scramble). */
export function randomState(random) {
  const cube = new Cube();
  cube.cp = shuffled(random, 8);
  cube.ep = shuffled(random, 12);
  if (parityOf(cube.cp) !== parityOf(cube.ep)) [cube.ep[0], cube.ep[1]] = [cube.ep[1], cube.ep[0]];
  let twist = 0, flip = 0;
  for (let i = 0; i < 7; i++) { cube.co[i] = random(3); twist += cube.co[i]; }
  cube.co[7] = (3 - twist % 3) % 3;
  for (let i = 0; i < 11; i++) { cube.eo[i] = random(2); flip += cube.eo[i]; }
  cube.eo[11] = flip & 1;
  return cube;
}
