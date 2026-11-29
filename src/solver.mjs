// Solve one cube from its facelet string, independently of any other cube.
import { parseFacelets } from './cubie.mjs';
import { buildViews as buildSixViews } from './views.mjs';
import { solve } from './search.mjs';
import { FALLBACK_SHARE, FULL_SCORE_LENGTH, SET_HARD_NODE_LIMIT } from './config.mjs';

// A cube with no answer yet may use up to this many times its budget to find a first one (any answer beats none),
// never less than the floor and never beyond its hard per-cube limit.
const FIRST_SOLUTION_FACTOR = 4;
const FIRST_SOLUTION_FLOOR = 3_000_000;
const FIRST_LIMIT = 31; // length ceiling for a first solution: far above anything the search will accept

function replaySolves(cube, moves) {
  return moves !== null && cube.clone().apply(moves).isSolved();
}

/**
 * Returns { moves, nodes, notes } with moves an array of move indices (null when no valid answer was found).
 * nodeBudget is the cube's budget for improving an answer; hardLimit is the most it may cost in total, whatever
 * happens (main search overrun plus fallback), so a large set cannot run past the wall. An invalid or unsolvable cube
 * is reported in notes and costs no search nodes. `buildViews` is replaceable for tests.
 */
export function solveFacelets(text, nodeBudget, hardLimit = SET_HARD_NODE_LIMIT, buildViews = buildSixViews) {
  const notes = [];
  const parsed = parseFacelets(text);
  if (!parsed.cube) return { moves: null, nodes: 0, notes: [`rejected cube: ${parsed.error}`] };
  const original = parsed.cube;
  const options = { goodEnough: FULL_SCORE_LENGTH };
  const budget = Math.min(nodeBudget, hardLimit);
  let nodes = 0;

  // Main search over the six views. A throw anywhere (building a rotated view, the search itself) must not lose the
  // cube: it falls through to the identity-view retry below.
  try {
    const firstSolution = Math.min(hardLimit, Math.max(FIRST_SOLUTION_FLOOR, budget * FIRST_SOLUTION_FACTOR));
    const result = solve(buildViews(text.trim()), budget, { ...options, firstSolutionBudget: firstSolution });
    nodes += result.nodes;
    if (replaySolves(original, result.moves)) return { moves: result.moves, nodes, notes };
    notes.push(result.moves ? 'six-view answer failed replay' : 'six-view search found no answer');
  } catch (error) {
    notes.push(`six-view search failed (${error instanceof Error ? error.message : error})`);
  }

  // Retry with the plain cube only: no rotation, no inverse, no view mapping. It may use a share of the budget and
  // whatever remains of the hard limit.
  const remaining = hardLimit - nodes;
  if (remaining <= 0) { notes.push('no node allowance left for the identity-view retry'); return { moves: null, nodes, notes }; }
  notes.push('retrying with the identity view');
  const fallbackBudget = Math.max(1, Math.min(remaining, Math.floor(budget * FALLBACK_SHARE)));
  try {
    const plain = [{ cube: original, rotation: 0, inverse: false }];
    const result = solve(plain, fallbackBudget, {
      ...options, startLimit: FIRST_LIMIT, firstSolutionBudget: remaining,
    });
    nodes += result.nodes;
    if (replaySolves(original, result.moves)) return { moves: result.moves, nodes, notes };
    notes.push('identity-view retry found no valid answer');
  } catch (error) {
    notes.push(`identity-view retry failed (${error instanceof Error ? error.message : error})`);
  }
  return { moves: null, nodes, notes };
}
