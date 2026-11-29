// Whole-cube rotation views: the cube rotated by the 120-degree URF body-diagonal turn 0, 1 or 2 times.
// Each rotation makes a different axis the UD axis, so the two-phase search sees three genuinely different problems.
import { Cube, INVERSE_MOVE } from './cubie.mjs';

// Facelet geometry in Kociemba order U, R, F, D, L, B (9 facelets each, row by row as drawn in the net).
// Each facelet is a cubie position (x right, y up, z towards the viewer) plus its outward normal.
function facePosition(face, i) {
  const row = Math.floor(i / 3), col = i % 3;
  switch (face) {
    case 0: return { p: [col - 1, 1, row - 1], n: [0, 1, 0] };
    case 1: return { p: [1, 1 - row, 1 - col], n: [1, 0, 0] };
    case 2: return { p: [col - 1, 1 - row, 1], n: [0, 0, 1] };
    case 3: return { p: [col - 1, -1, 1 - row], n: [0, -1, 0] };
    case 4: return { p: [-1, 1 - row, col - 1], n: [-1, 0, 0] };
    default: return { p: [1 - col, 1 - row, -1], n: [0, 0, -1] };
  }
}
const spin = v => [v[1], v[2], v[0]]; // (x, y, z) -> (y, z, x): U -> R -> F -> U and D -> L -> B -> D

const key = (p, n) => p.join(',') + '|' + n.join(',');
const index = new Map();
for (let f = 0; f < 6; f++) for (let i = 0; i < 9; i++) {
  const { p, n } = facePosition(f, i);
  index.set(key(p, n), f * 9 + i);
}
// destination[i]: where facelet i lands after one rotation.
const destination = [];
for (let f = 0; f < 6; f++) for (let i = 0; i < 9; i++) {
  const { p, n } = facePosition(f, i);
  destination.push(index.get(key(spin(p), spin(n))));
}
const FACE_SPIN = [1, 2, 0, 4, 5, 3]; // face of the rotated cube that original face f ends up on (U->R, R->F, F->U, D->L, L->B, B->D)
const FACE_BACK = [2, 0, 1, 5, 3, 4]; // inverse of FACE_SPIN
const LETTERS = 'URFDLB';

export function rotateFacelets(text) {
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[destination[i]] = LETTERS[FACE_SPIN[LETTERS.indexOf(text[i])]];
  return out.join('');
}

/** The six views of a facelet string: rotations 0..2, each as the cube and as its inverse. */
export function buildViews(text) {
  const views = [];
  let current = text;
  for (let r = 0; r < 3; r++) {
    const cube = Cube.fromFacelets(current);
    views.push({ cube, rotation: r, inverse: false });
    views.push({ cube: inverseCubeOf(cube), rotation: r, inverse: true });
    current = rotateFacelets(current);
  }
  return views;
}

function inverseCubeOf(cube) {
  const out = new Cube();
  for (let i = 0; i < 8; i++) { out.cp[cube.cp[i]] = i; out.co[cube.cp[i]] = (3 - cube.co[i]) % 3; }
  for (let i = 0; i < 12; i++) { out.ep[cube.ep[i]] = i; out.eo[cube.ep[i]] = cube.eo[i]; }
  return out;
}

/** Turn a move sequence found in a view (move indices) into the equivalent sequence on the original cube. */
export function mapBack(moves, length, view) {
  const out = new Array(length);
  for (let i = 0; i < length; i++) {
    let m = view.inverse ? INVERSE_MOVE[moves[length - 1 - i]] : moves[i];
    let face = (m / 3) | 0;
    for (let r = 0; r < view.rotation; r++) face = FACE_BACK[face];
    out[i] = face * 3 + (m % 3);
  }
  return out;
}
