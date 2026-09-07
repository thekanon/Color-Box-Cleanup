"use client";

import { useCallback, useEffect, useReducer, useRef } from "react";
import {
  ITEM_PITY_ROW_LIMIT,
  MATCH_TIME_BONUS,
  MAX_ROWS,
  ROW_TIME_BONUS,
  SPAWN_RANDOM_VALUE_COUNT,
  SUPER_FEVER_COMBO_REQUIREMENT,
  SUPER_FEVER_DURATION,
  TIME_LIMIT,
  activateItemBlock,
  createSeededRandom,
  createSpawnRow,
  createSpawnRowFromRandomValues,
  createStartingGrid,
  findBottomBlockRow,
  getAutomaticRowInterval,
  getComboMoveLimit,
  getItemScore,
  getLevel,
  getMatchScore,
  getScoreMultiplier,
  getSpawnPalette,
  isOccupiedCell,
  isItemCell,
  moveBottomBlock,
  prependRow,
  resolveMatches,
  type Cell,
  type ColumnIndex,
  type GameGrid,
  type ItemActivationResult,
  type ItemType,
  type MatchedCell,
} from "@/lib/game";

export const MATCH_IMPACT_DURATION_MS = 700;

export type GameOverReason = "time" | "stack" | null;

export interface MatchImpactCell extends MatchedCell {
  readonly wave: number;
}

export interface MatchImpact {
  readonly id: number;
  readonly kind: "match" | "item";
  readonly item?: ItemType;
  readonly cells: readonly MatchImpactCell[];
  readonly removedCount: number;
  readonly cascades: number;
  readonly scoreAwarded: number;
  readonly combo: number;
}

export interface GameState {
  readonly grid: GameGrid;
  readonly nextRow: ReadonlyArray<Cell>;
  readonly score: number;
  readonly timeLeft: number;
  readonly hasStarted: boolean;
  readonly isPaused: boolean;
  readonly selectedColumn: ColumnIndex | null;
  readonly gameOver: boolean;
  readonly gameOverReason: GameOverReason;
  readonly status: string;
  readonly impact: MatchImpact | null;
  readonly matchSequence: number;
  readonly combo: number;
  readonly superFeverTimeLeft: number;
  readonly superFeverComboProgress: number;
  readonly movesSinceMatch: number;
  readonly rowResetAvailable: boolean;
  readonly blocksCleared: number;
  readonly maxCombo: number;
  readonly maxCascades: number;
  readonly rowsAdded: number;
  readonly itemMissStreak: number;
  readonly runId: number;
}

export type GameAction =
  | { readonly type: "tick" }
  | { readonly type: "super-fever-tick" }
  | { readonly type: "set-paused"; readonly paused: boolean }
  | { readonly type: "select-column"; readonly column: ColumnIndex }
  | {
      readonly type: "add-row";
      readonly nextRowRandomValues: ReadonlyArray<number>;
      readonly automatic?: boolean;
    }
  | { readonly type: "dismiss-impact"; readonly id: number }
  | {
      readonly type: "restart";
      readonly grid: GameGrid;
      readonly nextRow: ReadonlyArray<Cell>;
    };

const INITIAL_SEED = 2_024_10_24;

const createSession = (random: () => number) => ({
  grid: createStartingGrid(random),
  nextRow: createSpawnRow(getSpawnPalette(1), random),
});

export const createInitialGameState = (): GameState => {
  const session = createSession(createSeededRandom(INITIAL_SEED));

  return {
    ...session,
    score: 0,
    timeLeft: TIME_LIMIT,
    hasStarted: false,
    isPaused: false,
    selectedColumn: null,
    gameOver: false,
    gameOverReason: null,
    status: "READY · 레인을 선택하면 10초 타이머가 시작됩니다.",
    impact: null,
    matchSequence: 0,
    combo: 0,
    superFeverTimeLeft: 0,
    superFeverComboProgress: 0,
    movesSinceMatch: 0,
    rowResetAvailable: true,
    blocksCleared: 0,
    maxCombo: 0,
    maxCascades: 0,
    rowsAdded: 0,
    itemMissStreak: session.nextRow.some(isItemCell) ? 0 : 1,
    runId: 0,
  };
};

type GridChangeSource = "move" | "add-row";

interface GridChangeOptions {
  readonly itemActivation?: ItemActivationResult;
}

const ITEM_STATUS_LABELS: Record<ItemType, string> = {
  "clear-lane": "레인 전체 제거",
  "clear-color": "같은 색 전체 제거",
  "clear-rows": "3행 제거",
};

const applyGridChange = (
  state: GameState,
  grid: GameGrid,
  baseTimeBonus: number,
  fallbackStatus: string,
  source: GridChangeSource,
  options: GridChangeOptions = {},
): GameState => {
  const resolution = resolveMatches(grid);
  const itemRemovedCount =
    options.itemActivation?.removedCells.filter(
      ({ cell }) => cell.color !== "none",
    ).length ?? 0;
  const totalRemovedCount = itemRemovedCount + resolution.removedCount;
  const hasClear = totalRemovedCount > 0;
  const moveLimit = getComboMoveLimit(getLevel(state.score));
  const resetsComboWindow =
    source === "add-row" && state.combo > 0 && state.rowResetAvailable;
  const nextMoveCount =
    source === "add-row"
      ? resetsComboWindow
        ? 0
        : state.movesSinceMatch
      : state.combo > 0
        ? state.movesSinceMatch + 1
        : 0;
  const comboExpired =
    !hasClear &&
    source === "move" &&
    state.combo > 0 &&
    nextMoveCount >= moveLimit;
  const combo = hasClear
    ? state.combo + 1
    : comboExpired
      ? 0
      : state.combo;
  const chargedSuperFeverCombo =
    hasClear && state.superFeverTimeLeft === 0
      ? state.superFeverComboProgress + 1
      : state.superFeverComboProgress;
  const superFeverStarted =
    state.superFeverTimeLeft === 0 &&
    chargedSuperFeverCombo >= SUPER_FEVER_COMBO_REQUIREMENT;
  const superFeverTimeLeft = superFeverStarted
    ? SUPER_FEVER_DURATION
    : state.superFeverTimeLeft;
  const superFeverComboProgress =
    superFeverStarted || comboExpired ? 0 : chargedSuperFeverCombo;
  const isSuperFever = superFeverTimeLeft > 0;
  const superFeverBoardClearCount = superFeverStarted
    ? resolution.grid.flat().filter(isOccupiedCell).length
    : 0;
  const resolvedGrid = superFeverStarted ? [] : resolution.grid;
  const scoreMultiplier = getScoreMultiplier(combo, isSuperFever);
  const movesSinceMatch =
    hasClear || comboExpired ? 0 : nextMoveCount;
  const rowResetAvailable = hasClear
    ? true
    : comboExpired
      ? true
      : resetsComboWindow
        ? false
        : state.rowResetAvailable;
  const scoreAwarded =
    getItemScore(itemRemovedCount, combo, isSuperFever) +
    getMatchScore(resolution.removedCount, combo, isSuperFever);
  const matchSequence = hasClear
    ? state.matchSequence + 1
    : state.matchSequence;
  const itemImpactCells =
    options.itemActivation?.removedCells.flatMap(({ key, row, column, cell }) =>
      cell.color === "none"
        ? []
        : [{ key, row, column, color: cell.color, wave: 0 }],
    ) ?? [];
  const impact: MatchImpact | null = hasClear
    ? {
        id: matchSequence,
        kind: options.itemActivation === undefined ? "match" : "item",
        item: options.itemActivation?.item,
        cells: [
          ...itemImpactCells,
          ...resolution.waves.flatMap((wave, waveIndex) =>
            wave.cells.map((cell) => ({ ...cell, wave: waveIndex + 1 })),
          ),
        ],
        removedCount: totalRemovedCount,
        cascades: resolution.cascades,
        scoreAwarded,
        combo,
      }
    : state.impact;

  return {
    ...state,
    grid: resolvedGrid,
    score: state.score + scoreAwarded,
    hasStarted: true,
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
    superFeverTimeLeft,
    superFeverComboProgress,
    movesSinceMatch,
    rowResetAvailable,
    blocksCleared:
      state.blocksCleared + totalRemovedCount + superFeverBoardClearCount,
    maxCombo: Math.max(state.maxCombo, combo),
    maxCascades: Math.max(state.maxCascades, resolution.cascades),
    rowsAdded: state.rowsAdded + (source === "add-row" ? 1 : 0),
    status:
      hasClear
        ? options.itemActivation?.item !== undefined
          ? `${ITEM_STATUS_LABELS[options.itemActivation.item]} 아이템 발동 · ${totalRemovedCount}개 정리 · ${combo}콤보 · 점수 ${scoreMultiplier}배${superFeverStarted ? ` · 슈퍼 피버 ${SUPER_FEVER_DURATION}초 시작 · 보드 전체 정리 ${superFeverBoardClearCount}개` : ""} · +${scoreAwarded}점`
          : resolution.cascades > 1
            ? `${resolution.removedCount}개 정리 · ${resolution.cascades}연쇄 · ${combo}콤보 · 점수 ${scoreMultiplier}배${superFeverStarted ? ` · 슈퍼 피버 ${SUPER_FEVER_DURATION}초 시작 · 보드 전체 정리 ${superFeverBoardClearCount}개` : ""} · +${scoreAwarded}점`
            : `${resolution.removedCount}개 정리 · ${combo}콤보 · 점수 ${scoreMultiplier}배${superFeverStarted ? ` · 슈퍼 피버 ${SUPER_FEVER_DURATION}초 시작 · 보드 전체 정리 ${superFeverBoardClearCount}개` : ""} · +${scoreAwarded}점`
        : comboExpired
          ? `이동 ${moveLimit}회 안에 정리하지 못해 콤보가 종료됐습니다.`
          : source === "move" && combo > 0
            ? `${combo}콤보 유지 · 블록 제거까지 ${moveLimit - movesSinceMatch}회 남았습니다.`
            : source === "add-row" && combo > 0
              ? resetsComboWindow
                ? `${combo}콤보 유지 · 이번 구간의 이동 횟수를 초기화했습니다.`
                : `${combo}콤보 유지 · 이번 구간의 초기화는 이미 사용했습니다.`
              : fallbackStatus,
  };
};

export const gameReducer = (
  state: GameState,
  action: GameAction,
): GameState => {
  switch (action.type) {
    case "tick": {
      if (state.gameOver || !state.hasStarted || state.isPaused) {
        return state;
      }

      const timeLeft = Math.max(0, state.timeLeft - 1);
      return {
        ...state,
        timeLeft,
        gameOver: timeLeft === 0,
        gameOverReason: timeLeft === 0 ? "time" : null,
        selectedColumn: timeLeft === 0 ? null : state.selectedColumn,
        status: timeLeft === 0 ? "시간이 끝났습니다." : state.status,
      };
    }

    case "super-fever-tick": {
      if (
        state.gameOver ||
        !state.hasStarted ||
        state.isPaused ||
        state.superFeverTimeLeft === 0
      ) {
        return state;
      }

      const superFeverTimeLeft = state.superFeverTimeLeft - 1;

      return {
        ...state,
        superFeverTimeLeft,
        superFeverComboProgress:
          superFeverTimeLeft === 0 ? 0 : state.superFeverComboProgress,
        status:
          superFeverTimeLeft === 0
            ? `슈퍼 피버 종료 · 다시 ${SUPER_FEVER_COMBO_REQUIREMENT}콤보를 쌓으면 재발동합니다.`
            : state.status,
      };
    }

    case "set-paused": {
      if (state.gameOver || state.isPaused === action.paused) {
        return state;
      }

      return {
        ...state,
        isPaused: action.paused,
      };
    }

    case "select-column": {
      if (state.gameOver || state.isPaused) {
        return state;
      }

      if (state.selectedColumn === null) {
        const sourceRow = findBottomBlockRow(state.grid, action.column);
        if (sourceRow < 0) {
          return { ...state, status: "이 레인에는 옮길 블록이 없습니다." };
        }

        const sourceCell = state.grid[sourceRow]?.[action.column];

        return {
          ...state,
          hasStarted: true,
          selectedColumn: action.column,
          status: isItemCell(sourceCell)
            ? `${ITEM_STATUS_LABELS[sourceCell.item]} 아이템 선택 · 효과를 적용할 다른 레인을 선택하세요.`
            : state.hasStarted
              ? "목적지 레인을 선택하세요. 같은 레인을 누르면 취소됩니다."
              : "게임 시작 · 10초. 목적지 레인을 선택하세요.",
        };
      }

      if (state.selectedColumn === action.column) {
        return {
          ...state,
          selectedColumn: null,
          status: "선택을 취소했습니다.",
        };
      }

      const sourceRow = findBottomBlockRow(
        state.grid,
        state.selectedColumn,
      );
      const sourceCell = state.grid[sourceRow]?.[state.selectedColumn];

      if (isItemCell(sourceCell)) {
        const activation = activateItemBlock(
          state.grid,
          state.selectedColumn,
          action.column,
        );

        if (!activation.activated) {
          const status =
            activation.reason === "empty-target"
              ? "대상 레인에 아이템 효과의 기준이 될 블록이 없습니다."
              : activation.reason === "missing-color-target"
                ? "대상 레인에 색상 기준이 될 일반 블록이 없습니다."
                : "이 레인에는 아이템을 발동할 수 없습니다.";

          return { ...state, status };
        }

        return applyGridChange(
          state,
          activation.grid,
          0,
          "아이템을 사용했습니다.",
          "move",
          { itemActivation: activation },
        );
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
      if (state.gameOver || state.isPaused) {
        return state;
      }

      if (!state.hasStarted) {
        return {
          ...state,
          status: "먼저 블록이 있는 레인을 선택해 타이머를 시작하세요.",
        };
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

      const nextState = applyGridChange(
        state,
        prependRow(state.grid, state.nextRow),
        ROW_TIME_BONUS,
        "새 블록 행을 추가했습니다.",
        "add-row",
      );
      const nextRow = createSpawnRowFromRandomValues(
        getSpawnPalette(
          getLevel(nextState.score),
          nextState.superFeverTimeLeft > 0,
        ),
        action.nextRowRandomValues,
        state.itemMissStreak >= ITEM_PITY_ROW_LIMIT,
      );

      return {
        ...nextState,
        selectedColumn:
          action.automatic &&
          state.selectedColumn !== null &&
          findBottomBlockRow(nextState.grid, state.selectedColumn) >= 0
            ? state.selectedColumn
            : null,
        nextRow,
        itemMissStreak: nextRow.some(isItemCell)
          ? 0
          : state.itemMissStreak + 1,
      };
    }

    case "dismiss-impact": {
      if (state.impact?.id !== action.id) {
        return state;
      }

      return { ...state, impact: null };
    }

    case "restart":
      return {
        ...createInitialGameState(),
        grid: action.grid,
        nextRow: action.nextRow,
        itemMissStreak: action.nextRow.some(isItemCell) ? 0 : 1,
        runId: state.runId + 1,
      };
  }
};

const useGame = () => {
  const [state, dispatch] = useReducer(
    gameReducer,
    undefined,
    createInitialGameState,
  );
  const randomRef = useRef<() => number>(Math.random);
  const didInitialize = useRef(false);
  const level = getLevel(state.score);
  const isSuperFever = state.superFeverTimeLeft > 0;
  const automaticRowInterval = getAutomaticRowInterval(level);

  useEffect(() => {
    if (didInitialize.current) {
      return;
    }

    didInitialize.current = true;
    const requestedSeed = new URLSearchParams(window.location.search).get(
      "seed",
    );
    const parsedSeed =
      requestedSeed === null ? Number.NaN : Number(requestedSeed);
    randomRef.current = Number.isSafeInteger(parsedSeed)
      ? createSeededRandom(parsedSeed)
      : Math.random;
    const session = createSession(randomRef.current);
    dispatch({ type: "restart", ...session });
  }, []);

  useEffect(() => {
    if (state.gameOver || !state.hasStarted || state.isPaused) {
      return;
    }

    const timer = window.setInterval(() => {
      dispatch({ type: "tick" });
    }, 1_000);

    return () => window.clearInterval(timer);
  }, [state.gameOver, state.hasStarted, state.isPaused]);

  useEffect(() => {
    if (
      state.gameOver ||
      !state.hasStarted ||
      state.isPaused ||
      !isSuperFever
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      dispatch({ type: "super-fever-tick" });
    }, 1_000);

    return () => window.clearInterval(timer);
  }, [isSuperFever, state.gameOver, state.hasStarted, state.isPaused]);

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

  const addRow = useCallback((automatic = false) => {
    dispatch({
      type: "add-row",
      automatic,
      nextRowRandomValues: Array.from(
        { length: SPAWN_RANDOM_VALUE_COUNT },
        () => randomRef.current(),
      ),
    });
  }, []);

  useEffect(() => {
    if (
      automaticRowInterval === null ||
      state.gameOver ||
      !state.hasStarted ||
      state.isPaused
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      addRow(true);
    }, automaticRowInterval);

    return () => window.clearInterval(timer);
  }, [
    addRow,
    automaticRowInterval,
    state.gameOver,
    state.hasStarted,
    state.isPaused,
  ]);

  const setPaused = useCallback((paused: boolean) => {
    dispatch({ type: "set-paused", paused });
  }, []);

  const restart = useCallback(() => {
    const session = createSession(randomRef.current);
    dispatch({ type: "restart", ...session });
  }, []);

  return {
    state,
    level,
    isSuperFever,
    scoreMultiplier: getScoreMultiplier(state.combo, isSuperFever),
    spawnPalette: getSpawnPalette(level, isSuperFever),
    selectColumn,
    addRow,
    setPaused,
    restart,
  } as const;
};

export default useGame;
