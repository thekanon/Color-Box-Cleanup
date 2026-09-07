import { describe, expect, it } from "vitest";
import {
  EMPTY_GAME_RECORDS,
  GAME_RECORDS_STORAGE_KEY,
  loadGameRecords,
  mergeGameResult,
  readGameRecords,
  recordCompletedGame,
  saveGameRecords,
  type GameRecordsStorage,
} from "./gameRecords";

class MemoryStorage implements GameRecordsStorage {
  readonly values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}

describe("game records", () => {
  it("returns empty records when storage has no saved data", () => {
    expect(loadGameRecords(new MemoryStorage())).toEqual(
      EMPTY_GAME_RECORDS,
    );
  });

  it("round-trips records through storage", () => {
    const storage = new MemoryStorage();
    const records = {
      highScore: 128,
      maxCombo: 7,
      maxCascades: 3,
      highestLevel: 6,
      totalPlays: 11,
    };

    expect(saveGameRecords(records, storage)).toBe(true);
    expect(loadGameRecords(storage)).toEqual(records);
    expect(
      JSON.parse(storage.values.get(GAME_RECORDS_STORAGE_KEY) ?? ""),
    ).toMatchObject({ version: 1 });
  });

  it("keeps existing bests and increments the play count", () => {
    const current = {
      highScore: 120,
      maxCombo: 6,
      maxCascades: 4,
      highestLevel: 7,
      totalPlays: 9,
    };

    expect(
      mergeGameResult(current, {
        score: 150,
        maxCombo: 5,
        maxCascades: 6,
        level: 4,
      }),
    ).toEqual({
      highScore: 150,
      maxCombo: 6,
      maxCascades: 6,
      highestLevel: 7,
      totalPlays: 10,
    });
  });

  it("records a completed game in one operation", () => {
    const storage = new MemoryStorage();
    const result = recordCompletedGame(
      {
        score: 42,
        maxCombo: 4,
        maxCascades: 2,
        level: 3,
      },
      storage,
    );

    expect(result).toEqual({
      records: {
        highScore: 42,
        maxCombo: 4,
        maxCascades: 2,
        highestLevel: 3,
        totalPlays: 1,
      },
      saved: true,
      isNewHighScore: true,
      persistenceStatus: "saved",
    });
    expect(loadGameRecords(storage)).toEqual(result.records);
  });

  it("recovers from malformed JSON and unsupported versions", () => {
    const storage = new MemoryStorage();
    storage.values.set(GAME_RECORDS_STORAGE_KEY, "{not-json");

    expect(loadGameRecords(storage)).toEqual(EMPTY_GAME_RECORDS);

    storage.values.set(
      GAME_RECORDS_STORAGE_KEY,
      JSON.stringify({ version: 99, highScore: 500 }),
    );

    expect(loadGameRecords(storage)).toEqual(EMPTY_GAME_RECORDS);
  });

  it("repairs invalid fields without discarding valid records", () => {
    const storage = new MemoryStorage();
    storage.values.set(
      GAME_RECORDS_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        highScore: 80,
        maxCombo: -2,
        maxCascades: "4",
        highestLevel: Number.MAX_SAFE_INTEGER + 1,
        totalPlays: 3,
      }),
    );

    expect(loadGameRecords(storage)).toEqual({
      highScore: 80,
      maxCombo: 0,
      maxCascades: 0,
      highestLevel: 0,
      totalPlays: 3,
    });
  });

  it("survives blocked storage reads and writes", () => {
    let writesAfterReadFailure = 0;
    const readFailure: GameRecordsStorage = {
      getItem: () => {
        throw new Error("storage access denied");
      },
      setItem: () => {
        writesAfterReadFailure += 1;
      },
    };
    const writeFailure: GameRecordsStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota exceeded");
      },
    };

    expect(loadGameRecords(readFailure)).toEqual(EMPTY_GAME_RECORDS);
    expect(saveGameRecords(EMPTY_GAME_RECORDS, writeFailure)).toBe(false);

    const readFailureResult = recordCompletedGame(
      { score: 99, maxCombo: 4, maxCascades: 2, level: 3 },
      readFailure,
    );
    expect(readFailureResult.saved).toBe(false);
    expect(readFailureResult.isNewHighScore).toBe(false);
    expect(readFailureResult.persistenceStatus).toBe("unavailable");
    expect(readFailureResult.records).toEqual(EMPTY_GAME_RECORDS);
    expect(writesAfterReadFailure).toBe(0);

    const result = recordCompletedGame(
      { score: 12, maxCombo: 2, maxCascades: 1, level: 1 },
      writeFailure,
    );
    expect(result.saved).toBe(false);
    expect(result.persistenceStatus).toBe("write-failed");
    expect(result.records.highScore).toBe(12);
    expect(result.records.totalPlays).toBe(1);
  });

  it("preserves records written by a newer unsupported version", () => {
    const storage = new MemoryStorage();
    const futureRecords = JSON.stringify({
      version: 2,
      highScore: 900,
      futureField: true,
    });
    storage.values.set(GAME_RECORDS_STORAGE_KEY, futureRecords);

    expect(readGameRecords(storage).status).toBe("unsupported");
    const result = recordCompletedGame(
      { score: 12, maxCombo: 2, maxCascades: 1, level: 1 },
      storage,
    );

    expect(result.saved).toBe(false);
    expect(result.isNewHighScore).toBe(false);
    expect(result.persistenceStatus).toBe("unsupported");
    expect(result.records).toEqual(EMPTY_GAME_RECORDS);
    expect(storage.values.get(GAME_RECORDS_STORAGE_KEY)).toBe(futureRecords);
  });

  it("works safely when browser storage is unavailable", () => {
    expect(loadGameRecords()).toEqual(EMPTY_GAME_RECORDS);
    expect(saveGameRecords(EMPTY_GAME_RECORDS)).toBe(false);
  });

  it("does not overflow the accumulated play count", () => {
    const records = mergeGameResult(
      {
        ...EMPTY_GAME_RECORDS,
        totalPlays: Number.MAX_SAFE_INTEGER,
      },
      { score: 0, maxCombo: 0, maxCascades: 0, level: 0 },
    );

    expect(records.totalPlays).toBe(Number.MAX_SAFE_INTEGER);
  });
});
