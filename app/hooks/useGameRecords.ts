"use client";

import { useEffect, useRef, useState } from "react";
import {
  EMPTY_GAME_RECORDS,
  loadGameRecords,
  recordCompletedGame,
  type GameRecordPersistenceStatus,
  type GameRecords,
} from "@/lib/gameRecords";

interface GameRecordInput {
  readonly gameOver: boolean;
  readonly runId: number;
  readonly score: number;
  readonly maxCombo: number;
  readonly maxCascades: number;
  readonly level: number;
}

export interface CompletedRunRecord {
  readonly runId: number;
  readonly isNewHighScore: boolean;
  readonly saved: boolean;
  readonly persistenceStatus: GameRecordPersistenceStatus;
}

const useGameRecords = ({
  gameOver,
  runId,
  score,
  maxCombo,
  maxCascades,
  level,
}: GameRecordInput) => {
  const [records, setRecords] = useState<GameRecords>(() =>
    typeof window === "undefined" ? { ...EMPTY_GAME_RECORDS } : loadGameRecords(),
  );
  const [completedRun, setCompletedRun] =
    useState<CompletedRunRecord | null>(null);
  const recordedRun = useRef<number | null>(null);

  useEffect(() => {
    if (!gameOver || recordedRun.current === runId) {
      return;
    }

    recordedRun.current = runId;
    const result = recordCompletedGame({
      score,
      maxCombo,
      maxCascades,
      level,
    });

    setRecords(result.records);
    setCompletedRun({
      runId,
      isNewHighScore: result.isNewHighScore,
      saved: result.saved,
      persistenceStatus: result.persistenceStatus,
    });
  }, [gameOver, level, maxCascades, maxCombo, runId, score]);

  return { records, completedRun } as const;
};

export default useGameRecords;
