export const FEEDBACK_SETTINGS_STORAGE_KEY =
  "color-box-cleanup:feedback-settings";

const FEEDBACK_SETTINGS_VERSION = 1;

export interface FeedbackSettings {
  readonly soundEnabled: boolean;
  readonly vibrationEnabled: boolean;
}

export interface FeedbackSettingsStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const DEFAULT_FEEDBACK_SETTINGS: Readonly<FeedbackSettings> =
  Object.freeze({
    soundEnabled: true,
    vibrationEnabled: false,
  });

interface StoredFeedbackSettings extends FeedbackSettings {
  readonly version: typeof FEEDBACK_SETTINGS_VERSION;
}

const getBrowserStorage = (): FeedbackSettingsStorage | null => {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const normalizeFeedbackSettings = (
  value: unknown,
  fallback: FeedbackSettings,
): FeedbackSettings => {
  if (!isRecord(value)) {
    return { ...fallback };
  }

  return {
    soundEnabled:
      typeof value.soundEnabled === "boolean"
        ? value.soundEnabled
        : fallback.soundEnabled,
    vibrationEnabled:
      typeof value.vibrationEnabled === "boolean"
        ? value.vibrationEnabled
        : fallback.vibrationEnabled,
  };
};

export const getDefaultFeedbackSettings = (
  prefersReducedMotion: boolean,
  vibrationSupported: boolean,
): FeedbackSettings => ({
  soundEnabled: true,
  vibrationEnabled: vibrationSupported && !prefersReducedMotion,
});

export const loadFeedbackSettings = (
  storage: FeedbackSettingsStorage | null = getBrowserStorage(),
  fallback: FeedbackSettings = DEFAULT_FEEDBACK_SETTINGS,
): FeedbackSettings => {
  if (storage === null) {
    return { ...fallback };
  }

  let storedValue: string | null;

  try {
    storedValue = storage.getItem(FEEDBACK_SETTINGS_STORAGE_KEY);
  } catch {
    return { ...fallback };
  }

  if (storedValue === null) {
    return { ...fallback };
  }

  try {
    const parsed: unknown = JSON.parse(storedValue);

    if (!isRecord(parsed) || parsed.version !== FEEDBACK_SETTINGS_VERSION) {
      return { ...fallback };
    }

    return normalizeFeedbackSettings(parsed, fallback);
  } catch {
    return { ...fallback };
  }
};

export const saveFeedbackSettings = (
  settings: FeedbackSettings,
  storage: FeedbackSettingsStorage | null = getBrowserStorage(),
): boolean => {
  if (storage === null) {
    return false;
  }

  const storedSettings: StoredFeedbackSettings = {
    version: FEEDBACK_SETTINGS_VERSION,
    ...normalizeFeedbackSettings(settings, DEFAULT_FEEDBACK_SETTINGS),
  };

  try {
    storage.setItem(
      FEEDBACK_SETTINGS_STORAGE_KEY,
      JSON.stringify(storedSettings),
    );
    return true;
  } catch {
    return false;
  }
};
