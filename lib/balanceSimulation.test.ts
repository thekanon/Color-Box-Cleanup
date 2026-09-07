import { describe, expect, it } from "vitest";
import {
  MAX_LEVEL,
  MAX_ROWS,
  SPAWN_RANDOM_VALUE_COUNT,
  activateItemBlock,
  createSeededRandom,
  createSpawnRow,
  createStartingGrid,
  findBottomBlockRow,
  getLevel,
  getSpawnPalette,
  isItemCell,
  moveBottomBlock,
  resolveMatches,
  type ColumnIndex,
  type RandomSource,
} from "./game";
import {
  createInitialGameState,
  gameReducer,
  type GameState,
} from "@/app/hooks/useGame";

const RUN_COUNT = 100;
const FIRST_SEED = 20_260_907;
const ACTIONS_PER_SECOND = 6;
const ROW_ADD_CHANCE = 0.5;
const MAX_SIMULATION_SECONDS = 180;
const COLUMNS: readonly ColumnIndex[] = [0, 1, 2];

interface CandidateMove {
  readonly source: ColumnIndex;
  readonly destination: ColumnIndex;
  readonly scorePotential: number;
}

interface SimulationResult {
  readonly gameOverReason: GameState["gameOverReason"];
  readonly level: number;
  readonly maxCombo: number;
  readonly score: number;
}

const chooseMove = (
  state: GameState,
  random: RandomSource,
): CandidateMove | null => {
  const candidates: CandidateMove[] = [];

  for (const source of COLUMNS) {
    const sourceRow = findBottomBlockRow(state.grid, source);

    if (sourceRow < 0) {
      continue;
    }

    for (const destination of COLUMNS) {
      if (source === destination) {
        continue;
      }

      const sourceCell = state.grid[sourceRow]?.[source];

      if (isItemCell(sourceCell)) {
        const activation = activateItemBlock(
          state.grid,
          source,
          destination,
        );

        if (activation.activated) {
          candidates.push({
            source,
            destination,
            scorePotential:
              activation.removedCount +
              resolveMatches(activation.grid).removedCount,
          });
        }
      } else {
        const move = moveBottomBlock(state.grid, source, destination);

        if (move.moved) {
          candidates.push({
            source,
            destination,
            scorePotential: resolveMatches(move.grid).removedCount,
          });
        }
      }
    }
  }

  const scoringCandidates = candidates.filter(
    ({ scorePotential }) => scorePotential > 0,
  );
  const availableCandidates =
    scoringCandidates.length > 0 ? scoringCandidates : candidates;

  if (availableCandidates.length === 0) {
    return null;
  }

  const highestPotential = Math.max(
    ...availableCandidates.map(({ scorePotential }) => scorePotential),
  );
  const bestCandidates = availableCandidates.filter(
    ({ scorePotential }) => scorePotential === highestPotential,
  );

  return bestCandidates[Math.floor(random() * bestCandidates.length)] ?? null;
};

const addRandomRow = (state: GameState, random: RandomSource): GameState =>
  gameReducer(state, {
    type: "add-row",
    nextRowRandomValues: Array.from(
      { length: SPAWN_RANDOM_VALUE_COUNT },
      () => random(),
    ),
  });

const simulateSession = (seed: number): SimulationResult => {
  const random = createSeededRandom(seed);
  let state = gameReducer(createInitialGameState(), {
    type: "restart",
    grid: createStartingGrid(random),
    nextRow: createSpawnRow(getSpawnPalette(1), random),
  });

  for (
    let second = 0;
    second < MAX_SIMULATION_SECONDS && !state.gameOver;
    second += 1
  ) {
    for (
      let action = 0;
      action < ACTIONS_PER_SECOND && !state.gameOver;
      action += 1
    ) {
      if (state.selectedColumn !== null) {
        const move = chooseMove(state, random);

        state = gameReducer(state, {
          type: "select-column",
          column: move?.destination ?? state.selectedColumn,
        });
        continue;
      }

      const move = chooseMove(state, random);

      if (move === null) {
        continue;
      }

      state = gameReducer(state, {
        type: "select-column",
        column: move.source,
      });

      if (state.selectedColumn !== null) {
        state = gameReducer(state, {
          type: "select-column",
          column: move.destination,
        });
      }
    }

    if (
      !state.gameOver &&
      state.hasStarted &&
      (state.grid.length === 0 ||
        (state.grid.length < MAX_ROWS && random() < ROW_ADD_CHANCE))
    ) {
      state = addRandomRow(state, random);
    }

    if (
      !state.gameOver &&
      state.hasStarted &&
      getLevel(state.score) === MAX_LEVEL &&
      (second + 1) % 3 === 0
    ) {
      state = gameReducer(state, {
        type: "add-row",
        automatic: true,
        nextRowRandomValues: Array.from(
          { length: SPAWN_RANDOM_VALUE_COUNT },
          () => random(),
        ),
      });
    }

    if (!state.gameOver && state.hasStarted) {
      state = gameReducer(state, { type: "tick" });

      if (state.superFeverTimeLeft > 0) {
        state = gameReducer(state, { type: "super-fever-tick" });
      }
    }
  }

  return {
    gameOverReason: state.gameOverReason,
    level: getLevel(state.score),
    maxCombo: state.maxCombo,
    score: state.score,
  };
};

const percentile = (
  results: readonly SimulationResult[],
  field: keyof Pick<SimulationResult, "maxCombo" | "score">,
  percentileValue: number,
): number => {
  const values = results
    .map((result) => result[field])
    .sort((left, right) => left - right);

  return values[Math.floor((values.length - 1) * percentileValue)] ?? 0;
};

const countLevels = (results: readonly SimulationResult[]): number[] =>
  Array.from({ length: MAX_LEVEL }, (_, index) =>
    results.filter((result) => result.level === index + 1).length,
  );

describe("balance simulation", () => {
  it("keeps the current level curve within the 100-session baseline", () => {
    const results = Array.from({ length: RUN_COUNT }, (_, index) =>
      simulateSession(FIRST_SEED + index),
    );
    const scoreTotal = results.reduce((total, result) => total + result.score, 0);
    const maxComboTotal = results.reduce(
      (total, result) => total + result.maxCombo,
      0,
    );

    expect(countLevels(results)).toEqual([13, 40, 35, 11, 1, 0, 0]);
    expect(scoreTotal).toBe(11_356);
    expect(percentile(results, "score", 0.5)).toBe(113);
    expect(percentile(results, "score", 0.9)).toBe(185);
    expect(Math.max(...results.map((result) => result.score))).toBe(247);
    expect(maxComboTotal).toBe(393);
    expect(percentile(results, "maxCombo", 0.5)).toBe(4);
    expect(percentile(results, "maxCombo", 0.9)).toBe(6);
    expect(Math.max(...results.map((result) => result.maxCombo))).toBe(9);
    expect(results.every((result) => result.gameOverReason === "time")).toBe(
      true,
    );
  });
});
