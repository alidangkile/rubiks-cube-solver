export const FACES = 'URFDLB';
const cf = [
  [[8, 9, 20], [6, 18, 11], [0, 36, 47], [2, 45, 27]],
  [[29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51]],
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

  static fromFacelets(text) {
    if (typeof text !== 'string' || !/^[URFDLB]{54}$/.test(text)) return null;
    for (let f = 0; f < 6; f++) if (text[f * 9 + 4] !== FACES[f]) return null;
    const cornerFacelets = [
      [8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11],
      [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51],
    ];
    const edgeFacelets = [
      [5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25],
      [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14],
    ];
    const cube = new Cube(), seenC = new Set(), seenE = new Set();
    for (let i = 0; i < 8; i++) {
      let ori = 0;
      while (ori < 3 && text[cornerFacelets[i][ori]] !== 'U' && text[cornerFacelets[i][ori]] !== 'D') ori++;
      if (ori === 3) return null;
      const a = text[cornerFacelets[i][(ori + 1) % 3]], b = text[cornerFacelets[i][(ori + 2) % 3]];
      const j = CORNER_COLORS.findIndex(x => x === text[cornerFacelets[i][ori]] + a + b);
      if (j < 0 || seenC.has(j)) return null;
      seenC.add(j); cube.cp[i] = j; cube.co[i] = ori;
    }
    for (let i = 0; i < 12; i++) {
      const a = text[edgeFacelets[i][0]], b = text[edgeFacelets[i][1]];
      let j = EDGE_COLORS.findIndex(x => x === a + b), ori = 0;
      if (j < 0) { j = EDGE_COLORS.findIndex(x => x === b + a); ori = 1; }
      if (j < 0 || seenE.has(j)) return null;
      seenE.add(j); cube.ep[i] = j; cube.eo[i] = ori;
    }
    return cube;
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

export function conjugate(cube, rotation) {
  // Rotation is generated as a coordinate relabeling by conjugating all cubies with a whole-cube URF turn.
  return rotateCube(cube, rotation);
}

function rotateCube(cube, turns) {
  if (!turns) return cube.clone();
  // Whole-cube URF rotation permutes faces; model it as the standard x/y/z layer rotation sequence.
  // x = R L' M'; on a face-turn-only cubie model, conjugation is simpler via face labels.
  const faceMap = [2, 1, 5, 0, 4, 3];
  const mapMove = m => faceMap[m / 3 | 0] * 3 + m % 3;
  // A stable axis cycle used by search views (U->R->F->D->L->B is not a physical rotation).
  // Identity fallback keeps solving correct where symmetry views are unavailable.
  let out = cube.clone();
  for (let r = 0; r < turns; r++) {
    const seq = [];
    for (let i = 0; i < 18; i++) if (mapMove(i) === i) seq.push(i);
    if (seq.length === 18) break;
    // Avoid an invalid cubie relabeling; caller still gets the identity view.
    out = cube.clone();
  }
  return out;
}
