"use client";

import * as React from "react";

const PREFIX = "daystackup.onboarding";
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export type OnboardingFlag =
  | "planner-focus-hint"
  | "pomodoro-hint"
  | "getting-started"
  | "whats-new-focus-timer";

function storageKey(userId: string, flag: OnboardingFlag): string {
  return `${PREFIX}.${flag}.${userId}`;
}

export function hasOnboardingFlag(
  userId: string,
  flag: OnboardingFlag,
): boolean {
  try {
    return window.localStorage.getItem(storageKey(userId, flag)) === "1";
  } catch {
    return false;
  }
}

export function setOnboardingFlag(
  userId: string,
  flag: OnboardingFlag,
): void {
  try {
    window.localStorage.setItem(storageKey(userId, flag), "1");
  } catch {
    // Onboarding hints are optional; storage failures should not break the UI.
  }
}

export function useOnboardingPrompt(
  userId: string | null,
  flag: OnboardingFlag,
): boolean {
  const state = React.useSyncExternalStore(
    subscribe,
    () => {
      if (!userId) return "dismissed";
      return hasOnboardingFlag(userId, flag) ? "dismissed" : "visible";
    },
    () => "server",
  );

  return state === "visible";
}

export function dismissOnboardingPrompt(
  userId: string | null,
  flag: OnboardingFlag,
): void {
  if (!userId) return;
  setOnboardingFlag(userId, flag);
  listeners.forEach((listener) => listener());
}
