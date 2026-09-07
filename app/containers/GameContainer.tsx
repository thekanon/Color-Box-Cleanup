"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import useGame from "@/app/hooks/useGame";
import useGameFeedback from "@/app/hooks/useGameFeedback";
import useGameRecords from "@/app/hooks/useGameRecords";
import {
  BLOCK_COLORS,
  ITEM_TYPES,
  MAX_LEVEL,
  MAX_LEVEL_ROW_INTERVAL_MS,
  SUPER_FEVER_COMBO_REQUIREMENT,
  TIME_LIMIT,
  getComboMoveLimit,
  type ColumnIndex,
} from "@/lib/game";
import {
  BLOCK_PRESENTATIONS,
  ITEM_PRESENTATIONS,
  getCellAccessibleName,
} from "@/lib/blockPresentation";
import { isNonPointerClick, isPrimaryPointerPress } from "@/lib/input";
import Block from "@/ui/atoms/Block";
import Grid from "@/ui/molecules/Grid";

const columnKeys: Partial<Record<string, ColumnIndex>> = {
  ArrowLeft: 0,
  ArrowDown: 1,
  ArrowRight: 2,
};

const controls = [
  { column: 0, icon: "←", label: "왼쪽" },
  { column: 1, icon: "↓", label: "가운데" },
  { column: 2, icon: "→", label: "오른쪽" },
] as const;

const keepFocusWithin = (
  event: globalThis.KeyboardEvent,
  container: HTMLElement | null,
) => {
  if (event.key !== "Tab" || container === null) {
    return;
  }

  const focusable = Array.from(
    container.querySelectorAll<HTMLElement>(
      'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
    ),
  );
  const first = focusable[0];
  const last = focusable.at(-1);

  if (!container.contains(document.activeElement)) {
    event.preventDefault();
    (event.shiftKey ? last : first)?.focus();
  } else if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last?.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first?.focus();
  }
};

interface GameProps {
  readonly introHref?: string;
}

const Game = ({ introHref = "/intro" }: GameProps) => {
  const gameRef = useRef<HTMLElement>(null);
  const impactSurfaceRef = useRef<HTMLDivElement>(null);
  const legendTriggerRef = useRef<HTMLButtonElement>(null);
  const legendCloseRef = useRef<HTMLButtonElement>(null);
  const legendPanelRef = useRef<HTMLElement>(null);
  const gameOverPanelRef = useRef<HTMLElement>(null);
  const [legendOpen, setLegendOpen] = useState(false);
  const {
    state,
    level,
    isSuperFever,
    scoreMultiplier,
    spawnPalette,
    selectColumn,
    addRow,
    setPaused,
    restart,
  } = useGame();
  const {
    playFeedback,
    setSoundEnabled,
    setVibrationEnabled,
    settings,
    vibrationSupported,
  } = useGameFeedback();
  const { records, completedRun } = useGameRecords({
    gameOver: state.gameOver,
    runId: state.runId,
    score: state.score,
    maxCombo: state.maxCombo,
    maxCascades: state.maxCascades,
    level,
  });
  const comboMoveLimit = getComboMoveLimit(level);
  const comboMovesRemaining = comboMoveLimit - state.movesSinceMatch;
  const unlockedColors = new Set(spawnPalette);
  const nextRowLabel = state.nextRow
    .map(getCellAccessibleName)
    .join(", ");
  const isLatestResult = completedRun?.runId === state.runId;
  const recordPersistenceStatus = isLatestResult
    ? completedRun.persistenceStatus
    : null;
  const resultRecordsUnavailable =
    recordPersistenceStatus === "unavailable" ||
    recordPersistenceStatus === "unsupported";
  const showSuperFever = isSuperFever && !state.gameOver;
  const previousInteractionRef = useRef({
    combo: state.combo,
    grid: state.grid,
    matchSequence: state.matchSequence,
    rowsAdded: state.rowsAdded,
    runId: state.runId,
    selectedColumn: state.selectedColumn,
  });

  useEffect(() => {
    gameRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!legendOpen) {
      return;
    }

    legendCloseRef.current?.focus();
    const handleLegendKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Tab") {
        keepFocusWithin(event, legendPanelRef.current);
        return;
      }

      if (event.key !== "Escape") {
        return;
      }

      event.preventDefault();
      setLegendOpen(false);
      setPaused(false);
      window.requestAnimationFrame(() => legendTriggerRef.current?.focus());
    };

    document.addEventListener("keydown", handleLegendKeyDown);
    return () => document.removeEventListener("keydown", handleLegendKeyDown);
  }, [legendOpen, setPaused]);

  useEffect(() => {
    if (!state.gameOver) {
      return;
    }

    const handleGameOverKeyDown = (event: globalThis.KeyboardEvent) => {
      keepFocusWithin(event, gameOverPanelRef.current);
    };

    document.addEventListener("keydown", handleGameOverKeyDown);
    return () => document.removeEventListener("keydown", handleGameOverKeyDown);
  }, [state.gameOver]);

  useEffect(() => {
    if (state.matchSequence === 0 || state.impact === null) {
      return;
    }

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (prefersReducedMotion) {
      return;
    }

    const impact = impactSurfaceRef.current?.animate(
      [
        {
          opacity: 0,
          transform: "scale(0.995)",
          offset: 0,
        },
        {
          opacity: 0.92,
          transform: "scale(1)",
          offset: 0.18,
        },
        {
          opacity: 0.38,
          transform: "scale(1.012)",
          offset: 0.52,
        },
        { opacity: 0, transform: "scale(1.025)", offset: 1 },
      ],
      {
        duration: 250,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
    );

    return () => impact?.cancel();
  }, [state.impact, state.matchSequence]);

  useEffect(() => {
    const previous = previousInteractionRef.current;

    if (state.runId !== previous.runId) {
      previousInteractionRef.current = {
        combo: state.combo,
        grid: state.grid,
        matchSequence: state.matchSequence,
        rowsAdded: state.rowsAdded,
        runId: state.runId,
        selectedColumn: state.selectedColumn,
      };
      return;
    }

    if (state.selectedColumn !== previous.selectedColumn) {
      if (state.selectedColumn !== null) {
        playFeedback("select");
      }
    }

    if (state.matchSequence > previous.matchSequence) {
      playFeedback(state.impact?.cascades && state.impact.cascades > 1 ? "chain" : "match");
    } else if (
      state.grid !== previous.grid &&
      state.rowsAdded === previous.rowsAdded
    ) {
      playFeedback("move");
    }

    if (
      previous.combo > 0 &&
      state.combo === 0 &&
      state.matchSequence === previous.matchSequence
    ) {
      playFeedback("combo-end");
    }

    previousInteractionRef.current = {
      combo: state.combo,
      grid: state.grid,
      matchSequence: state.matchSequence,
      rowsAdded: state.rowsAdded,
      runId: state.runId,
      selectedColumn: state.selectedColumn,
    };
  }, [
    playFeedback,
    state.combo,
    state.grid,
    state.impact,
    state.matchSequence,
    state.rowsAdded,
    state.runId,
    state.selectedColumn,
  ]);

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.repeat) {
      return;
    }

    const column = columnKeys[event.key];

    if (column !== undefined) {
      event.preventDefault();
      selectColumn(column);
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      addRow();
    }
  };

  const gameOverTitle =
    state.gameOverReason === "stack" ? "보드가 가득 찼어요" : "시간이 끝났어요";

  const closeLegend = () => {
    setLegendOpen(false);
    setPaused(false);
    window.requestAnimationFrame(() => legendTriggerRef.current?.focus());
  };

  const restartGame = () => {
    setLegendOpen(false);
    restart();
    window.requestAnimationFrame(() => gameRef.current?.focus());
  };

  return (
    <div
      className={`game-page${showSuperFever ? " game-page--super-fever" : ""}${
        state.isPaused ? " game-page--paused" : ""
      }`}
      data-super-fever={showSuperFever ? "active" : "inactive"}
    >
      <div className="super-fever-field" aria-hidden="true">
        <span className="super-fever-field__sparks">
          {Array.from({ length: 8 }, (_, index) => (
            <i key={index} />
          ))}
        </span>
      </div>
      {showSuperFever && (
          <div
            className="super-fever-announcement"
            role="status"
            aria-live="assertive"
          >
            <span>LIMIT BREAK</span>
            <strong>슈퍼피버 발동!</strong>
            <small>모든 행 삭제 · 5초간 점수 ×4</small>
          </div>
      )}
      <a className="skip-link" href="#game-board">
        게임 보드로 바로가기
      </a>

      <header
        className="game-header"
        inert={legendOpen || state.gameOver ? true : undefined}
      >
        <Link
          className="brand-mark"
          href={introHref}
          aria-label="게임 소개로 이동"
        >
          <span className="brand-mark__blocks" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span>
            COLOR BOX
            <small>CLEANUP</small>
          </span>
        </Link>
        <div className="game-header__actions">
          <button
            ref={legendTriggerRef}
            type="button"
            className="text-link"
            aria-haspopup="dialog"
            aria-expanded={legendOpen}
            onClick={() => {
              setPaused(true);
              setLegendOpen(true);
            }}
          >
            블록 범례
          </button>
          <Link className="text-link" href={introHref}>
            게임 방법
          </Link>
        </div>
      </header>

      <main
        id="game-board"
        ref={gameRef}
        className="game-main"
        tabIndex={-1}
        onKeyDown={handleKeyDown}
      >
        <section
          className="game-stage"
          aria-labelledby="game-title"
          inert={legendOpen || state.gameOver ? true : undefined}
        >
          <h1 id="game-title" className="sr-only">
            컬러 박스 정리 게임
          </h1>

          <div className="game-timer">
            <progress
              value={state.timeLeft}
              max={TIME_LIMIT}
              aria-label={
                !state.hasStarted
                  ? "준비 상태, 레인을 선택하면 10초 타이머 시작"
                  : state.isPaused
                    ? `일시정지, 남은 시간 ${state.timeLeft}초`
                    : `남은 시간 ${state.timeLeft}초`
              }
            />
            <span className={!state.hasStarted ? "is-ready" : undefined}>
              {!state.hasStarted
                ? "READY"
                : state.isPaused
                  ? "PAUSE"
                  : `${state.timeLeft}s`}
            </span>
          </div>

          <div
            className={`combo-hud${state.combo > 0 || isSuperFever ? " combo-hud--active" : ""}${
              scoreMultiplier === 4
                ? " combo-hud--fever-4"
                : scoreMultiplier === 2
                  ? " combo-hud--fever-2"
                  : ""
            }`}
            data-score-multiplier={scoreMultiplier}
            aria-label={
              isSuperFever
                ? `슈퍼 피버, ${state.superFeverTimeLeft}초 남음, 현재 ${state.combo}콤보, 점수 4배, 블록 제거까지 ${comboMovesRemaining}회 남음`
                : state.combo > 0
                  ? `현재 ${state.combo}콤보, 점수 ${scoreMultiplier}배, 슈퍼 피버 충전 ${state.superFeverComboProgress}/${SUPER_FEVER_COMBO_REQUIREMENT}, 블록 제거까지 ${comboMovesRemaining}회 남음, 새 행 이동 횟수 초기화 ${state.rowResetAvailable ? "사용 가능" : "사용 완료"}`
                  : "노멀 모드, 점수 1배, 블록을 제거하면 콤보 시작"
            }
          >
            <div className="combo-hud__combo">
              <span>
                {isSuperFever
                  ? `SUPER FEVER · ${state.superFeverTimeLeft}s · SCORE ×4`
                  : scoreMultiplier === 2
                    ? "FEVER · SCORE ×2"
                    : "NORMAL · SCORE ×1"}
              </span>
              <strong>×{state.combo.toString().padStart(2, "0")}</strong>
            </div>
            <div className="combo-hud__window">
              <div>
                <span>
                  {isSuperFever
                    ? `슈퍼 피버 ${state.superFeverTimeLeft}초 · 행 리셋 ${
                        state.rowResetAvailable ? "READY" : "USED"
                      }`
                    : state.combo > 0
                      ? `슈퍼 충전 ${state.superFeverComboProgress}/${SUPER_FEVER_COMBO_REQUIREMENT} · 행 리셋 ${
                        state.rowResetAvailable ? "READY" : "USED"
                      }`
                      : "COMBO READY"}
                </span>
                <strong
                  key={`${state.combo}:${state.movesSinceMatch}`}
                  className="combo-hud__remaining"
                >
                  {state.combo > 0 ? (
                    <>
                      <b>{comboMovesRemaining}</b>회 남음
                    </>
                  ) : (
                    "블록 제거 시 시작"
                  )}
                </strong>
              </div>
              <div className="combo-hud__meter" aria-hidden="true">
                {Array.from({ length: comboMoveLimit }, (_, index) => (
                  <i
                    key={index}
                    className={
                      state.combo > 0 && index < comboMovesRemaining
                        ? "is-remaining"
                        : undefined
                    }
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="game-board-frame">
            <div
              ref={impactSurfaceRef}
              className="game-board-impact-surface"
              aria-hidden="true"
            />
            <div className="game-board-frame__top" aria-hidden="true">
              <span>{showSuperFever ? "SUPER FEVER / OVERDRIVE" : "STACK / 03"}</span>
              <span>
                {showSuperFever
                  ? `${state.superFeverTimeLeft}s / SCORE ×4`
                  : "MATCH VERTICAL × 3"}
              </span>
            </div>
            <Grid
              grid={state.grid}
              selectedColumn={state.selectedColumn}
              impact={state.impact}
              onColumnSelect={selectColumn}
              disabled={state.gameOver || state.isPaused}
            />
            {state.impact && (
              <div
                key={state.matchSequence}
                className="match-impact"
                aria-hidden="true"
              >
                <span className="match-impact__burst">
                  {Array.from({ length: 8 }, (_, index) => (
                    <i key={index} />
                  ))}
                </span>
                <p>
                  {state.impact.kind === "item" && state.impact.item !== undefined
                    ? `ITEM · ${ITEM_PRESENTATIONS[state.impact.item].shortLabel}`
                    : "COMBO"}
                </p>
                <strong>×{state.impact.combo.toString().padStart(2, "0")}</strong>
                <span>
                  +{state.impact.scoreAwarded.toString().padStart(3, "0")} PTS
                  {state.impact.cascades > 1
                    ? ` · ${state.impact.cascades} CHAIN`
                    : ""}
                </span>
              </div>
            )}
          </div>

          <p className="game-status" aria-live="polite">
            <span aria-hidden="true">●</span>
            {state.status}
          </p>

          <div className="game-controls" role="group" aria-label="레인 조작" aria-describedby="lane-selection-hint">
            {controls.map(({ column, icon, label }) => (
              <button
                key={column}
                type="button"
                className={
                  state.selectedColumn === column ? "is-selected" : undefined
                }
                onPointerDown={(event) => {
                  if (isPrimaryPointerPress(event)) {
                    selectColumn(column);
                  }
                }}
                onClick={(event) => {
                  if (isNonPointerClick(event)) {
                    selectColumn(column);
                  }
                }}
                disabled={state.gameOver || state.isPaused}
                aria-pressed={state.selectedColumn === column}
              >
                <span aria-hidden="true">{icon}</span>
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="add-row-button"
            onPointerDown={(event) => {
              if (isPrimaryPointerPress(event)) {
                addRow();
              }
            }}
            onClick={(event) => {
              if (isNonPointerClick(event)) {
                addRow();
              }
            }}
            disabled={state.gameOver || state.isPaused || !state.hasStarted}
            aria-label={`새 블록 행 추가. 다음 행: ${nextRowLabel}. 1초 보너스. ${
              level === MAX_LEVEL
                ? `${MAX_LEVEL_ROW_INTERVAL_MS / 1_000}초마다 자동으로 새 행 추가. `
                : ""
            }${
              state.combo > 0
                ? state.rowResetAvailable
                  ? "이번 콤보 구간의 이동 횟수 초기화 가능"
                  : "이번 콤보 구간의 이동 횟수 초기화 사용 완료"
                : "콤보가 시작되면 이동 횟수 초기화 가능"
            }`}
          >
            <span className="add-row-button__copy">
              <small>
                {level === MAX_LEVEL
                  ? `AUTO PUSH / ${MAX_LEVEL_ROW_INTERVAL_MS / 1_000} SEC`
                  : "NEXT ROW"}
              </small>
              <b>새 블록 행 추가</b>
            </span>
            <span className="next-row-preview" aria-hidden="true">
              {state.nextRow.map((cell, index) => (
                <Block
                  key={`${cell.item ?? cell.color}-${index}`}
                  color={cell.color}
                  item={cell.item}
                />
              ))}
            </span>
            <span className="add-row-button__bonus">+1 SEC&nbsp; ↑</span>
          </button>

          <p id="lane-selection-hint" className="game-shortcut-hint">
            {state.selectedColumn === null
              ? "출발 레인을 선택한 뒤 다른 레인을 선택해 옮깁니다. 키보드에서는 ← ↓ → 로 레인을 고르고 ↑ 로 새 행을 추가합니다."
              : "출발 레인을 골랐습니다. 다른 레인을 선택하면 맨 아래 블록을 옮기고, 같은 레인을 다시 선택하면 취소합니다."}
          </p>
          <div className="feedback-controls" role="group" aria-label="피드백 설정">
            <button
              type="button"
              aria-pressed={settings.soundEnabled}
              aria-label={`효과음 ${settings.soundEnabled ? "켜짐" : "꺼짐"}. 누르면 ${settings.soundEnabled ? "끕니다" : "켭니다"}.`}
              onClick={() => setSoundEnabled(!settings.soundEnabled)}
            >
              <span aria-hidden="true">♫</span>
              효과음 {settings.soundEnabled ? "ON" : "OFF"}
            </button>
            <button
              type="button"
              aria-pressed={settings.vibrationEnabled}
              aria-label={
                vibrationSupported
                  ? `진동 ${settings.vibrationEnabled ? "켜짐" : "꺼짐"}. 누르면 ${settings.vibrationEnabled ? "끕니다" : "켭니다"}.`
                  : "진동을 지원하지 않는 브라우저입니다."
              }
              disabled={!vibrationSupported}
              onClick={() => setVibrationEnabled(!settings.vibrationEnabled)}
            >
              <span aria-hidden="true">⌁</span>
              {vibrationSupported
                ? `진동 ${settings.vibrationEnabled ? "ON" : "OFF"}`
                : "진동 미지원"}
            </button>
          </div>
        </section>

        {state.gameOver && (
          <div className="game-over-backdrop">
            <section
              ref={gameOverPanelRef}
              className="game-over-panel"
              role="dialog"
              aria-modal="true"
              aria-labelledby="game-over-title"
            >
              <p className="game-over-panel__eyebrow">RUN COMPLETE</p>
              <h2 id="game-over-title">{gameOverTitle}</h2>
              {isLatestResult && completedRun.isNewHighScore && (
                <p className="game-over-panel__record">NEW HIGH SCORE</p>
              )}
              <p>이번 정리 점수</p>
              <strong>{state.score.toString().padStart(3, "0")}</strong>
              <dl className="game-result-stats">
                <div>
                  <dt>Best</dt>
                  <dd>
                    {resultRecordsUnavailable
                      ? "—"
                      : records.highScore.toString().padStart(3, "0")}
                  </dd>
                </div>
                <div>
                  <dt>Cleared</dt>
                  <dd>{state.blocksCleared}</dd>
                </div>
                <div>
                  <dt>Max combo</dt>
                  <dd>×{state.maxCombo.toString().padStart(2, "0")}</dd>
                </div>
                <div>
                  <dt>Max chain</dt>
                  <dd>×{state.maxCascades.toString().padStart(2, "0")}</dd>
                </div>
                <div>
                  <dt>Level</dt>
                  <dd>{level.toString().padStart(2, "0")}</dd>
                </div>
                <div>
                  <dt>Total plays</dt>
                  <dd>{resultRecordsUnavailable ? "N/A" : records.totalPlays}</dd>
                </div>
              </dl>
              {recordPersistenceStatus === "write-failed" && (
                <p className="game-over-panel__storage-note">
                  브라우저 저장소를 사용할 수 없어 이번 기록은 저장하지 못했습니다.
                </p>
              )}
              {recordPersistenceStatus === "unavailable" && (
                <p className="game-over-panel__storage-note">
                  브라우저 저장소를 읽을 수 없어 기록을 비교하거나 저장하지
                  못했습니다.
                </p>
              )}
              {recordPersistenceStatus === "unsupported" && (
                <p className="game-over-panel__storage-note">
                  더 최신 버전에서 만든 기록이 있어 기존 데이터를 덮어쓰지
                  않았습니다.
                </p>
              )}
              <div
                className="sponsor-slot sponsor-slot--game"
                data-cb-embedded="banner-group"
                data-campaign-id="tjosvljocilv"
              />
              <button type="button" onClick={restartGame} autoFocus>
                다시 시작
                <span aria-hidden="true">↗</span>
              </button>
              <Link href={introHref}>게임 방법 다시 보기</Link>
            </section>
          </div>
        )}
      </main>

      {legendOpen && (
        <div className="block-legend-layer">
          <section
            ref={legendPanelRef}
            className="block-legend-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="block-legend-title"
          >
            <header>
              <div>
                <p>COLOR + SYMBOL</p>
                <h2 id="block-legend-title">블록 범례</h2>
              </div>
              <button
                ref={legendCloseRef}
                type="button"
                onClick={closeLegend}
                aria-label="블록 범례 닫기"
              >
                닫기 <span aria-hidden="true">×</span>
              </button>
            </header>
            <p className="block-legend-panel__description">
              색이 비슷해도 기호와 표면 무늬로 구분할 수 있습니다. 현재 레벨에서
              등장하는 블록은 밝게 표시됩니다. 아이템은 맨 아래에 도달하면 다른
              레인을 선택해 사용합니다.
            </p>
            <ul>
              {BLOCK_COLORS.map((color) => {
                const presentation = BLOCK_PRESENTATIONS[color];
                const unlocked = unlockedColors.has(color);

                return (
                  <li key={color} className={unlocked ? undefined : "is-locked"}>
                    <Block color={color} />
                    <span>
                      <strong>{presentation.colorName}</strong>
                      <small>{presentation.markName}</small>
                    </span>
                    <em>{unlocked ? "등장 중" : "잠김"}</em>
                  </li>
                );
              })}
              {ITEM_TYPES.map((item) => {
                const presentation = ITEM_PRESENTATIONS[item];

                return (
                  <li key={item} className="is-item">
                    <Block color="none" item={item} />
                    <span>
                      <strong>{presentation.name}</strong>
                      <small>{presentation.description}</small>
                    </span>
                    <em>ITEM</em>
                  </li>
                );
              })}
            </ul>
            <footer>
              <span>
                {isSuperFever
                  ? `SUPER FEVER · ${state.superFeverTimeLeft}s · 2 COLORS`
                  : `LEVEL ${level.toString().padStart(2, "0")}`}
              </span>
              <button type="button" onClick={closeLegend}>
                게임으로 돌아가기
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
};

export default Game;
