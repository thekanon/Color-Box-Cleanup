import { describe, expect, it } from "vitest";
import {
  MAX_ROWS,
  createRandomRow,
  type GameGrid,
} from "@/lib/game";
import {
  createInitialGameState,
  gameReducer,
  type GameState,
} from "./useGame";

describe("game reducer", () => {
  it("selects a source lane and cancels when it is selected again", () => {
    const initial = createInitialGameState();
    const selected = gameReducer(initial, {
      type: "select-column",
      column: 0,
    });
    const cancelled = gameReducer(selected, {
      type: "select-column",
      column: 0,
    });

    expect(selected.selectedColumn).toBe(0);
    expect(cancelled.selectedColumn).toBeNull();
  });

  it("ends the game when the final second elapses", () => {
    const state: GameState = { ...createInitialGameState(), timeLeft: 1 };
    const result = gameReducer(state, { type: "tick" });

    expect(result.timeLeft).toBe(0);
    expect(result.gameOver).toBe(true);
    expect(result.gameOverReason).toBe("time");
  });

  it("ends the game when adding beyond the board limit", () => {
    const row = createRandomRow(["red"]);
    const state: GameState = {
      ...createInitialGameState(),
      grid: Array.from({ length: MAX_ROWS }, () => row),
    };
    const result = gameReducer(state, { type: "add-row", row });

    expect(result.gameOver).toBe(true);
    expect(result.gameOverReason).toBe("stack");
  });

  it("resolves a match immediately while keeping a visual impact", () => {
    const grid: GameGrid = [
      [{ color: "red" }, { color: "red" }, { color: "blue" }],
      [{ color: "none" }, { color: "red" }, { color: "green" }],
    ];
    const state: GameState = { ...createInitialGameState(), grid };
    const sourceSelected = gameReducer(state, {
      type: "select-column",
      column: 0,
    });
    const impact = gameReducer(sourceSelected, {
      type: "select-column",
      column: 1,
    });

    expect(impact.score).toBe(3);
    expect(impact.impact?.cells.map((cell) => cell.key)).toEqual([
      "0:1",
      "1:1",
      "2:1",
    ]);
    expect(impact.grid).toHaveLength(2);

    const continued = gameReducer(impact, {
      type: "select-column",
      column: 2,
    });

    expect(continued.selectedColumn).toBe(2);
    expect(continued.impact).toBe(impact.impact);
  });

  it("keeps the countdown running during a match impact", () => {
    const state: GameState = {
      ...createInitialGameState(),
      impact: {
        id: 1,
        cells: [],
        removedCount: 3,
        cascades: 1,
        scoreAwarded: 3,
        combo: 1,
      },
    };

    expect(gameReducer(state, { type: "tick" }).timeLeft).toBe(9);
  });

  it("resolves cascades at once and keeps every wave for the effect", () => {
    const grid: GameGrid = [
      [{ color: "red" }, { color: "none" }, { color: "none" }],
      [{ color: "blue" }, { color: "none" }, { color: "none" }],
      [{ color: "blue" }, { color: "none" }, { color: "none" }],
      [{ color: "blue" }, { color: "none" }, { color: "none" }],
      [{ color: "red" }, { color: "none" }, { color: "none" }],
      [{ color: "red" }, { color: "none" }, { color: "none" }],
    ];
    const state: GameState = {
      ...createInitialGameState(),
      grid,
    };

    const resolved = gameReducer(state, {
      type: "add-row",
      row: [{ color: "green" }, { color: "none" }, { color: "none" }],
    });

    expect(resolved.score).toBe(6);
    expect(resolved.grid).toEqual([
      [{ color: "green" }, { color: "none" }, { color: "none" }],
    ]);
    expect(resolved.impact?.cascades).toBe(2);
    expect(resolved.impact?.cells).toHaveLength(6);
    expect(resolved.status).toBe("6개 정리 · 2연쇄 · 1콤보 · +6점");
  });

  it("dismisses only the current impact", () => {
    const state: GameState = {
      ...createInitialGameState(),
      impact: {
        id: 2,
        cells: [],
        removedCount: 3,
        cascades: 1,
        scoreAwarded: 3,
        combo: 1,
      },
    };

    expect(
      gameReducer(state, { type: "dismiss-impact", id: 1 }),
    ).toBe(state);
    expect(
      gameReducer(state, { type: "dismiss-impact", id: 2 }).impact,
    ).toBeNull();
  });

  it("continues a combo when a match lands on the final allowed move", () => {
    const state: GameState = {
      ...createInitialGameState(),
      grid: [
        [{ color: "blue" }, { color: "blue" }, { color: "green" }],
        [{ color: "none" }, { color: "blue" }, { color: "none" }],
      ],
      combo: 2,
      movesSinceMatch: 2,
      selectedColumn: 0,
    };

    const result = gameReducer(state, {
      type: "select-column",
      column: 1,
    });

    expect(result.combo).toBe(3);
    expect(result.movesSinceMatch).toBe(0);
    expect(result.score).toBe(5);
    expect(result.impact?.scoreAwarded).toBe(5);
  });

  it("ends a combo when its move limit is used without a match", () => {
    const state: GameState = {
      ...createInitialGameState(),
      grid: [
        [{ color: "red" }, { color: "blue" }, { color: "green" }],
      ],
      combo: 2,
      movesSinceMatch: 2,
      selectedColumn: 0,
    };

    const result = gameReducer(state, {
      type: "select-column",
      column: 1,
    });

    expect(result.combo).toBe(0);
    expect(result.movesSinceMatch).toBe(0);
    expect(result.status).toContain("콤보가 종료");
  });

  it("reports the remaining move count after every combo move", () => {
    const state: GameState = {
      ...createInitialGameState(),
      grid: [
        [{ color: "red" }, { color: "blue" }, { color: "green" }],
      ],
      combo: 2,
      movesSinceMatch: 1,
      selectedColumn: 0,
    };

    const result = gameReducer(state, {
      type: "select-column",
      column: 1,
    });

    expect(result.combo).toBe(2);
    expect(result.movesSinceMatch).toBe(2);
    expect(result.status).toBe(
      "2콤보 유지 · 블록 제거까지 1회 남았습니다.",
    );
  });

  it("resets combo move count when a row is added", () => {
    const state: GameState = {
      ...createInitialGameState(),
      grid: [
        [{ color: "red" }, { color: "blue" }, { color: "green" }],
      ],
      combo: 2,
      movesSinceMatch: 2,
    };

    const result = gameReducer(state, {
      type: "add-row",
      row: [{ color: "green" }, { color: "red" }, { color: "blue" }],
    });

    expect(result.combo).toBe(2);
    expect(result.movesSinceMatch).toBe(0);
  });
});
