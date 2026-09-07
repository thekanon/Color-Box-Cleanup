import { describe, expect, it } from "vitest";
import {
  BLOCK_COLORS,
  COLUMN_COUNT,
  ITEM_TYPES,
  MAX_ROWS,
  SPAWN_RANDOM_VALUE_COUNT,
  SUPER_FEVER_COMBO_REQUIREMENT,
  SUPER_FEVER_DURATION,
  TIME_LIMIT,
  createRandomRow,
  createSeededRandom,
  createStartingGrid,
  findMatchingCellKeys,
  getComboMoveLimit,
  getLevel,
  getMatchScore,
  getSpawnPalette,
  isOccupiedCell,
  moveBottomBlock,
  resolveMatches,
  type CellColor,
  type ColumnIndex,
  type GameGrid,
  type PlayableColor,
  type RandomSource,
} from "./game";
import {
  createInitialGameState,
  gameReducer,
  type GameAction,
} from "@/app/hooks/useGame";

const BOARD_SAMPLE_COUNT = 256;
const SESSION_SAMPLE_COUNT = 24;
const ACTIONS_PER_SESSION = 96;
const COLUMNS: readonly ColumnIndex[] = [0, 1, 2];

const nextInteger = (random: RandomSource, maxExclusive: number): number =>
  Math.floor(random() * maxExclusive);

const createValidGrid = (random: RandomSource): GameGrid => {
  const heights = COLUMNS.map(() => nextInteger(random, MAX_ROWS + 1));
  const rowCount = Math.max(...heights);

  return Array.from({ length: rowCount }, (_, row) =>
    COLUMNS.map((column) => {
      const color: CellColor =
        row < heights[column]
          ? BLOCK_COLORS[nextInteger(random, BLOCK_COLORS.length)]
          : "none";

      return color === "none" ? { color } : { color };
    }),
  );
};

const getColumnColors = (
  grid: GameGrid,
  column: ColumnIndex,
): PlayableColor[] => {
  const colors: PlayableColor[] = [];

  for (const row of grid) {
    const color = row[column]?.color;

    if (color !== undefined && color !== "none") {
      colors.push(color);
    }
  }

  return colors;
};

const getAllColors = (grid: GameGrid): PlayableColor[] =>
  COLUMNS.flatMap((column) => getColumnColors(grid, column));

const expectValidGrid = (grid: GameGrid, context: string): void => {
  expect(grid.length, context).toBeLessThanOrEqual(MAX_ROWS);

  for (const row of grid) {
    expect(row, context).toHaveLength(COLUMN_COUNT);
  }

  for (const column of COLUMNS) {
    let foundEmptyCell = false;

    for (const row of grid) {
      const cell = row[column];

      if (!isOccupiedCell(cell)) {
        foundEmptyCell = true;
      } else {
        expect(foundEmptyCell, `${context}, column ${column}`).toBe(false);
      }
    }
  }
};

describe("game engine invariants", () => {
  it("preserves blocks and column order across every valid move", () => {
    const observedFailureReasons = new Set<string>();

    for (let seed = 0; seed < BOARD_SAMPLE_COUNT; seed += 1) {
      const grid = createValidGrid(createSeededRandom(seed));
      const snapshot = structuredClone(grid);
      const originalColors = getAllColors(grid).sort();

      expectValidGrid(grid, `seed ${seed}`);

      for (const source of COLUMNS) {
        for (const destination of COLUMNS) {
          const sourceColors = getColumnColors(grid, source);
          const destinationColors = getColumnColors(grid, destination);
          const result = moveBottomBlock(grid, source, destination);
          const context = `seed ${seed}, move ${source}->${destination}`;

          expect(grid, context).toEqual(snapshot);

          if (result.moved) {
            const movingColor = sourceColors[sourceColors.length - 1];

            expect(movingColor, context).toBeDefined();
            expect(result.reason, context).toBeUndefined();
            expect(getAllColors(result.grid).sort(), context).toEqual(
              originalColors,
            );
            expect(getColumnColors(result.grid, source), context).toEqual(
              sourceColors.slice(0, -1),
            );
            expect(getColumnColors(result.grid, destination), context).toEqual(
              [...destinationColors, movingColor],
            );

            for (const unchangedColumn of COLUMNS) {
              if (
                unchangedColumn !== source &&
                unchangedColumn !== destination
              ) {
                expect(
                  getColumnColors(result.grid, unchangedColumn),
                  context,
                ).toEqual(getColumnColors(grid, unchangedColumn));
              }
            }

            expectValidGrid(result.grid, context);
          } else {
            const expectedReason =
              source === destination
                ? "same-column"
                : sourceColors.length === 0
                  ? "empty-source"
                  : destinationColors.length === MAX_ROWS
                    ? "full-destination"
                    : undefined;

            expect(expectedReason, context).toBeDefined();
            expect(result.reason, context).toBe(expectedReason);
            expect(result.grid, context).toEqual(snapshot);

            if (result.reason !== undefined) {
              observedFailureReasons.add(result.reason);
            }
          }
        }
      }
    }

    expect(observedFailureReasons).toEqual(
      new Set(["same-column", "empty-source", "full-destination"]),
    );
  });

  it("fully stabilizes arbitrary valid boards without creating holes", () => {
    for (let seed = 0; seed < BOARD_SAMPLE_COUNT; seed += 1) {
      const grid = createValidGrid(createSeededRandom(seed));
      const snapshot = structuredClone(grid);
      const initialBlockCount = getAllColors(grid).length;
      const resolution = resolveMatches(grid);
      const remainingBlockCount = getAllColors(resolution.grid).length;
      const context = `seed ${seed}`;

      expect(grid, context).toEqual(snapshot);
      expect(resolution.removedCount, context).toBe(
        initialBlockCount - remainingBlockCount,
      );
      expect(resolution.removedCount, context).toBeGreaterThanOrEqual(0);
      expect(resolution.removedCount, context).toBeLessThanOrEqual(
        initialBlockCount,
      );
      expect(resolution.cascades, context).toBe(resolution.waves.length);
      expect(findMatchingCellKeys(resolution.grid), context).toEqual([]);

      for (const wave of resolution.waves) {
        const keys = wave.cells.map((cell) => cell.key);

        expect(wave.cells.length, context).toBeGreaterThanOrEqual(3);
        expect(new Set(keys).size, context).toBe(keys.length);
      }

      expectValidGrid(resolution.grid, context);
    }
  });

  it("keeps score helpers finite, integral, and non-negative", () => {
    const random = createSeededRandom(20_260_830);

    for (let sample = 0; sample < BOARD_SAMPLE_COUNT; sample += 1) {
      const removedCount = nextInteger(random, MAX_ROWS * COLUMN_COUNT + 1);
      const combo = nextInteger(random, 100);
      const score = getMatchScore(removedCount, combo);
      const level = getLevel(score);

      expect(Number.isFinite(score), `sample ${sample}`).toBe(true);
      expect(Number.isInteger(score), `sample ${sample}`).toBe(true);
      expect(score, `sample ${sample}`).toBeGreaterThanOrEqual(0);
      expect(level, `sample ${sample}`).toBeGreaterThanOrEqual(1);
      expect(getComboMoveLimit(level), `sample ${sample}`).toBeGreaterThan(0);
    }
  });

  it("keeps randomized reducer sessions within state boundaries", () => {
    for (let seed = 0; seed < SESSION_SAMPLE_COUNT; seed += 1) {
      const random = createSeededRandom(seed + 10_000);
      let state = gameReducer(createInitialGameState(), {
        type: "restart",
        grid: createStartingGrid(random),
        nextRow: createRandomRow(getSpawnPalette(1), random),
      });

      for (let step = 0; step < ACTIONS_PER_SESSION; step += 1) {
        let action: GameAction;

        if (state.gameOver) {
          action = {
            type: "restart",
            grid: createStartingGrid(random),
            nextRow: createRandomRow(getSpawnPalette(1), random),
          };
        } else {
          const actionType = nextInteger(random, 11);

          if (actionType < 6) {
            action = {
              type: "select-column",
              column: COLUMNS[nextInteger(random, COLUMNS.length)],
            };
          } else if (actionType < 8) {
            action = {
              type: "add-row",
              nextRowRandomValues: Array.from(
                { length: SPAWN_RANDOM_VALUE_COUNT },
                () => random(),
              ),
            };
          } else if (actionType === 8) {
            action = { type: "tick" };
          } else if (actionType === 9) {
            action = { type: "super-fever-tick" };
          } else {
            action = {
              type: "dismiss-impact",
              id: nextInteger(random, state.matchSequence + 2),
            };
          }
        }

        state = gameReducer(state, action);

        const context = `seed ${seed}, step ${step}, action ${action.type}`;
        expect(state.score, context).toBeGreaterThanOrEqual(0);
        expect(state.combo, context).toBeGreaterThanOrEqual(0);
        expect(state.superFeverTimeLeft, context).toBeGreaterThanOrEqual(0);
        expect(state.superFeverTimeLeft, context).toBeLessThanOrEqual(
          SUPER_FEVER_DURATION,
        );
        expect(state.superFeverComboProgress, context).toBeGreaterThanOrEqual(
          0,
        );
        expect(state.superFeverComboProgress, context).toBeLessThan(
          SUPER_FEVER_COMBO_REQUIREMENT,
        );
        expect(state.movesSinceMatch, context).toBeGreaterThanOrEqual(0);
        expect(state.timeLeft, context).toBeGreaterThanOrEqual(0);
        expect(state.timeLeft, context).toBeLessThanOrEqual(TIME_LIMIT);
        expect(state.grid.length, context).toBeLessThanOrEqual(MAX_ROWS);
        expect(state.nextRow, context).toHaveLength(COLUMN_COUNT);
        const currentPalette = new Set(
          getSpawnPalette(
            getLevel(state.score),
            state.superFeverTimeLeft > 0,
          ),
        );
        for (const cell of state.nextRow) {
          if (cell.item === undefined) {
            expect(cell.color, context).not.toBe("none");
            expect(
              currentPalette.has(cell.color as PlayableColor),
              context,
            ).toBe(true);
          } else {
            expect(cell.color, context).toBe("none");
            expect(ITEM_TYPES, context).toContain(cell.item);
          }
        }
        expect(findMatchingCellKeys(state.grid), context).toEqual([]);
        expectValidGrid(state.grid, context);
      }
    }
  });
});
