"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  DEFAULT_FEEDBACK_SETTINGS,
  getDefaultFeedbackSettings,
  loadFeedbackSettings,
  saveFeedbackSettings,
  type FeedbackSettings,
} from "@/lib/feedbackSettings";

export type FeedbackKind =
  | "select"
  | "move"
  | "match"
  | "chain"
  | "combo-end";

const SOUND_PROFILES: Record<
  FeedbackKind,
  Readonly<{
    frequencies: readonly number[];
    duration: number;
    gain: number;
    type: OscillatorType;
  }>
> = {
  select: { frequencies: [440], duration: 0.045, gain: 0.035, type: "sine" },
  move: { frequencies: [220], duration: 0.06, gain: 0.04, type: "triangle" },
  match: {
    frequencies: [523, 659],
    duration: 0.11,
    gain: 0.045,
    type: "sine",
  },
  chain: {
    frequencies: [392, 523, 784],
    duration: 0.14,
    gain: 0.055,
    type: "triangle",
  },
  "combo-end": {
    frequencies: [330, 247],
    duration: 0.12,
    gain: 0.04,
    type: "sine",
  },
};

const VIBRATION_PATTERNS: Record<FeedbackKind, VibratePattern> = {
  select: 8,
  move: 12,
  match: [14, 20, 18],
  chain: [18, 24, 30],
  "combo-end": [20, 35, 45],
};

type AudioContextConstructor = typeof AudioContext;

const getAudioContextConstructor = (): AudioContextConstructor | undefined => {
  if (typeof window === "undefined") {
    return undefined;
  }

  const browserWindow = window as typeof window & {
    webkitAudioContext?: AudioContextConstructor;
  };

  return window.AudioContext ?? browserWindow.webkitAudioContext;
};

const playSound = (kind: FeedbackKind, audioContext: AudioContext): void => {
  const profile = SOUND_PROFILES[kind];
  const startTime = audioContext.currentTime;

  profile.frequencies.forEach((frequency, index) => {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const noteStart = startTime + index * profile.duration * 0.55;
    const noteEnd = noteStart + profile.duration;

    oscillator.type = profile.type;
    oscillator.frequency.setValueAtTime(frequency, noteStart);
    gain.gain.setValueAtTime(0.0001, noteStart);
    gain.gain.exponentialRampToValueAtTime(profile.gain, noteStart + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, noteEnd);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(noteStart);
    oscillator.stop(noteEnd + 0.01);
  });
};

const canVibrate = (): boolean =>
  typeof navigator !== "undefined" && typeof navigator.vibrate === "function";

const prefersReducedMotion = (): boolean =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const useGameFeedback = () => {
  const [settings, setSettings] = useState<FeedbackSettings>(
    DEFAULT_FEEDBACK_SETTINGS,
  );
  const [vibrationSupported, setVibrationSupported] = useState(false);
  const hydrated = useRef(false);
  const settingsRef = useRef(settings);
  const audioContextRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    const initialize = window.setTimeout(() => {
      const supported = canVibrate();
      const defaults = getDefaultFeedbackSettings(
        prefersReducedMotion(),
        supported,
      );

      setVibrationSupported(supported);
      setSettings(loadFeedbackSettings(undefined, defaults));
      hydrated.current = true;
    }, 0);

    return () => window.clearTimeout(initialize);
  }, []);

  useEffect(() => {
    settingsRef.current = settings;

    if (hydrated.current) {
      saveFeedbackSettings(settings);
    }
  }, [settings]);

  const setSoundEnabled = useCallback((enabled: boolean) => {
    setSettings((current) => ({ ...current, soundEnabled: enabled }));
  }, []);

  const setVibrationEnabled = useCallback((enabled: boolean) => {
    setSettings((current) => ({ ...current, vibrationEnabled: enabled }));
  }, []);

  const playFeedback = useCallback((kind: FeedbackKind) => {
    const currentSettings = settingsRef.current;

    if (currentSettings.soundEnabled) {
      const AudioContext = getAudioContextConstructor();

      if (AudioContext !== undefined) {
        try {
          const audioContext =
            audioContextRef.current ?? new AudioContext();
          audioContextRef.current = audioContext;
          void audioContext.resume();
          playSound(kind, audioContext);
        } catch {
          // Audio is optional and must never interrupt a game action.
        }
      }
    }

    if (currentSettings.vibrationEnabled && canVibrate()) {
      try {
        navigator.vibrate(VIBRATION_PATTERNS[kind]);
      } catch {
        // Vibration is optional and may be rejected by browser policy.
      }
    }
  }, []);

  return {
    playFeedback,
    setSoundEnabled,
    setVibrationEnabled,
    settings,
    vibrationSupported,
  } as const;
};

export default useGameFeedback;
