// Kociemba two-phase search over six views of the cube, written for short solutions rather than fast ones.
// Phase 1 (twist, flip, slice) reaches the subgroup <U, D, R2, L2, F2, B2>; phase 2 finishes inside it.
// The search deepens phase 1 one move at a time across all views, always demanding a total length strictly below the
// best found so far, so it keeps improving until its node budget (a pure count, never the clock) is spent.
import { FACE_OF, G1_MOVES, MOVES } from './cubie.mjs';
import {
  twistOf, flipOf, sliceOf, cpermOf,
  twistMove, flipMove, sliceMove, cpermMove, cpermP2Move, ud8Move, slicePermMove,
} from './coord.mjs';
import { twistSlicePrune, flipSlicePrune, twistFlipPrune, cpermSlicePrune, ud8SlicePrune } from './prune.mjs';
import { mapBack } from './views.mjs';

const MAX_PHASE2 = 13; // deepest phase 2 worth trying; longer endings come from a deeper phase 1 instead
const INITIAL_LIMIT = 31;

const path1 = new Int8Array(40);
const path2 = new Int8Array(40);
const found = new Int8Array(40);

// Search state shared by the recursive functions (module-level, so the hot loops allocate nothing).
let nodes = 0;
let budget = 0;
let limit = INITIAL_LIMIT; // a new solution must be shorter than this
let foundLength = -1;
let foundView = null;
let currentView = null;
let currentEdges = null;
let currentCornerPerm = 0;
let phase1Depth = 0;

// Moves may not repeat a face, and an opposite pair is only ever tried in one order.
function allowed(face, previousFace) {
  if (previousFace < 0) return true;
  if (face === previousFace) return false;
  return face > previousFace || previousFace - face !== 3;
}

function phase1Bound(t, f, s) {
  let h = twistSlicePrune[t * 495 + s];
  const b = flipSlicePrune[f * 495 + s]; if (b > h) h = b;
  const c = twistFlipPrune[t * 2048 + f]; if (c > h) h = c;
  return h;
}

function phase2Visit(c, e, s, depth, previousFace, remaining) {
  nodes++;
  let h = cpermSlicePrune[c * 24 + s];
  const b = ud8SlicePrune[e * 24 + s]; if (b > h) h = b;
  if (h > remaining) return false;
  if (remaining === 0) return true;
  const cb = c * 10, eb = e * 10, sb = s * 10;
  for (let j = 0; j < 10; j++) {
    const move = G1_MOVES[j], face = FACE_OF[move];
    if (!allowed(face, previousFace)) continue;
    path2[depth] = move;
    if (phase2Visit(cpermP2Move[cb + j], ud8Move[eb + j], slicePermMove[sb + j], depth + 1, face, remaining - 1)) return true;
    if (nodes >= budget) return false;
  }
  return false;
}

// Edge permutation of each of the 18 moves as a flat table, so a phase-1 path can be applied without allocating.
const EDGE_MOVE = new Uint8Array(18 * 12);
for (let m = 0; m < 18; m++) for (let i = 0; i < 12; i++) EDGE_MOVE[m * 12 + i] = MOVES[m].ep[i];
const edges = new Uint8Array(12);
const scratch = new Uint8Array(12);

// Called with the phase-1 path in path1[0..d1): finish it inside the subgroup if a short enough ending exists.
function finish(d1, lastFace) {
  // Corner permutation follows the 18-move table; the edge permutation is applied move by move on a small array.
  let c = currentCornerPerm;
  edges.set(currentEdges);
  for (let k = 0; k < d1; k++) {
    const m = path1[k];
    c = cpermMove[c * 18 + m];
    for (let i = 0; i < 12; i++) scratch[i] = edges[EDGE_MOVE[m * 12 + i]];
    edges.set(scratch);
  }
  // In the subgroup the first eight positions hold the eight UD edges and the last four the slice edges.
  let e = 0;
  for (let i = 0; i < 8; i++) {
    let smaller = 0;
    for (let j = i + 1; j < 8; j++) if (edges[j] < edges[i]) smaller++;
    e = e * (8 - i) + smaller;
  }
  let s = 0;
  for (let i = 0; i < 4; i++) {
    let smaller = 0;
    for (let j = i + 1; j < 4; j++) if (edges[8 + j] < edges[8 + i]) smaller++;
    s = s * (4 - i) + smaller;
  }
  let h = cpermSlicePrune[c * 24 + s];
  const b = ud8SlicePrune[e * 24 + s]; if (b > h) h = b;
  let most = limit - 1 - d1;
  if (most > MAX_PHASE2) most = MAX_PHASE2;
  for (let bound = h; bound <= most; bound++) {
    if (phase2Start(c, e, s, bound, lastFace)) {
      const length = d1 + bound;
      for (let i = 0; i < d1; i++) found[i] = path1[i];
      for (let i = 0; i < bound; i++) found[d1 + i] = path2[i];
      foundLength = length;
      foundView = currentView;
      limit = length;
      return;
    }
    if (nodes >= budget) return;
  }
}

function phase2Start(c, e, s, bound, lastFace) {
  nodes++;
  let h = cpermSlicePrune[c * 24 + s];
  const b = ud8SlicePrune[e * 24 + s]; if (b > h) h = b;
  if (h > bound) return false;
  if (bound === 0) return true;
  const cb = c * 10, eb = e * 10, sb = s * 10;
  for (let j = 0; j < 10; j++) {
    const move = G1_MOVES[j], face = FACE_OF[move];
    if (!allowed(face, lastFace)) continue;
    path2[0] = move;
    if (phase2Visit(cpermP2Move[cb + j], ud8Move[eb + j], slicePermMove[sb + j], 1, face, bound - 1)) return true;
    if (nodes >= budget) return false;
  }
  return false;
}

function phase1Visit(t, f, s, depth, previousFace) {
  nodes++;
  const remaining = phase1Depth - depth;
  if (phase1Bound(t, f, s) > remaining) return;
  if (remaining === 0) {
    // A path whose last move stays inside the subgroup was already covered by a shorter phase 1.
    if (depth > 0 && G1_MOVES.includes(path1[depth - 1])) return;
    finish(depth, previousFace);
    return;
  }
  const tb = t * 18, fb = f * 18, sb = s * 18;
  for (let move = 0; move < 18; move++) {
    const face = FACE_OF[move];
    if (!allowed(face, previousFace)) continue;
    path1[depth] = move;
    phase1Visit(twistMove[tb + move], flipMove[fb + move], sliceMove[sb + move], depth + 1, face);
    if (nodes >= budget) return;
    if (phase1Depth > limit - 1) return;
  }
}

/**
 * Solve one cube given its six views (see views.mjs). Returns the move indices of the shortest solution found,
 * the node count spent, and whether the answer is proven optimal.
 */
export function solve(views, nodeBudget, startLimit = INITIAL_LIMIT) {
  nodes = 0; budget = nodeBudget; limit = startLimit; foundLength = -1; foundView = null;
  let lowerBound = 0;
  for (const v of views) {
    const h = phase1Bound(twistOf(v.cube), flipOf(v.cube), sliceOf(v.cube));
    if (h > lowerBound) lowerBound = h;
  }
  let optimal = false;
  for (phase1Depth = 0; phase1Depth < limit && nodes < budget; phase1Depth++) {
    for (const view of views) {
      currentView = view; currentEdges = view.cube.ep; currentCornerPerm = cpermOf(view.cube);
      phase1Visit(twistOf(view.cube), flipOf(view.cube), sliceOf(view.cube), 0, -1);
      if (nodes >= budget) break;
    }
    if (foundLength >= 0 && foundLength <= lowerBound) { optimal = true; break; }
    if (foundLength >= 0 && foundLength <= 14) break; // every possible par is met
  }
  if (foundLength < 0) return { moves: null, nodes, optimal: false, lowerBound };
  return { moves: mapBack(found, foundLength, foundView), nodes, optimal, lowerBound };
}
