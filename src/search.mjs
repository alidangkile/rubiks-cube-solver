import { FACE_OF, INVERSE_MOVE, G1_MOVES, inverseCube } from './cubie.mjs';
import {
  twistOf, flipOf, sliceOf, cpermOf, ud8Of, slicePermOf,
  twistMove, flipMove, sliceMove, cpermP2Move, ud8Move, slicePermMove,
} from './coord.mjs';
import { phase1Heuristic, phase2Heuristic } from './prune.mjs';

const PATH1 = new Int8Array(40), PATH2 = new Int8Array(40), BEST = new Int8Array(40);
const ORDER_M = new Int8Array(40 * 10), ORDER_C = new Int32Array(40 * 10);
const ORDER_E = new Int32Array(40 * 10), ORDER_S = new Int32Array(40 * 10), ORDER_H = new Int8Array(40 * 10);
const P1_ORDER_M = new Int8Array(40 * 18), P1_ORDER_T = new Int16Array(40 * 18);
const P1_ORDER_F = new Int16Array(40 * 18), P1_ORDER_S = new Int16Array(40 * 18);
const P1_ORDER_H = new Int8Array(40 * 18);

function allowed(face, previous) {
  if (previous < 0) return true;
  const old = FACE_OF[previous];
  if (face === old) return false;
  return face > old || Math.abs(face - old) !== 3;
}

export function solve(cube, nodeBudget) {
  let nodes = 0, phase1Hits = 0, phase2Starts = 0, invalidHits = 0;
  let bestLength = 30, bestLengthFound = -1, stopped = false;
  const views = [cube.clone(), inverseCube(cube)];
  const lowerBound = phase1Heuristic(twistOf(cube), flipOf(cube), sliceOf(cube));
  const candidate = new Int8Array(40);

  function phase2(state, d1, lastMove, inverseView) {
    phase2Starts++;
    const c0 = cpermOf(state), e0 = ud8Of(state), s0 = slicePermOf(state);
    const h = phase2Heuristic(c0, e0, s0);
    const p2Ceiling = 20;
    const maxP2 = Math.min(bestLength - d1, p2Ceiling);
    if (h > maxP2) return;
    function visit(c, e, s, depth, previous, remaining) {
      if (nodes >= nodeBudget) { stopped = true; return false; }
      nodes++;
      if (phase2Heuristic(c, e, s) > remaining) return false;
      if (remaining === 0) {
        if (c || e || s) return false;
        for (let i = 0; i < d1; i++) candidate[i] = PATH1[i];
        for (let i = 0; i < depth; i++) candidate[d1 + i] = PATH2[i];
        const length = d1 + depth;
        if (length < bestLength) {
          bestLength = length; bestLengthFound = length;
          if (inverseView) {
            for (let i = 0; i < length; i++) BEST[i] = INVERSE_MOVE[candidate[length - 1 - i]];
          } else {
            BEST.set(candidate.subarray(0, length));
          }
        }
        return true;
      }
      const cb = c * 10, eb = e * 10, sb = s * 10, base = depth * 10;
      let count = 0;
      for (let j = 0; j < 10; j++) {
        const move = G1_MOVES[j], face = FACE_OF[move];
        if (!allowed(face, previous)) continue;
        const nc = cpermP2Move[cb + j], ne = ud8Move[eb + j], ns = slicePermMove[sb + j];
        const nh = phase2Heuristic(nc, ne, ns);
        let at = count++;
        while (at > 0 && ORDER_H[base + at - 1] > nh) {
          ORDER_H[base + at] = ORDER_H[base + at - 1];
          ORDER_M[base + at] = ORDER_M[base + at - 1];
          ORDER_C[base + at] = ORDER_C[base + at - 1];
          ORDER_E[base + at] = ORDER_E[base + at - 1];
          ORDER_S[base + at] = ORDER_S[base + at - 1];
          at--;
        }
        ORDER_H[base + at] = nh; ORDER_M[base + at] = move;
        ORDER_C[base + at] = nc; ORDER_E[base + at] = ne; ORDER_S[base + at] = ns;
      }
      for (let j = 0; j < count; j++) {
        const move = ORDER_M[base + j];
        if (!allowed(FACE_OF[move], previous)) continue;
        PATH2[depth] = move;
        if (visit(ORDER_C[base + j], ORDER_E[base + j], ORDER_S[base + j], depth + 1, move, remaining - 1)) return true;
        if (stopped) return false;
      }
      return false;
    }
    for (let bound = h; bound <= maxP2; bound++) {
      if (visit(c0, e0, s0, 0, -1, bound)) return;
      if (stopped) return;
    }
  }

  function searchView(viewCube, inverseView, targetDepth) {
    const t0 = twistOf(viewCube), f0 = flipOf(viewCube), s0 = sliceOf(viewCube);
    function visit(t, f, s, remaining, previous) {
      if (nodes >= nodeBudget) { stopped = true; return; }
      nodes++;
      if (phase1Heuristic(t, f, s) > remaining) return;
      if (remaining === 0) {
        if (t || f || s) return;
        phase1Hits++;
        // Retain all subgroup endpoints while establishing the first verified solution.
        const state = viewCube.clone();
        for (let i = 0; i < targetDepth; i++) state.turn(PATH1[i]);
        if (twistOf(state) || flipOf(state) || sliceOf(state)) { invalidHits++; return; }
        phase2(state, targetDepth, previous, inverseView);
        return;
      }
      const tb = t * 18, fb = f * 18, sb = s * 18, base = (targetDepth - remaining) * 18;
      let count = 0;
      for (let move = 0; move < 18; move++) {
        if (!allowed(FACE_OF[move], previous)) continue;
        const nt = twistMove[tb + move], nf = flipMove[fb + move], ns = sliceMove[sb + move];
        const nh = phase1Heuristic(nt, nf, ns);
        let at = count++;
        while (at > 0 && P1_ORDER_H[base + at - 1] > nh) {
          P1_ORDER_H[base + at] = P1_ORDER_H[base + at - 1];
          P1_ORDER_M[base + at] = P1_ORDER_M[base + at - 1];
          P1_ORDER_T[base + at] = P1_ORDER_T[base + at - 1];
          P1_ORDER_F[base + at] = P1_ORDER_F[base + at - 1];
          P1_ORDER_S[base + at] = P1_ORDER_S[base + at - 1];
          at--;
        }
        P1_ORDER_H[base + at] = nh; P1_ORDER_M[base + at] = move;
        P1_ORDER_T[base + at] = nt; P1_ORDER_F[base + at] = nf; P1_ORDER_S[base + at] = ns;
      }
      for (let i = 0; i < count; i++) {
        const move = P1_ORDER_M[base + i];
        PATH1[targetDepth - remaining] = move;
        visit(P1_ORDER_T[base + i], P1_ORDER_F[base + i], P1_ORDER_S[base + i], remaining - 1, move);
        if (stopped) return;
      }
    }
    visit(t0, f0, s0, targetDepth, -1);
  }

  for (let depth = 0; depth <= bestLength && !stopped; depth++) {
    for (let v = 0; v < views.length && !stopped; v++) searchView(views[v], v === 1, depth);
    if (bestLength <= 14 || bestLength === lowerBound) break;
  }
  const answer = Array.from(BEST.subarray(0, bestLengthFound < 0 ? 0 : bestLengthFound));
  const check = cube.clone().apply(answer);
  if (bestLengthFound < 0 || !check.isSolved()) {
    throw new Error(
      `no verified solution found after ${nodes} nodes, ${phase1Hits} phase-one hits, ` +
      `${invalidHits} invalid hits, ${phase2Starts} phase-two starts`,
    );
  }
  return { moves: answer, nodes, bestLength, stopped, lowerBound };
}
