import { describe, expect, it } from "vitest";
import {
  ITEM_PITY_ROW_LIMIT,
  MAX_ROWS,
  SUPER_FEVER_COMBO_REQUIREMENT,
  SUPER_FEVER_DURATION,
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
    const state: GameState = {
      ...createInitialGameState(),
      hasStarted: true,
      timeLeft: 1,
    };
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
      nextRow: row,
      hasStarted: true,
    };
    const result = gameReducer(state, {
      type: "add-row",
      nextRowRandomValues: [0, 0, 0],
    });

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
      hasStarted: true,
      impact: {
        id: 1,
        kind: "match",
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
      nextRow: [
        { color: "green" },
        { color: "none" },
        { color: "none" },
      ],
      hasStarted: true,
    };

    const resolved = gameReducer(state, {
      type: "add-row",
      nextRowRandomValues: [0, 0.5, 0.99],
    });

    expect(resolved.score).toBe(6);
    expect(resolved.grid).toEqual([
      [{ color: "green" }, { color: "none" }, { color: "none" }],
    ]);
    expect(resolved.impact?.cascades).toBe(2);
    expect(resolved.impact?.cells).toHaveLength(6);
    expect(resolved.status).toBe(
      "6개 정리 · 2연쇄 · 1콤보 · 점수 1배 · +6점",
    );
  });

  it("dismisses only the current impact", () => {
    const state: GameState = {
      ...createInitialGameState(),
      impact: {
        id: 2,
        kind: "match",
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
      superFeverComboProgress: 2,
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
    expect(result.superFeverComboProgress).toBe(0);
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
      nextRow: [
        { color: "green" },
        { color: "red" },
        { color: "blue" },
      ],
      hasStarted: true,
      combo: 2,
      movesSinceMatch: 2,
    };

    const result = gameReducer(state, {
      type: "add-row",
      nextRowRandomValues: [0.99, 0.5, 0],
    });

    expect(result.combo).toBe(2);
    expect(result.movesSinceMatch).toBe(0);
    expect(result.rowResetAvailable).toBe(false);
  });

  it("keeps the selected lane when a row is added automatically", () => {
    const state: GameState = {
      ...createInitialGameState(),
      grid: [[{ color: "red" }, { color: "green" }, { color: "blue" }]],
      nextRow: [
        { color: "yellow" },
        { color: "purple" },
        { color: "cyan" },
      ],
      hasStarted: true,
      selectedColumn: 1,
    };

    const automaticResult = gameReducer(state, {
      type: "add-row",
      automatic: true,
      nextRowRandomValues: [0, 0.4, 0.8],
    });
    const manualResult = gameReducer(state, {
      type: "add-row",
      nextRowRandomValues: [0, 0.4, 0.8],
    });

    expect(automaticResult.selectedColumn).toBe(1);
    expect(manualResult.selectedColumn).toBeNull();
  });

  it("keeps the timer at ten seconds until a valid lane is selected", () => {
    const emptyState: GameState = {
      ...createInitialGameState(),
      grid: [],
    };

    expect(gameReducer(emptyState, { type: "tick" })).toBe(emptyState);

    const invalidSelection = gameReducer(emptyState, {
      type: "select-column",
      column: 0,
    });
    expect(invalidSelection.hasStarted).toBe(false);
    expect(invalidSelection.timeLeft).toBe(10);

    const ready = createInitialGameState();
    const started = gameReducer(ready, {
      type: "select-column",
      column: 0,
    });
    expect(started.hasStarted).toBe(true);
    expect(started.status).toContain("게임 시작 · 10초");
    expect(gameReducer(started, { type: "tick" }).timeLeft).toBe(9);
  });

  it("does not allow a row to be added before the timer starts", () => {
    const state = createInitialGameState();
    const result = gameReducer(state, {
      type: "add-row",
      nextRowRandomValues: [0, 0, 0],
    });

    expect(result.grid).toBe(state.grid);
    expect(result.hasStarted).toBe(false);
    expect(result.rowsAdded).toBe(0);
    expect(result.status).toContain("레인을 선택");
  });

  it("pauses countdown and board input while the legend is open", () => {
    const ready = createInitialGameState();
    const pausedReady = gameReducer(ready, {
      type: "set-paused",
      paused: true,
    });

    expect(pausedReady.isPaused).toBe(true);
    expect(
      gameReducer(pausedReady, { type: "select-column", column: 0 }),
    ).toBe(pausedReady);

    const playing: GameState = {
      ...createInitialGameState(),
      hasStarted: true,
      superFeverTimeLeft: SUPER_FEVER_DURATION,
      selectedColumn: 0,
    };
    const paused = gameReducer(playing, {
      type: "set-paused",
      paused: true,
    });

    expect(paused.isPaused).toBe(true);
    expect(paused.selectedColumn).toBe(0);
    expect(gameReducer(paused, { type: "tick" })).toBe(paused);
    expect(gameReducer(paused, { type: "super-fever-tick" })).toBe(paused);
    expect(
      gameReducer(paused, { type: "select-column", column: 0 }),
    ).toBe(paused);

    const resumed = gameReducer(paused, {
      type: "set-paused",
      paused: false,
    });
    expect(resumed.isPaused).toBe(false);
    expect(resumed.selectedColumn).toBe(0);
    const ticked = gameReducer(resumed, { type: "tick" });
    expect(ticked.timeLeft).toBe(9);
    expect(ticked.superFeverTimeLeft).toBe(SUPER_FEVER_DURATION);
    expect(
      gameReducer(ticked, { type: "super-fever-tick" })
        .superFeverTimeLeft,
    ).toBe(SUPER_FEVER_DURATION - 1);
  });

  it("consumes the visible next row and stores the following preview", () => {
    const preview = createRandomRow(["yellow"]);
    const state: GameState = {
      ...createInitialGameState(),
      grid: [[{ color: "red" }, { color: "green" }, { color: "blue" }]],
      nextRow: preview,
      hasStarted: true,
    };

    const result = gameReducer(state, {
      type: "add-row",
      nextRowRandomValues: [0, 0.4, 0.8],
    });

    expect(result.grid[0]).toEqual(preview);
    expect(result.nextRow).toEqual([
      { color: "red" },
      { color: "green" },
      { color: "blue" },
    ]);
    expect(result.rowsAdded).toBe(1);
  });

  it("allows only one row reset in the same combo window", () => {
    const firstPreview = [
      { color: "yellow" as const },
      { color: "purple" as const },
      { color: "cyan" as const },
    ];
    const state: GameState = {
      ...createInitialGameState(),
      grid: [[{ color: "red" }, { color: "green" }, { color: "blue" }]],
      nextRow: firstPreview,
      hasStarted: true,
      combo: 2,
      movesSinceMatch: 2,
    };
    const first = gameReducer(state, {
      type: "add-row",
      nextRowRandomValues: [0.2, 0.5, 0.8],
    });
    const movedState: GameState = { ...first, movesSinceMatch: 2 };
    const second = gameReducer(movedState, {
      type: "add-row",
      nextRowRandomValues: [0.8, 0.5, 0.2],
    });

    expect(first.movesSinceMatch).toBe(0);
    expect(first.rowResetAvailable).toBe(false);
    expect(second.movesSinceMatch).toBe(2);
    expect(second.rowResetAvailable).toBe(false);
    expect(second.status).toContain("이미 사용");
  });

  it("uses the newly reached level palette for the following preview", () => {
    const state: GameState = {
      ...createInitialGameState(),
      grid: [
        [{ color: "red" }, { color: "green" }, { color: "blue" }],
        [{ color: "red" }, { color: "blue" }, { color: "green" }],
      ],
      nextRow: [
        { color: "red" },
        { color: "yellow" },
        { color: "purple" },
      ],
      score: 59,
      hasStarted: true,
    };

    const result = gameReducer(state, {
      type: "add-row",
      nextRowRandomValues: [0.99, 0.99, 0.99],
    });

    expect(result.score).toBe(62);
    expect(result.nextRow).toEqual([
      { color: "yellow" },
      { color: "yellow" },
      { color: "yellow" },
    ]);
  });

  it("opens a fresh row reset window after the next match", () => {
    const state: GameState = {
      ...createInitialGameState(),
      grid: [
        [{ color: "blue" }, { color: "blue" }, { color: "green" }],
        [{ color: "none" }, { color: "blue" }, { color: "none" }],
      ],
      hasStarted: true,
      combo: 2,
      movesSinceMatch: 2,
      rowResetAvailable: false,
      selectedColumn: 0,
    };

    const result = gameReducer(state, {
      type: "select-column",
      column: 1,
    });

    expect(result.combo).toBe(3);
    expect(result.rowResetAvailable).toBe(true);
    expect(result.blocksCleared).toBe(3);
    expect(result.maxCombo).toBe(3);
    expect(result.maxCascades).toBe(1);
  });

  it.each([
    {
      startingCombo: 4,
      superFeverComboProgress: 4,
      expectedCombo: 5,
      expectedScore: 14,
      expectedSuperFeverTime: 0,
    },
    {
      startingCombo: 9,
      superFeverComboProgress: 9,
      expectedCombo: 10,
      expectedScore: 28,
      expectedSuperFeverTime: SUPER_FEVER_DURATION,
    },
  ])(
    "applies the new Fever multiplier on the $expectedCombo combo clear",
    ({
      startingCombo,
      superFeverComboProgress,
      expectedCombo,
      expectedScore,
      expectedSuperFeverTime,
    }) => {
      const state: GameState = {
        ...createInitialGameState(),
        grid: [
          [{ color: "blue" }, { color: "blue" }, { color: "green" }],
          [{ color: "none" }, { color: "blue" }, { color: "none" }],
        ],
        combo: startingCombo,
        superFeverComboProgress,
        selectedColumn: 0,
      };

      const result = gameReducer(state, {
        type: "select-column",
        column: 1,
      });

      expect(result.combo).toBe(expectedCombo);
      expect(result.score).toBe(expectedScore);
      expect(result.impact?.scoreAwarded).toBe(expectedScore);
      expect(result.superFeverTimeLeft).toBe(expectedSuperFeverTime);
      expect(result.status).toContain(
        expectedCombo === 10 ? "점수 4배" : "점수 2배",
      );
    },
  );

  it("keeps an announced preview unchanged when entering Super Fever", () => {
    const preview = createRandomRow(["purple"]);
    const state: GameState = {
      ...createInitialGameState(),
      grid: [
        [{ color: "blue" }, { color: "blue" }, { color: "green" }],
        [{ color: "none" }, { color: "blue" }, { color: "none" }],
      ],
      nextRow: preview,
      combo: 9,
      superFeverComboProgress: 9,
      selectedColumn: 0,
    };

    const result = gameReducer(state, {
      type: "select-column",
      column: 1,
    });

    expect(result.combo).toBe(10);
    expect(result.superFeverTimeLeft).toBe(SUPER_FEVER_DURATION);
    expect(result.nextRow).toBe(preview);
  });

  it("clears every remaining row when Super Fever starts", () => {
    const state: GameState = {
      ...createInitialGameState(),
      grid: [
        [{ color: "blue" }, { color: "blue" }, { color: "green" }],
        [{ color: "none" }, { color: "blue" }, { color: "none" }],
      ],
      combo: 9,
      superFeverComboProgress: 9,
      selectedColumn: 0,
    };

    const result = gameReducer(state, {
      type: "select-column",
      column: 1,
    });

    expect(result.grid).toEqual([]);
    expect(result.blocksCleared).toBe(4);
    expect(result.score).toBe(28);
    expect(result.status).toContain("보드 전체 정리 1개");
  });

  it("ends Super Fever after five seconds and requires ten fresh combo clears", () => {
    let state: GameState = {
      ...createInitialGameState(),
      hasStarted: true,
      combo: 10,
      superFeverTimeLeft: SUPER_FEVER_DURATION,
      superFeverComboProgress: 0,
    };

    for (let second = SUPER_FEVER_DURATION - 1; second >= 0; second -= 1) {
      state = gameReducer(state, { type: "super-fever-tick" });
      expect(state.superFeverTimeLeft).toBe(second);
    }

    expect(state.combo).toBe(10);
    expect(state.superFeverComboProgress).toBe(0);
    expect(state.status).toContain("슈퍼 피버 종료");

    for (
      let progress = 1;
      progress < SUPER_FEVER_COMBO_REQUIREMENT;
      progress += 1
    ) {
      state = gameReducer(
        {
          ...state,
          grid: [
            [{ color: "blue" }, { color: "blue" }, { color: "green" }],
            [{ color: "none" }, { color: "blue" }, { color: "none" }],
          ],
          selectedColumn: 0,
        },
        { type: "select-column", column: 1 },
      );

      expect(state.superFeverComboProgress).toBe(progress);
      expect(state.superFeverTimeLeft).toBe(0);
      expect(state.impact?.scoreAwarded).toBe(14);
    }

    const reactivated = gameReducer(
      {
        ...state,
        grid: [
          [{ color: "blue" }, { color: "blue" }, { color: "green" }],
          [{ color: "none" }, { color: "blue" }, { color: "none" }],
        ],
        selectedColumn: 0,
      },
      { type: "select-column", column: 1 },
    );

    expect(reactivated.combo).toBe(20);
    expect(reactivated.superFeverComboProgress).toBe(0);
    expect(reactivated.superFeverTimeLeft).toBe(SUPER_FEVER_DURATION);
    expect(reactivated.impact?.scoreAwarded).toBe(28);
  });

  it("uses only two base colors for previews created in Super Fever", () => {
    const state: GameState = {
      ...createInitialGameState(),
      grid: [[{ color: "red" }, { color: "green" }, { color: "blue" }]],
      nextRow: createRandomRow(["purple"]),
      score: 140,
      combo: 10,
      superFeverTimeLeft: SUPER_FEVER_DURATION,
      hasStarted: true,
    };

    const result = gameReducer(state, {
      type: "add-row",
      nextRowRandomValues: [0.99, 0.99, 0.99, 1, 0, 0],
    });

    expect(result.nextRow).toEqual([
      { color: "green" },
      { color: "green" },
      { color: "green" },
    ]);
  });

  it("guarantees an item after 36 consecutive item-free previews", () => {
    const state: GameState = {
      ...createInitialGameState(),
      grid: [[{ color: "red" }, { color: "green" }, { color: "blue" }]],
      nextRow: [
        { color: "green" },
        { color: "blue" },
        { color: "red" },
      ],
      hasStarted: true,
      itemMissStreak: ITEM_PITY_ROW_LIMIT,
    };
    const randomValues = [0, 0.5, 0.99, 0.99, 0.99, 0.5];
    const beforeLimit = gameReducer(
      { ...state, itemMissStreak: ITEM_PITY_ROW_LIMIT - 1 },
      {
        type: "add-row",
        nextRowRandomValues: randomValues,
      },
    );

    const result = gameReducer(state, {
      type: "add-row",
      nextRowRandomValues: randomValues,
    });

    expect(beforeLimit.nextRow.every((cell) => cell.item === undefined)).toBe(
      true,
    );
    expect(beforeLimit.itemMissStreak).toBe(ITEM_PITY_ROW_LIMIT);
    expect(result.nextRow).toEqual([
      { color: "red" },
      { color: "green" },
      { color: "none", item: "clear-color" },
    ]);
    expect(result.itemMissStreak).toBe(0);
  });

  it("consumes a lane item on another lane and advances Fever once", () => {
    const state: GameState = {
      ...createInitialGameState(),
      grid: [
        [{ color: "red" }, { color: "green" }, { color: "blue" }],
        [
          { color: "none", item: "clear-lane" },
          { color: "yellow" },
          { color: "none" },
        ],
      ],
      combo: 4,
      selectedColumn: 0,
    };

    const result = gameReducer(state, {
      type: "select-column",
      column: 1,
    });

    expect(result.combo).toBe(5);
    expect(result.score).toBe(4);
    expect(result.blocksCleared).toBe(2);
    expect(result.grid).toEqual([
      [{ color: "red" }, { color: "none" }, { color: "blue" }],
    ]);
    expect(result.impact).toMatchObject({
      kind: "item",
      item: "clear-lane",
      combo: 5,
      scoreAwarded: 4,
    });
    expect(result.status).toContain("레인 전체 제거 아이템 발동");
  });

  it("keeps an item selected when the destination lane is empty", () => {
    const grid: GameGrid = [
      [
        { color: "none", item: "clear-color" },
        { color: "none" },
        { color: "blue" },
      ],
    ];
    const state: GameState = {
      ...createInitialGameState(),
      grid,
      selectedColumn: 0,
    };

    const result = gameReducer(state, {
      type: "select-column",
      column: 1,
    });

    expect(result.grid).toBe(grid);
    expect(result.selectedColumn).toBe(0);
    expect(result.combo).toBe(0);
    expect(result.status).toContain("기준이 될 블록이 없습니다");
  });

  it("returns to READY with fresh run statistics after restart", () => {
    const state: GameState = {
      ...createInitialGameState(),
      hasStarted: true,
      score: 42,
      blocksCleared: 18,
      runId: 4,
    };
    const grid: GameGrid = [
      [{ color: "red" }, { color: "green" }, { color: "blue" }],
    ];
    const nextRow = createRandomRow(["yellow"]);
    const result = gameReducer(state, { type: "restart", grid, nextRow });

    expect(result.grid).toBe(grid);
    expect(result.nextRow).toBe(nextRow);
    expect(result.hasStarted).toBe(false);
    expect(result.score).toBe(0);
    expect(result.blocksCleared).toBe(0);
    expect(result.runId).toBe(5);
  });
});
