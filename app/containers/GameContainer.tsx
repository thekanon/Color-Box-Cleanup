"use client";

import Link from "next/link";
import { useEffect, useRef, type KeyboardEvent } from "react";
import useGame from "@/app/hooks/useGame";
import {
  TIME_LIMIT,
  getComboMoveLimit,
  type ColumnIndex,
} from "@/lib/game";
import { isNonPointerClick, isPrimaryPointerPress } from "@/lib/input";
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

const Game = () => {
  const gameRef = useRef<HTMLElement>(null);
  const impactSurfaceRef = useRef<HTMLDivElement>(null);
  const { state, level, selectColumn, addRow, restart } = useGame();
  const comboMoveLimit = getComboMoveLimit(level);
  const comboMovesRemaining = comboMoveLimit - state.movesSinceMatch;

  useEffect(() => {
    gameRef.current?.focus();
  }, []);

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

    navigator.vibrate?.(20);

    return () => impact?.cancel();
  }, [state.impact, state.matchSequence]);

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

  return (
    <div className="game-page">
      <a className="skip-link" href="#game-board">
        게임 보드로 바로가기
      </a>

      <header className="game-header">
        <Link className="brand-mark" href="/intro" aria-label="게임 소개로 이동">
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
        <Link className="text-link" href="/intro">
          게임 방법
        </Link>
      </header>

      <main
        id="game-board"
        ref={gameRef}
        className="game-main"
        tabIndex={-1}
        onKeyDown={handleKeyDown}
      >
        <section className="game-stage" aria-labelledby="game-title">
          <h1 id="game-title" className="sr-only">
            컬러 박스 정리 게임
          </h1>

          <dl className="game-stats">
            <div>
              <dt>Score</dt>
              <dd key={state.score} className="game-stats__score">
                {state.score.toString().padStart(3, "0")}
              </dd>
            </div>
            <div>
              <dt>Level</dt>
              <dd>{level.toString().padStart(2, "0")}</dd>
            </div>
            <div>
              <dt>Combo</dt>
              <dd className={state.combo > 1 ? "game-stats__combo" : undefined}>
                ×{state.combo.toString().padStart(2, "0")}
              </dd>
            </div>
            <div>
              <dt>Time</dt>
              <dd>{state.timeLeft.toString().padStart(2, "0")}</dd>
            </div>
          </dl>

          <div className="game-timer">
            <progress
              value={state.timeLeft}
              max={TIME_LIMIT}
              aria-label={`남은 시간 ${state.timeLeft}초`}
            />
            <span>{state.timeLeft}s</span>
          </div>

          <div
            className={`combo-hud${state.combo > 0 ? " combo-hud--active" : ""}`}
            role="status"
            aria-live="polite"
            aria-label={
              state.combo > 0
                ? `현재 ${state.combo}콤보, 블록 제거까지 ${comboMovesRemaining}회 남음`
                : "콤보 준비, 블록을 제거하면 시작"
            }
          >
            <div className="combo-hud__combo">
              <span>CURRENT COMBO</span>
              <strong>×{state.combo.toString().padStart(2, "0")}</strong>
            </div>
            <div className="combo-hud__window">
              <div>
                <span>{state.combo > 0 ? "콤보 유지까지" : "COMBO READY"}</span>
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
              <span>STACK / 03</span>
              <span>MATCH VERTICAL × 3</span>
            </div>
            <Grid
              grid={state.grid}
              selectedColumn={state.selectedColumn}
              impact={state.impact}
              onColumnSelect={selectColumn}
              disabled={state.gameOver}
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
                <p>COMBO</p>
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

          <div className="game-controls" role="group" aria-label="레인 조작">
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
                disabled={state.gameOver}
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
            disabled={state.gameOver}
          >
            <span>새 블록 행 추가</span>
            <span>+1 SEC&nbsp; ↑</span>
          </button>

          <p className="game-shortcut-hint">
            키보드에서는 ← ↓ → 로 이동하고 ↑ 로 새 행을 추가합니다.
          </p>
        </section>

        {state.gameOver && (
          <div className="game-over-backdrop">
            <section
              className="game-over-panel"
              role="dialog"
              aria-modal="true"
              aria-labelledby="game-over-title"
            >
              <p className="game-over-panel__eyebrow">RUN COMPLETE</p>
              <h2 id="game-over-title">{gameOverTitle}</h2>
              <p>이번 정리 점수</p>
              <strong>{state.score.toString().padStart(3, "0")}</strong>
              <div
                className="sponsor-slot sponsor-slot--game"
                data-cb-embedded="banner-group"
                data-campaign-id="tjosvljocilv"
              />
              <button type="button" onClick={restart} autoFocus>
                다시 시작
                <span aria-hidden="true">↗</span>
              </button>
              <Link href="/intro">게임 방법 다시 보기</Link>
            </section>
          </div>
        )}
      </main>
    </div>
  );
};

export default Game;
