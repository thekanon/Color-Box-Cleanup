export const GAME_RECORDS_STORAGE_KEY =
  "color-box-cleanup:game-records";

const GAME_RECORDS_VERSION = 1;
const MAX_SAFE_COUNT = Number.MAX_SAFE_INTEGER;

export interface GameRecords {
  readonly highScore: number;
  readonly maxCombo: number;
  readonly maxCascades: number;
  readonly highestLevel: number;
  readonly totalPlays: number;
}

export interface CompletedGameStats {
  readonly score: number;
  readonly maxCombo: number;
  readonly maxCascades: number;
  readonly level: number;
}

export interface GameRecordsStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface RecordGameResult {
  readonly records: GameRecords;
  readonly saved: boolean;
  readonly isNewHighScore: boolean;
  readonly persistenceStatus: GameRecordPersistenceStatus;
}

export type GameRecordPersistenceStatus =
  | "saved"
  | "write-failed"
  | "unavailable"
  | "unsupported";

export type GameRecordsLoadStatus =
  | "loaded"
  | "missing"
  | "corrupt"
  | "unavailable"
  | "unsupported";

export interface GameRecordsLoadResult {
  readonly records: GameRecords;
  readonly status: GameRecordsLoadStatus;
}

export const EMPTY_GAME_RECORDS: Readonly<GameRecords> = Object.freeze({
  highScore: 0,
  maxCombo: 0,
  maxCascades: 0,
  highestLevel: 0,
  totalPlays: 0,
});

interface StoredGameRecords extends GameRecords {
  readonly version: typeof GAME_RECORDS_VERSION;
}

const emptyGameRecords = (): GameRecords => ({ ...EMPTY_GAME_RECORDS });

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const toSafeCount = (value: unknown): number =>
  typeof value === "number" &&
  Number.isSafeInteger(value) &&
  value >= 0
    ? value
    : 0;

const normalizeRecords = (value: unknown): GameRecords => {
  if (!isRecord(value)) {
    return emptyGameRecords();
  }

  return {
    highScore: toSafeCount(value.highScore),
    maxCombo: toSafeCount(value.maxCombo),
    maxCascades: toSafeCount(value.maxCascades),
    highestLevel: toSafeCount(value.highestLevel),
    totalPlays: toSafeCount(value.totalPlays),
  };
};

const getBrowserStorage = (): GameRecordsStorage | null => {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

const incrementSafeCount = (value: number): number =>
  Math.min(value + 1, MAX_SAFE_COUNT);

export const mergeGameResult = (
  current: GameRecords,
  result: CompletedGameStats,
): GameRecords => {
  const records = normalizeRecords(current);
  const stats = {
    score: toSafeCount(result.score),
    maxCombo: toSafeCount(result.maxCombo),
    maxCascades: toSafeCount(result.maxCascades),
    level: toSafeCount(result.level),
  };

  return {
    highScore: Math.max(records.highScore, stats.score),
    maxCombo: Math.max(records.maxCombo, stats.maxCombo),
    maxCascades: Math.max(records.maxCascades, stats.maxCascades),
    highestLevel: Math.max(records.highestLevel, stats.level),
    totalPlays: incrementSafeCount(records.totalPlays),
  };
};

export const readGameRecords = (
  storage: GameRecordsStorage | null = getBrowserStorage(),
): GameRecordsLoadResult => {
  if (storage === null) {
    return { records: emptyGameRecords(), status: "unavailable" };
  }

  let storedValue: string | null;

  try {
    storedValue = storage.getItem(GAME_RECORDS_STORAGE_KEY);
  } catch {
    return { records: emptyGameRecords(), status: "unavailable" };
  }

  if (storedValue === null) {
    return { records: emptyGameRecords(), status: "missing" };
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(storedValue);
  } catch {
    return { records: emptyGameRecords(), status: "corrupt" };
  }

  if (!isRecord(parsed)) {
    return { records: emptyGameRecords(), status: "corrupt" };
  }

  if (parsed.version !== GAME_RECORDS_VERSION) {
    return {
      records: emptyGameRecords(),
      status:
        typeof parsed.version === "number" ? "unsupported" : "corrupt",
    };
  }

  return { records: normalizeRecords(parsed), status: "loaded" };
};

export const loadGameRecords = (
  storage: GameRecordsStorage | null = getBrowserStorage(),
): GameRecords => readGameRecords(storage).records;

export const saveGameRecords = (
  records: GameRecords,
  storage: GameRecordsStorage | null = getBrowserStorage(),
): boolean => {
  if (storage === null) {
    return false;
  }

  const normalized = normalizeRecords(records);
  const storedRecords: StoredGameRecords = {
    version: GAME_RECORDS_VERSION,
    ...normalized,
  };

  try {
    storage.setItem(
      GAME_RECORDS_STORAGE_KEY,
      JSON.stringify(storedRecords),
    );
    return true;
  } catch {
    return false;
  }
};

export const recordCompletedGame = (
  result: CompletedGameStats,
  storage: GameRecordsStorage | null = getBrowserStorage(),
): RecordGameResult => {
  const loaded = readGameRecords(storage);
  const canSafelyWrite =
    loaded.status !== "unavailable" && loaded.status !== "unsupported";

  if (!canSafelyWrite) {
    return {
      records: loaded.records,
      saved: false,
      isNewHighScore: false,
      persistenceStatus: loaded.status,
    };
  }

  const records = mergeGameResult(loaded.records, result);
  const saved = saveGameRecords(records, storage);
  const canCompareHighScore =
    loaded.status === "loaded" || loaded.status === "missing";

  return {
    records,
    saved,
    isNewHighScore:
      canCompareHighScore && records.highScore > loaded.records.highScore,
    persistenceStatus: saved ? "saved" : "write-failed",
  };
};
