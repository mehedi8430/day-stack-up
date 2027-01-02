"use client";

import type { FocusSession } from "@/lib/focus-types";

const PREFERENCES_KEY = "daystackup-pomodoro-notification-preferences";
const PROMPT_SEEN_KEY = "daystackup-pomodoro-notification-prompt-seen";

export interface PomodoroNotificationPreferences {
  notificationsEnabled: boolean;
  soundEnabled: boolean;
}

const DEFAULT_PREFERENCES: PomodoroNotificationPreferences = {
  notificationsEnabled: true,
  soundEnabled: true,
};

export function getPomodoroNotificationPreferences(): PomodoroNotificationPreferences {
  if (typeof window === "undefined") return DEFAULT_PREFERENCES;

  try {
    const stored = window.localStorage.getItem(PREFERENCES_KEY);
    if (!stored) return DEFAULT_PREFERENCES;

    const value = JSON.parse(stored) as Partial<PomodoroNotificationPreferences>;
    return {
      notificationsEnabled:
        typeof value.notificationsEnabled === "boolean"
          ? value.notificationsEnabled
          : DEFAULT_PREFERENCES.notificationsEnabled,
      soundEnabled:
        typeof value.soundEnabled === "boolean"
          ? value.soundEnabled
          : DEFAULT_PREFERENCES.soundEnabled,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePomodoroNotificationPreferences(
  preferences: PomodoroNotificationPreferences,
): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
  window.dispatchEvent(new Event("daystackup-notification-preferences"));
}

export function hasSeenNotificationPrompt(): boolean {
  if (typeof window === "undefined") return true;
  return window.localStorage.getItem(PROMPT_SEEN_KEY) === "true";
}

export function markNotificationPromptSeen(): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(PROMPT_SEEN_KEY, "true");
}

export function isNotificationSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "Notification" in window &&
    typeof window.Notification.requestPermission === "function"
  );
}

export function getNotificationPermission(): NotificationPermission | "unsupported" {
  if (!isNotificationSupported()) return "unsupported";
  return window.Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | "unsupported"> {
  if (!isNotificationSupported()) return "unsupported";
  markNotificationPromptSeen();
  const permission = await window.Notification.requestPermission();

  if (permission === "denied") {
    const preferences = getPomodoroNotificationPreferences();
    savePomodoroNotificationPreferences({
      ...preferences,
      notificationsEnabled: false,
    });
  }
  if (permission === "granted") {
    const preferences = getPomodoroNotificationPreferences();
    savePomodoroNotificationPreferences({
      ...preferences,
      notificationsEnabled: true,
    });
  }
  return permission;
}

export function didPomodoroFocusComplete(
  previous: FocusSession | null,
  next: FocusSession,
): boolean {
  return Boolean(
    previous?.pomodoroEnabled &&
      previous.pomodoroPhase === "focus" &&
      next.pomodoroEnabled &&
      (next.pomodoroPhase === "short_break" ||
        next.pomodoroPhase === "long_break") &&
      next.pomodoroCompletedCount > previous.pomodoroCompletedCount,
  );
}

let completionAudioContext: AudioContext | null = null;
const deliveredCompletionKeys = new Set<string>();

export function playPomodoroCompletionSound(): void {
  const preferences = getPomodoroNotificationPreferences();
  if (!preferences.soundEnabled || typeof window === "undefined") return;

  try {
    const AudioContextClass =
      window.AudioContext ??
      (
        window as typeof window & {
          webkitAudioContext?: typeof AudioContext;
        }
      ).webkitAudioContext;
    if (!AudioContextClass) return;

    const context =
      completionAudioContext ??
      new AudioContextClass();
    completionAudioContext = context;

    if (context.state === "suspended") {
      void context.resume();
    }

    const start = context.currentTime;
    [659.25, 880].forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const toneStart = start + index * 0.16;

      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, toneStart);
      gain.gain.exponentialRampToValueAtTime(0.12, toneStart + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, toneStart + 0.22);

      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(toneStart);
      oscillator.stop(toneStart + 0.24);
    });
  } catch {
    // Audio can be blocked by browser or operating system policies.
  }
}

export function showPomodoroCompletion(
  session: FocusSession,
): void {
  const completionKey =
    `pomodoro-${session.id}-${session.pomodoroCompletedCount}`;
  if (deliveredCompletionKeys.has(completionKey)) return;
  deliveredCompletionKeys.add(completionKey);
  if (deliveredCompletionKeys.size > 100) {
    const oldestKey = deliveredCompletionKeys.values().next().value;
    if (oldestKey) deliveredCompletionKeys.delete(oldestKey);
  }

  const preferences = getPomodoroNotificationPreferences();

  if (preferences.soundEnabled) {
    playPomodoroCompletionSound();
  }

  if (
    !preferences.notificationsEnabled ||
    !isNotificationSupported() ||
    window.Notification.permission !== "granted"
  ) {
    return;
  }

  const duration = session.pomodoroFocusMinutes;
  const body = `${duration} minute focus session finished for ${session.taskTitle}.`;

  const notification = new window.Notification("Pomodoro complete", {
    body,
    tag: completionKey,
    silent: false,
  });

  notification.onclick = () => {
    window.focus();
    notification.close();
  };
}
