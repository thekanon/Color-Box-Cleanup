import { describe, expect, it } from "vitest";
import {
  MAX_ROWS,
  createSeededRandom,
  createStartingGrid,
  getComboMoveLimit,
  getMatchScore,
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
    columns.map((column) => ({ color: column[row] ?? "none" })),
  );
};

describe("game engine", () => {
  it("creates a deterministic opening without an immediate match", () => {
    const first = createStartingGrid(createSeededRandom(42));
    const second = createStartingGrid(createSeededRandom(42));

    expect(first).toEqual(second);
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

  it("increases combo score gradually and caps it at double points", () => {
    expect([1, 2, 3, 4, 5, 8].map((combo) => getMatchScore(4, combo))).toEqual([
      4, 5, 6, 7, 8, 8,
    ]);
    expect(getMatchScore(0, 5)).toBe(0);
  });
});
