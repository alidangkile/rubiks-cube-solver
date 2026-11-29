// Budgets and constants, all derived from the contest's rules rather than tuned per machine.
//
// Rules (rubiks-cube-solver-01): one wall of 60 s for the whole set, 1 CPU, a grader 1.5-2x slower than a development
// box; a set holds 10 cubes; every cube is a 16-18 move scramble and par is the scramble length less 2.

/** Nodes the search visits per second on the development box (measured: about 22 million). */
const BOX_NODES_PER_SECOND = 20_000_000;
/** The grader is 1.5-2x slower than the box; plan for 2x. */
const GRADER_SLOWDOWN = 2;
/** Wall seconds the search may use for the whole set: well under the 60 s limit, leaving room for start-up and slack. */
const SET_SEARCH_SECONDS = 25;

/** Node budget for the whole set (a count, never the clock, so every run does identical work). */
export const SET_NODE_BUDGET = (SET_SEARCH_SECONDS * BOX_NODES_PER_SECOND) / GRADER_SLOWDOWN;
/** No single cube gets more than this, however few cubes there are: extra nodes barely shorten a solution. */
export const PER_CUBE_NODE_CAP = 40_000_000;
/**
 * Hard ceiling on the nodes the whole set may ever cost, first-solution overruns and fallbacks included: 40 s of search
 * at the 2x slower grader, leaving 20 s of the 60 s wall for start-up, tables and slack. Divided evenly per cube.
 */
const HARD_SEARCH_SECONDS = 40;
export const SET_HARD_NODE_LIMIT = (HARD_SEARCH_SECONDS * BOX_NODES_PER_SECOND) / GRADER_SLOWDOWN;
/** If the main search yields no valid answer, the identity-view retry may spend this share of a cube's budget more. */
export const FALLBACK_SHARE = 1 / 5;

/** Shortest scramble in the set and the margin the score allows: par = scramble length - 2. */
const SHORTEST_SCRAMBLE = 16;
const PAR_MARGIN = 2;
/** At or below this length a cube already scores the full 1,000 points whatever its par, so searching stops. */
export const FULL_SCORE_LENGTH = SHORTEST_SCRAMBLE - PAR_MARGIN;

/** A cube's own node budget: its share of the set budget, capped, and independent of every other cube's work. */
export function nodeBudgetPerCube(cubeCount, setBudget = SET_NODE_BUDGET) {
  return Math.min(PER_CUBE_NODE_CAP, Math.floor(setBudget / Math.max(1, cubeCount)));
}

/** The most one cube may ever cost in total (main search overrun plus fallback), whatever the set size. */
export function hardNodeLimitPerCube(cubeCount, hardLimit = SET_HARD_NODE_LIMIT) {
  return Math.floor(hardLimit / Math.max(1, cubeCount));
}
