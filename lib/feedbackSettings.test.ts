import { describe, expect, it } from "vitest";
import {
  DEFAULT_FEEDBACK_SETTINGS,
  FEEDBACK_SETTINGS_STORAGE_KEY,
  getDefaultFeedbackSettings,
  loadFeedbackSettings,
  saveFeedbackSettings,
  type FeedbackSettingsStorage,
} from "./feedbackSettings";

class MemoryStorage implements FeedbackSettingsStorage {
  readonly values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}

describe("feedback settings", () => {
  it("defaults vibration to the supported, non-reduced-motion environment", () => {
    expect(getDefaultFeedbackSettings(false, true)).toEqual({
      soundEnabled: true,
      vibrationEnabled: true,
    });
    expect(getDefaultFeedbackSettings(true, true).vibrationEnabled).toBe(false);
    expect(getDefaultFeedbackSettings(false, false).vibrationEnabled).toBe(
      false,
    );
  });

  it("round-trips independent sound and vibration choices", () => {
    const storage = new MemoryStorage();
    const settings = { soundEnabled: false, vibrationEnabled: true };

    expect(saveFeedbackSettings(settings, storage)).toBe(true);
    expect(loadFeedbackSettings(storage)).toEqual(settings);
    expect(
      JSON.parse(storage.values.get(FEEDBACK_SETTINGS_STORAGE_KEY) ?? ""),
    ).toMatchObject({ version: 1 });
  });

  it("recovers safely from malformed and future settings", () => {
    const storage = new MemoryStorage();
    storage.values.set(FEEDBACK_SETTINGS_STORAGE_KEY, "{not-json");

    expect(loadFeedbackSettings(storage)).toEqual(DEFAULT_FEEDBACK_SETTINGS);

    storage.values.set(
      FEEDBACK_SETTINGS_STORAGE_KEY,
      JSON.stringify({ version: 2, soundEnabled: false }),
    );

    expect(loadFeedbackSettings(storage)).toEqual(DEFAULT_FEEDBACK_SETTINGS);
  });

  it("does not block play when storage is unavailable or write-protected", () => {
    const blockedStorage: FeedbackSettingsStorage = {
      getItem: () => {
        throw new Error("storage access denied");
      },
      setItem: () => {
        throw new Error("quota exceeded");
      },
    };

    expect(loadFeedbackSettings(blockedStorage)).toEqual(
      DEFAULT_FEEDBACK_SETTINGS,
    );
    expect(
      saveFeedbackSettings(DEFAULT_FEEDBACK_SETTINGS, blockedStorage),
    ).toBe(false);
  });
});
