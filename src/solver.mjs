// Solve one cube from its facelet string, independently of any other cube.
import { parseFacelets } from './cubie.mjs';
import { buildViews } from './views.mjs';
import { solve } from './search.mjs';
import { FALLBACK_SHARE, FULL_SCORE_LENGTH } from './config.mjs';

// A cube with no answer yet may use up to this many times its budget to find a first one (any answer beats none).
const FIRST_SOLUTION_FACTOR = 4;
const FIRST_SOLUTION_FLOOR = 3_000_000;
const REPLAY_LIMIT = 31; // shortest-length ceiling for a first solution: far above anything the search will accept

function replaySolves(cube, moves) {
  return moves !== null && cube.clone().apply(moves).isSolved();
}

/**
 * Returns { moves, nodes, notes } with moves an array of move indices (null when no valid answer was found).
 * An invalid or unsolvable cube is reported in notes and costs no search nodes at all.
 */
export function solveFacelets(text, nodeBudget) {
  const notes = [];
  const parsed = parseFacelets(text);
  if (!parsed.cube) return { moves: null, nodes: 0, notes: [`rejected cube: ${parsed.error}`] };
  const original = parsed.cube;
  const options = { goodEnough: FULL_SCORE_LENGTH };
  const firstSolution = budget => Math.max(FIRST_SOLUTION_FLOOR, budget * FIRST_SOLUTION_FACTOR);

  let nodes = 0;
  let result = solve(buildViews(text.trim()), nodeBudget, { ...options, firstSolutionBudget: firstSolution(nodeBudget) });
  nodes += result.nodes;
  if (replaySolves(original, result.moves)) return { moves: result.moves, nodes, notes };

  // The six-view search gave nothing that replays as a solution (a bug in the views or their mapping, or a budget too
  // small to find any answer). Retry with the plain cube only, on a small extra allowance.
  notes.push(result.moves ? 'six-view answer failed replay' : 'six-view search found no answer; retrying with the identity view');
  const fallbackBudget = Math.max(1, Math.floor(nodeBudget * FALLBACK_SHARE));
  result = solve(buildViews(text.trim(), true), fallbackBudget, { ...options, startLimit: REPLAY_LIMIT, firstSolutionBudget: firstSolution(fallbackBudget) });
  nodes += result.nodes;
  if (replaySolves(original, result.moves)) return { moves: result.moves, nodes, notes };
  notes.push('identity-view retry found no valid answer');
  return { moves: null, nodes, notes };
}

