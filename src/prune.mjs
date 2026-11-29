import {
  TWIST_COUNT, FLIP_COUNT, SLICE_COUNT, PERM_COUNT, SLICE_PERM_COUNT,
  twistMove, flipMove, sliceMove, cpermP2Move, ud8Move, slicePermMove,
} from './coord.mjs';

function buildPair(aCount, bCount, moveCount, aMoves, bMoves, selectedMoves) {
  const total = aCount * bCount;
  const dist = new Uint8Array(total); dist.fill(0xff); dist[0] = 0;
  const queue = new Uint32Array(total); let head = 0, tail = 1; queue[0] = 0;
  const moves = selectedMoves || Array.from({ length: moveCount }, (_, i) => i);
  while (head < tail) {
    const index = queue[head++], depth = dist[index] + 1;
    const a = (index / bCount) | 0, b = index - a * bCount;
    const strideA = selectedMoves && aMoves === cpermMove ? 18 : moveCount;
    const abase = a * strideA, bbase = b * moveCount;
    for (let j = 0; j < moves.length; j++) {
      const m = moves[j];
      const next = aMoves[abase + m] * bCount + bMoves[bbase + m];
      if (dist[next] === 0xff) { dist[next] = depth; queue[tail++] = next; }
    }
  }
  return dist;
}

const start = performance.now();
export const twistSlicePrune = buildPair(TWIST_COUNT, SLICE_COUNT, 18, twistMove, sliceMove);
export const flipSlicePrune = buildPair(FLIP_COUNT, SLICE_COUNT, 18, flipMove, sliceMove);
export const twistFlipPrune = buildPair(TWIST_COUNT, FLIP_COUNT, 18, twistMove, flipMove);
export const cpermSlicePrune = buildPair(PERM_COUNT, SLICE_PERM_COUNT, 10, cpermP2Move, slicePermMove);
export const ud8SlicePrune = buildPair(PERM_COUNT, SLICE_PERM_COUNT, 10, ud8Move, slicePermMove);
export const initMilliseconds = performance.now() - start;

export function phase1Heuristic(twist, flip, slice) {
  let a = twistSlicePrune[twist * SLICE_COUNT + slice];
  const b = flipSlicePrune[flip * SLICE_COUNT + slice]; if (b > a) a = b;
  const c = twistFlipPrune[twist * FLIP_COUNT + flip]; if (c > a) a = c;
  return a;
}
export function phase2Heuristic(cperm, ud8, slicePerm) {
  let a = cpermSlicePrune[cperm * SLICE_PERM_COUNT + slicePerm];
  const b = ud8SlicePrune[ud8 * SLICE_PERM_COUNT + slicePerm]; if (b > a) a = b;
  return a;
}
