export const FACES = 'URFDLB';
const CORNER_FACELETS = [
  [8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11],
  [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51],
];
const EDGE_FACELETS = [
  [5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25],
  [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14],
];
const CORNER_COLORS = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_COLORS = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

export class Cube {
  constructor(value) {
    this.cp = value ? value.cp.slice() : [0, 1, 2, 3, 4, 5, 6, 7];
    this.co = value ? value.co.slice() : Array(8).fill(0);
    this.ep = value ? value.ep.slice() : Array.from({ length: 12 }, (_, i) => i);
    this.eo = value ? value.eo.slice() : Array(12).fill(0);
  }

  clone() { return new Cube(this); }

  multiply(move) {
    const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
    for (let i = 0; i < 8; i++) {
      const from = move.cp[i]; cp[i] = this.cp[from]; co[i] = (this.co[from] + move.co[i]) % 3;
    }
    for (let i = 0; i < 12; i++) {
      const from = move.ep[i]; ep[i] = this.ep[from]; eo[i] = (this.eo[from] + move.eo[i]) % 2;
    }
    this.cp = cp; this.co = co; this.ep = ep; this.eo = eo;
    return this;
  }

  turn(move) { return this.multiply(MOVES[move]); }
  apply(moves) { for (const move of moves) this.turn(move); return this; }
  isSolved() {
    return this.cp.every((x, i) => x === i) && this.co.every(x => x === 0) &&
      this.ep.every((x, i) => x === i) && this.eo.every(x => x === 0);
  }

  /** The 54-letter facelet string of this cube (the inverse of parseFacelets). */
  toFacelets() {
    const text = new Array(54);
    for (let f = 0; f < 6; f++) text[f * 9 + 4] = FACES[f];
    for (let i = 0; i < 8; i++) {
      for (let k = 0; k < 3; k++) text[CORNER_FACELETS[i][(this.co[i] + k) % 3]] = CORNER_COLORS[this.cp[i]][k];
    }
    for (let i = 0; i < 12; i++) {
      const [first, second] = EDGE_COLORS[this.ep[i]];
      text[EDGE_FACELETS[i][this.eo[i]]] = first;
      text[EDGE_FACELETS[i][1 - this.eo[i]]] = second;
    }
    return text.join('');
  }

}

const BASIC = [
  {
    cp: [3, 0, 1, 2, 4, 5, 6, 7], co: Array(8).fill(0),
    ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], eo: Array(12).fill(0),
  },
  {
    cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2],
    ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], eo: Array(12).fill(0),
  },
  {
    cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0],
    ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0],
  },
  {
    cp: [0, 1, 2, 3, 5, 6, 7, 4], co: Array(8).fill(0),
    ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], eo: Array(12).fill(0),
  },
  {
    cp: [0, 2, 6, 3, 4, 1, 5, 7], co: [0, 1, 2, 0, 0, 2, 1, 0],
    ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], eo: Array(12).fill(0),
  },
  {
    cp: [0, 1, 3, 7, 4, 5, 2, 6], co: [0, 0, 1, 2, 0, 0, 2, 1],
    ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1],
  },
];

function multiply(a, b) {
  const c = new Cube(a); c.multiply(b); return c;
}
export const MOVES = [];
for (const basic of BASIC) {
  let power = new Cube();
  for (let n = 0; n < 3; n++) { power = multiply(power, basic); MOVES.push(power); }
}
export const MOVE_NAMES = MOVES.map((_, m) => FACES[m / 3 | 0] + ['', '2', "'"][m % 3]);
export const FACE_OF = Uint8Array.from({ length: 18 }, (_, m) => (m / 3) | 0);
export const INVERSE_MOVE = Uint8Array.from({ length: 18 }, (_, m) => ((m / 3) | 0) * 3 + (2 - m % 3));
export const G1_MOVES = Uint8Array.from([0, 1, 2, 9, 10, 11, 4, 7, 13, 16]);

export function inverseCube(cube) {
  const out = new Cube();
  for (let i = 0; i < 8; i++) { out.cp[cube.cp[i]] = i; out.co[cube.cp[i]] = (3 - cube.co[i]) % 3; }
  for (let i = 0; i < 12; i++) { out.ep[cube.ep[i]] = i; out.eo[cube.ep[i]] = cube.eo[i]; }
  return out;
}

function parity(permutation) {
  let swaps = 0;
  for (let i = 0; i < permutation.length; i++) {
    for (let j = i + 1; j < permutation.length; j++) if (permutation[i] > permutation[j]) swaps++;
  }
  return swaps & 1;
}

/**
 * Read and validate a facelet string. Returns { cube } for a solvable cube, or { error } naming the first problem:
 * format, colour counts, centres, impossible pieces, corner twist sum, edge flip sum or permutation parity.
 */
export function parseFacelets(input) {
  if (typeof input !== 'string') return { error: 'facelet input is not text' };
  const text = input.trim();
  if (text.length !== 54) return { error: `expected 54 facelets, got ${text.length}` };
  if (!/^[URFDLB]{54}$/.test(text)) return { error: 'facelets must be the letters U, R, F, D, L and B only' };
  for (const letter of FACES) {
    const count = text.split(letter).length - 1;
    if (count !== 9) return { error: `colour ${letter} appears ${count} times, not 9` };
  }
  for (let f = 0; f < 6; f++) {
    if (text[f * 9 + 4] !== FACES[f]) return { error: `the centre of face ${FACES[f]} is ${text[f * 9 + 4]}` };
  }
  const cube = new Cube(), seenCorner = new Set(), seenEdge = new Set();
  for (let i = 0; i < 8; i++) {
    const at = CORNER_FACELETS[i];
    let ori = 0;
    while (ori < 3 && text[at[ori]] !== 'U' && text[at[ori]] !== 'D') ori++;
    if (ori === 3) return { error: `corner position ${i} has no U or D facelet` };
    const colors = text[at[ori]] + text[at[(ori + 1) % 3]] + text[at[(ori + 2) % 3]];
    const piece = CORNER_COLORS.indexOf(colors);
    if (piece < 0) return { error: `corner position ${i} shows ${colors}, which is no corner` };
    if (seenCorner.has(piece)) return { error: `corner ${colors} appears twice` };
    seenCorner.add(piece); cube.cp[i] = piece; cube.co[i] = ori;
  }
  for (let i = 0; i < 12; i++) {
    const pair = text[EDGE_FACELETS[i][0]] + text[EDGE_FACELETS[i][1]];
    let piece = EDGE_COLORS.indexOf(pair), ori = 0;
    if (piece < 0) { piece = EDGE_COLORS.indexOf(pair[1] + pair[0]); ori = 1; }
    if (piece < 0) return { error: `edge position ${i} shows ${pair}, which is no edge` };
    if (seenEdge.has(piece)) return { error: `edge ${EDGE_COLORS[piece]} appears twice` };
    seenEdge.add(piece); cube.ep[i] = piece; cube.eo[i] = ori;
  }
  if (cube.co.reduce((a, b) => a + b, 0) % 3 !== 0) return { error: 'a corner is twisted in place (twist sum is not 0 mod 3)' };
  if (cube.eo.reduce((a, b) => a + b, 0) % 2 !== 0) return { error: 'an edge is flipped in place (flip sum is odd)' };
  if (parity(cube.cp) !== parity(cube.ep)) return { error: 'two pieces are swapped (corner and edge parities differ)' };
  return { cube };
}
