import { describe, expect, it } from "vitest";
import {
  BLOCK_COLORS,
  INITIAL_ROWS,
  ITEM_SPAWN_CHANCE,
  LEVEL_SCORE_STEP,
  MAX_LEVEL,
  MAX_LEVEL_ROW_INTERVAL_MS,
  MAX_ROWS,
  activateItemBlock,
  createSpawnRowFromRandomValues,
  createSeededRandom,
  createStartingGrid,
  getAutomaticRowInterval,
  getComboMoveLimit,
  getLevel,
  getMatchScore,
  getScoreMultiplier,
  getSpawnPalette,
  findBottomBlockRow,
  findMatchingCellKeys,
  moveBottomBlock,
  removeMatchedCells,
  resolveMatches,
  type CellColor,
  type GameGrid,
} from "./game";

const gridFromColumns = (...columns: CellColor[][]): GameGrid => {
  const rowCount = Math.max(...columns.map((column) => column.length));

  return Array.from({ length: rowCount }, (_, row) =>
    columns.map((column) => {
      const color = column[row] ?? "none";
      return color === "none" ? { color } : { color };
    }),
  );
};

describe("game engine", () => {
  it("creates a deterministic opening without an immediate match", () => {
    const first = createStartingGrid(createSeededRandom(42));
    const second = createStartingGrid(createSeededRandom(42));

    expect(first).toEqual(second);
    expect(first).toHaveLength(INITIAL_ROWS);
    expect(
      first.flat().filter((cell) => cell.color !== "none"),
    ).toHaveLength(INITIAL_ROWS * 3);
    expect(first.flat().every((cell) => cell.item === undefined)).toBe(true);
    expect(resolveMatches(first).removedCount).toBe(0);
  });

  it("removes every block in a vertical run of three or more", () => {
    const grid = gridFromColumns(
      ["red", "red", "red", "red"],
      ["green", "blue", "green", "blue"],
      ["blue", "green", "blue", "green"],
    );

    const result = resolveMatches(grid);

    expect(result.removedCount).toBe(4);
    expect(result.cascades).toBe(1);
    expect(findBottomBlockRow(result.grid, 0)).toBe(-1);
  });

  it("exposes matched cells before removing and collapsing them", () => {
    const grid = gridFromColumns(
      ["red", "red", "red"],
      ["blue", "green"],
      ["green", "blue"],
    );

    const matches = findMatchingCellKeys(grid);
    const collapsed = removeMatchedCells(grid, matches);

    expect(matches).toEqual(["0:0", "1:0", "2:0"]);
    expect(findBottomBlockRow(collapsed, 0)).toBe(-1);
  });

  it("resolves chain reactions until the grid is stable", () => {
    const grid = gridFromColumns(
      ["red", "blue", "blue", "blue", "red", "red"],
      ["none", "none", "none", "none", "none", "none"],
      ["none", "none", "none", "none", "none", "none"],
    );

    const result = resolveMatches(grid);

    expect(result.removedCount).toBe(6);
    expect(result.cascades).toBe(2);
    expect(result.waves).toHaveLength(2);
    expect(result.waves[0].cells.map((cell) => cell.color)).toEqual([
      "blue",
      "blue",
      "blue",
    ]);
    expect(result.waves[1].cells.map((cell) => cell.color)).toEqual([
      "red",
      "red",
      "red",
    ]);
    expect(result.grid).toEqual([]);
  });

  it("moves only the bottom block and leaves the input immutable", () => {
    const grid = gridFromColumns(
      ["red", "green"],
      ["blue"],
      ["yellow"],
    );
    const snapshot = structuredClone(grid);

    const result = moveBottomBlock(grid, 0, 1);

    expect(result.moved).toBe(true);
    expect(grid).toEqual(snapshot);
    expect(result.grid[1][0].color).toBe("none");
    expect(result.grid[1][1].color).toBe("green");
  });

  it("rejects a move into a full destination column", () => {
    const grid = gridFromColumns(
      ["red"],
      Array.from({ length: MAX_ROWS }, () => "blue" as const),
      ["green"],
    );

    const result = moveBottomBlock(grid, 0, 1);

    expect(result.moved).toBe(false);
    expect(result.reason).toBe("full-destination");
  });

  it("gives higher levels a larger combo move window", () => {
    expect(getComboMoveLimit(1)).toBe(3);
    expect(getComboMoveLimit(5)).toBe(7);
  });

  it("requires three times as many points for each level", () => {
    expect(LEVEL_SCORE_STEP).toBe(60);
    expect(getLevel(59)).toBe(1);
    expect(getLevel(60)).toBe(2);
  });

  it("caps level colors at gray", () => {
    expect(MAX_LEVEL).toBe(7);
    expect(getLevel(Number.MAX_SAFE_INTEGER)).toBe(MAX_LEVEL);
    expect(getSpawnPalette(MAX_LEVEL)).toEqual(BLOCK_COLORS);
    expect(BLOCK_COLORS.at(-1)).toBe("gray");
  });

  it("pushes a new row every three seconds only at the maximum level", () => {
    expect(MAX_LEVEL_ROW_INTERVAL_MS).toBe(3_000);
    expect(getAutomaticRowInterval(MAX_LEVEL - 1)).toBeNull();
    expect(getAutomaticRowInterval(MAX_LEVEL)).toBe(3_000);
    expect(getAutomaticRowInterval(MAX_LEVEL + 1)).toBe(3_000);
  });

  it("uses 2x Fever from combo 5 and 4x only during Super Fever", () => {
    expect(getScoreMultiplier(4)).toBe(1);
    expect(getScoreMultiplier(5)).toBe(2);
    expect(getScoreMultiplier(9)).toBe(2);
    expect(getScoreMultiplier(10)).toBe(2);
    expect(getScoreMultiplier(10, true)).toBe(4);
    expect(getMatchScore(3, 4)).toBe(6);
    expect(getMatchScore(3, 5)).toBe(14);
    expect(getMatchScore(3, 9)).toBe(14);
    expect(getMatchScore(3, 10)).toBe(14);
    expect(getMatchScore(3, 10, true)).toBe(28);
    expect(getMatchScore(0, 5)).toBe(0);
  });

  it("limits Super Fever spawns to two base colors", () => {
    expect(getSpawnPalette(8)).toEqual(BLOCK_COLORS);
    expect(getSpawnPalette(8, true)).toEqual(["red", "green"]);
  });

  it("spawns at most one deterministic random item in a row", () => {
    expect(ITEM_SPAWN_CHANCE).toBeCloseTo(0.05 / 3);

    const row = createSpawnRowFromRandomValues(
      ["red", "green", "blue"],
      [0, 0.5, 0.99, ITEM_SPAWN_CHANCE - 0.001, 0.5, 0.99],
    );
    const boundaryRow = createSpawnRowFromRandomValues(
      ["red"],
      [0, 0, 0, ITEM_SPAWN_CHANCE, 0, 0],
    );
    const forcedRow = createSpawnRowFromRandomValues(
      ["red", "green", "blue"],
      [0, 0.5, 0.99, 0.99, 0.99, 0.5],
      true,
    );

    expect(row.filter((cell) => cell.item !== undefined)).toEqual([
      { color: "none", item: "clear-rows" },
    ]);
    expect(boundaryRow.every((cell) => cell.item === undefined)).toBe(true);
    expect(forcedRow).toEqual([
      { color: "red" },
      { color: "green" },
      { color: "none", item: "clear-color" },
    ]);
  });

  it("activates a lane item against a full destination without placing it", () => {
    const grid: GameGrid = Array.from({ length: MAX_ROWS }, (_, row) => [
      row === MAX_ROWS - 1
        ? { color: "none", item: "clear-lane" as const }
        : row === 0
          ? { color: "red" as const }
          : { color: "none" as const },
      { color: row % 2 === 0 ? "green" as const : "blue" as const },
      row === 0 ? { color: "yellow" as const } : { color: "none" as const },
    ]);

    const result = activateItemBlock(grid, 0, 1);

    expect(result.activated).toBe(true);
    expect(result.removedCount).toBe(MAX_ROWS);
    expect(findBottomBlockRow(result.grid, 1)).toBe(-1);
    expect(result.grid.flat().some((cell) => cell.item !== undefined)).toBe(
      false,
    );
  });

  it("uses the nearest destination color for a board-wide color clear", () => {
    const grid: GameGrid = [
      [{ color: "red" }, { color: "green" }, { color: "red" }],
      [{ color: "none", item: "clear-color" }, { color: "red" }, { color: "blue" }],
    ];

    const result = activateItemBlock(grid, 0, 1);

    expect(result.activated).toBe(true);
    expect(result.targetColor).toBe("red");
    expect(
      result.grid.flat().filter((cell) => cell.color === "red"),
    ).toHaveLength(0);
    expect(result.removedCount).toBe(3);
  });

  it("clears up to three rows inward from the destination anchor", () => {
    const grid: GameGrid = [
      [{ color: "red" }, { color: "green" }, { color: "blue" }],
      [{ color: "yellow" }, { color: "purple" }, { color: "cyan" }],
      [{ color: "green" }, { color: "blue" }, { color: "yellow" }],
      [{ color: "red" }, { color: "green" }, { color: "blue" }],
      [{ color: "none", item: "clear-rows" }, { color: "none" }, { color: "none" }],
    ];

    const result = activateItemBlock(grid, 0, 1);

    expect(result.activated).toBe(true);
    expect(result.anchorRow).toBe(3);
    expect(new Set(result.removedCells.map((cell) => cell.row))).toEqual(
      new Set([1, 2, 3]),
    );
    expect(result.grid).toEqual([
      [{ color: "red" }, { color: "green" }, { color: "blue" }],
    ]);
  });

  it("preserves items while resolving ordinary color matches", () => {
    const grid: GameGrid = [
      [{ color: "red" }, { color: "none", item: "clear-lane" }, { color: "blue" }],
      [{ color: "red" }, { color: "none" }, { color: "green" }],
      [{ color: "red" }, { color: "none" }, { color: "blue" }],
    ];

    const result = resolveMatches(grid);

    expect(result.removedCount).toBe(3);
    expect(result.grid[0][1]).toEqual({ color: "none", item: "clear-lane" });
  });
});
