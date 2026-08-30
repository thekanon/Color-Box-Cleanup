"use client";

import { useCallback, useEffect, useMemo, useReducer } from "react";
import {
  MATCH_TIME_BONUS,
  MAX_ROWS,
  ROW_TIME_BONUS,
  TIME_LIMIT,
  createRandomRow,
  createStartingGrid,
  findBottomBlockRow,
  getComboMoveLimit,
  getLevel,
  getMatchScore,
  getPaletteForLevel,
  moveBottomBlock,
  prependRow,
  resolveMatches,
  type Cell,
  type ColumnIndex,
  type GameGrid,
  type MatchedCell,
} from "@/lib/game";

export const MATCH_IMPACT_DURATION_MS = 700;

export type GameOverReason = "time" | "stack" | null;

export interface MatchImpactCell extends MatchedCell {
  readonly wave: number;
}

export interface MatchImpact {
  readonly id: number;
  readonly cells: readonly MatchImpactCell[];
  readonly removedCount: number;
  readonly cascades: number;
  readonly scoreAwarded: number;
  readonly combo: number;
}

export interface GameState {
  readonly grid: GameGrid;
  readonly score: number;
  readonly timeLeft: number;
  readonly selectedColumn: ColumnIndex | null;
  readonly gameOver: boolean;
  readonly gameOverReason: GameOverReason;
  readonly status: string;
  readonly impact: MatchImpact | null;
  readonly matchSequence: number;
  readonly combo: number;
  readonly movesSinceMatch: number;
}

export type GameAction =
  | { readonly type: "tick" }
  | { readonly type: "select-column"; readonly column: ColumnIndex }
  | { readonly type: "add-row"; readonly row: ReadonlyArray<Cell> }
  | { readonly type: "dismiss-impact"; readonly id: number }
  | { readonly type: "restart"; readonly grid: GameGrid };

export const createInitialGameState = (): GameState => ({
  grid: createStartingGrid(),
  score: 0,
  timeLeft: TIME_LIMIT,
  selectedColumn: null,
  gameOver: false,
  gameOverReason: null,
  status: "옮길 블록이 있는 레인을 선택하세요.",
  impact: null,
  matchSequence: 0,
  combo: 0,
  movesSinceMatch: 0,
});

type GridChangeSource = "move" | "add-row";

const applyGridChange = (
  state: GameState,
  grid: GameGrid,
  baseTimeBonus: number,
  fallbackStatus: string,
  source: GridChangeSource,
): GameState => {
  const resolution = resolveMatches(grid);
  const hasMatch = resolution.removedCount > 0;
  const moveLimit = getComboMoveLimit(getLevel(state.score));
  const nextMoveCount =
    source === "add-row"
      ? 0
      : state.combo > 0
        ? state.movesSinceMatch + 1
        : 0;
  const comboExpired =
    !hasMatch &&
    source === "move" &&
    state.combo > 0 &&
    nextMoveCount >= moveLimit;
  const combo = hasMatch
    ? state.combo + 1
    : comboExpired
      ? 0
      : state.combo;
  const movesSinceMatch =
    hasMatch || comboExpired ? 0 : nextMoveCount;
  const scoreAwarded = getMatchScore(resolution.removedCount, combo);
  const matchSequence = hasMatch
    ? state.matchSequence + 1
    : state.matchSequence;
  const impact: MatchImpact | null = hasMatch
    ? {
        id: matchSequence,
        cells: resolution.waves.flatMap((wave, waveIndex) =>
          wave.cells.map((cell) => ({ ...cell, wave: waveIndex })),
        ),
        removedCount: resolution.removedCount,
        cascades: resolution.cascades,
        scoreAwarded,
        combo,
      }
    : state.impact;

  return {
    ...state,
    grid: resolution.grid,
    score: state.score + scoreAwarded,
    timeLeft: Math.min(
      TIME_LIMIT,
      state.timeLeft +
        baseTimeBonus +
        resolution.cascades * MATCH_TIME_BONUS,
    ),
    selectedColumn: null,
    impact,
    matchSequence,
    combo,
    movesSinceMatch,
    status:
      hasMatch
        ? resolution.cascades > 1
          ? `${resolution.removedCount}개 정리 · ${resolution.cascades}연쇄 · ${combo}콤보 · +${scoreAwarded}점`
          : `${resolution.removedCount}개 정리 · ${combo}콤보 · +${scoreAwarded}점`
        : comboExpired
          ? `이동 ${moveLimit}회 안에 정리하지 못해 콤보가 종료됐습니다.`
          : source === "move" && combo > 0
            ? `${combo}콤보 유지 · 블록 제거까지 ${moveLimit - movesSinceMatch}회 남았습니다.`
            : source === "add-row" && combo > 0
              ? `${combo}콤보 유지 · 이동 횟수가 초기화됐습니다.`
              : fallbackStatus,
  };
};

export const gameReducer = (
  state: GameState,
  action: GameAction,
): GameState => {
  switch (action.type) {
    case "tick": {
      if (state.gameOver) {
        return state;
      }

      const timeLeft = Math.max(0, state.timeLeft - 1);
      return {
        ...state,
        timeLeft,
        gameOver: timeLeft === 0,
        gameOverReason: timeLeft === 0 ? "time" : null,
        selectedColumn: timeLeft === 0 ? null : state.selectedColumn,
        status:
          timeLeft === 0 ? "시간이 끝났습니다." : state.status,
      };
    }

    case "select-column": {
      if (state.gameOver) {
        return state;
      }

      if (state.selectedColumn === null) {
        if (findBottomBlockRow(state.grid, action.column) < 0) {
          return { ...state, status: "이 레인에는 옮길 블록이 없습니다." };
        }

        return {
          ...state,
          selectedColumn: action.column,
          status: "목적지 레인을 선택하세요. 같은 레인을 누르면 취소됩니다.",
        };
      }

      if (state.selectedColumn === action.column) {
        return {
          ...state,
          selectedColumn: null,
          status: "선택을 취소했습니다.",
        };
      }

      const move = moveBottomBlock(
        state.grid,
        state.selectedColumn,
        action.column,
      );

      if (!move.moved) {
        return {
          ...state,
          status: "목적지 레인이 가득 찼습니다. 다른 레인을 선택하세요.",
        };
      }

      return applyGridChange(
        state,
        move.grid,
        0,
        "블록을 옮겼습니다.",
        "move",
      );
    }

    case "add-row": {
      if (state.gameOver) {
        return state;
      }

      if (state.grid.length >= MAX_ROWS) {
        return {
          ...state,
          gameOver: true,
          gameOverReason: "stack",
          selectedColumn: null,
          status: "보드가 가득 찼습니다.",
        };
      }

      return applyGridChange(
        state,
        prependRow(state.grid, action.row),
        ROW_TIME_BONUS,
        "새 블록 행을 추가했습니다.",
        "add-row",
      );
    }

    case "dismiss-impact": {
      if (state.impact?.id !== action.id) {
        return state;
      }

      return { ...state, impact: null };
    }

    case "restart":
      return { ...createInitialGameState(), grid: action.grid };
  }
};

const useGame = () => {
  const [state, dispatch] = useReducer(
    gameReducer,
    undefined,
    createInitialGameState,
  );
  const level = getLevel(state.score);
  const palette = useMemo(() => getPaletteForLevel(level), [level]);

  useEffect(() => {
    if (state.gameOver) {
      return;
    }

    const timer = window.setInterval(() => {
      dispatch({ type: "tick" });
    }, 1_000);

    return () => window.clearInterval(timer);
  }, [state.gameOver]);

  useEffect(() => {
    if (state.impact === null) {
      return;
    }

    const impactId = state.impact.id;
    const matchTimer = window.setTimeout(() => {
      dispatch({ type: "dismiss-impact", id: impactId });
    }, MATCH_IMPACT_DURATION_MS);

    return () => window.clearTimeout(matchTimer);
  }, [state.impact]);

  const selectColumn = useCallback((column: ColumnIndex) => {
    dispatch({ type: "select-column", column });
  }, []);

  const addRow = useCallback(() => {
    dispatch({ type: "add-row", row: createRandomRow(palette) });
  }, [palette]);

  const restart = useCallback(() => {
    dispatch({ type: "restart", grid: createStartingGrid(Math.random) });
  }, []);

  return { state, level, selectColumn, addRow, restart } as const;
};

export default useGame;
