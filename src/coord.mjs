import { Cube, MOVES, G1_MOVES } from './cubie.mjs';

export const TWIST_COUNT = 2187;
export const FLIP_COUNT = 2048;
export const SLICE_COUNT = 495;
export const PERM_COUNT = 40320;
export const SLICE_PERM_COUNT = 24;

export function twistOf(c) {
  let n = 0;
  for (let i = 0; i < 7; i++) n = n * 3 + c.co[i];
  return n;
}
export function flipOf(c) {
  let n = 0;
  for (let i = 0; i < 11; i++) n = (n << 1) | c.eo[i];
  return n;
}

const combinations = [];
const sliceIndex = new Int16Array(1 << 12).fill(-1);
for (let mask = 0; mask < 1 << 12; mask++) {
  let bits = 0;
  for (let x = mask; x; x &= x - 1) bits++;
  if (bits === 4) { sliceIndex[mask] = combinations.length; combinations.push(mask); }
}
const solvedSlice = sliceIndex[0xf00];
[combinations[0], combinations[solvedSlice]] = [combinations[solvedSlice], combinations[0]];
sliceIndex.fill(-1);
for (let i = 0; i < combinations.length; i++) sliceIndex[combinations[i]] = i;
export function sliceOf(c) {
  let mask = 0;
  for (let i = 0; i < 12; i++) if (c.ep[i] >= 8) mask |= 1 << i;
  return sliceIndex[mask];
}

export function rankPermutation(a, n = a.length) {
  let rank = 0;
  for (let i = 0; i < n; i++) {
    let smaller = 0;
    for (let j = i + 1; j < n; j++) if (a[j] < a[i]) smaller++;
    rank = rank * (n - i) + smaller;
  }
  return rank;
}
export function unrankPermutation(rank, n) {
  const digits = new Array(n), values = Array.from({ length: n }, (_, i) => i), out = new Array(n);
  for (let i = n - 1; i >= 0; i--) { const radix = n - i; digits[i] = rank % radix; rank = (rank / radix) | 0; }
  for (let i = 0; i < n; i++) out[i] = values.splice(digits[i], 1)[0];
  return out;
}

function decodeTwist(n, cube) {
  let sum = 0;
  for (let i = 6; i >= 0; i--) { cube.co[i] = n % 3; sum += cube.co[i]; n = (n / 3) | 0; }
  cube.co[7] = (3 - sum % 3) % 3;
}
function decodeFlip(n, cube) {
  let sum = 0;
  for (let i = 10; i >= 0; i--) { cube.eo[i] = n & 1; sum += cube.eo[i]; n >>>= 1; }
  cube.eo[11] = sum & 1;
}
function decodeSlice(n, cube) {
  const mask = combinations[n]; let edge = 8;
  for (let i = 0; i < 12; i++) cube.ep[i] = mask & (1 << i) ? edge++ : i < 8 ? i : i - 4;
}
function twistValue(c) { return twistOf(c); }
function flipValue(c) { return flipOf(c); }

function makeTable(count, moves, decode, encode) {
  const table = new Uint16Array(count * moves.length), cube = new Cube();
  for (let coord = 0; coord < count; coord++) {
    decode(coord, cube);
    for (let m = 0; m < moves.length; m++) {
      const moved = new Cube(cube); moved.multiply(MOVES[moves[m]]);
      table[coord * moves.length + m] = encode(moved);
    }
  }
  return table;
}

export const ALL_MOVES = Uint8Array.from({ length: 18 }, (_, i) => i);
export const PHASE2_MOVES = G1_MOVES;
export const twistMove = makeTable(TWIST_COUNT, ALL_MOVES, decodeTwist, twistValue);
export const flipMove = makeTable(FLIP_COUNT, ALL_MOVES, decodeFlip, flipValue);
export const sliceMove = makeTable(SLICE_COUNT, ALL_MOVES, decodeSlice, sliceOf);
const decodeCornerPerm = (n, c) => { c.cp = unrankPermutation(n, 8); };
const encodeCornerPerm = c => rankPermutation(c.cp);
export const cpermMove = makeTable(PERM_COUNT, ALL_MOVES, decodeCornerPerm, encodeCornerPerm);
export const cpermP2Move = makeTable(PERM_COUNT, PHASE2_MOVES, decodeCornerPerm, encodeCornerPerm);

function decodeUd8(n, c) {
  const p = unrankPermutation(n, 8);
  for (let i = 0; i < 8; i++) c.ep[i] = p[i];
  for (let i = 8; i < 12; i++) c.ep[i] = i;
}
function ud8Value(c) { return rankPermutation(c.ep, 8); }
export const ud8Move = makeTable(PERM_COUNT, PHASE2_MOVES, decodeUd8, ud8Value);

function decodeSlicePerm(n, c) {
  const p = unrankPermutation(n, 4);
  for (let i = 0; i < 8; i++) c.ep[i] = i;
  for (let i = 0; i < 4; i++) c.ep[8 + i] = 8 + p[i];
}
function slicePermValue(c) {
  const p = new Array(4);
  for (let i = 0; i < 4; i++) p[i] = c.ep[8 + i] - 8;
  return rankPermutation(p, 4);
}
export const slicePermMove = makeTable(SLICE_PERM_COUNT, PHASE2_MOVES, decodeSlicePerm, slicePermValue);

export function cpermOf(c) { return rankPermutation(c.cp); }
export function ud8Of(c) { return rankPermutation(c.ep, 8); }
export function slicePermOf(c) { return slicePermValue(c); }

export const tableMoves = { twistMove, flipMove, sliceMove, cpermMove, cpermP2Move, ud8Move, slicePermMove };
