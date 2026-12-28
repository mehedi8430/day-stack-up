"use client";

import * as React from "react";
import { Maximize2, Minimize2, Pause, Play, Square, Timer } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { FocusSession } from "@/lib/api/contracts";
import {
  formatFocusElapsed,
  getPomodoroRemainingSeconds,
} from "@/lib/focus-timer";
import { dismissOnboardingPrompt, useOnboardingPrompt } from "@/lib/onboarding";
import { useFocusStore } from "@/stores/focus.store";
import { cn } from "@/lib/utils";
import { runPlannerAction } from "./planner-feedback";
import { useFocusClock, useFocusElapsed } from "./use-focus-elapsed";

const RING_RADIUS = 20;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

type PlannerTimerBarContentProps = {
  session: FocusSession;
  collapsed: boolean;
  onToggleCollapsed: () => void;
};

export function PlannerTimerBarContent({
  session,
  collapsed,
  onToggleCollapsed,
}: PlannerTimerBarContentProps) {
  const isMutating = useFocusStore((s) => s.isMutating);
  const pause = useFocusStore((s) => s.pause);
  const resume = useFocusStore((s) => s.resume);
  const requestFinish = useFocusStore((s) => s.requestFinish);
  const setPomodoroDialogOpen = useFocusStore((s) => s.setPomodoroDialogOpen);
  const elapsed = useFocusElapsed(session);
  const now = useFocusClock(session);
  const pomodoroPromptVisible = useOnboardingPrompt(
    session.userId,
    "pomodoro-hint",
  );

  const running = session.status === "running";
  const isPomodoro = session.pomodoroEnabled;
  const showPomodoroHint = pomodoroPromptVisible && !isPomodoro;

  const dismissPomodoroHint = () => {
    dismissOnboardingPrompt(session.userId, "pomodoro-hint");
  };
  const isPomodoroBreak =
    isPomodoro &&
    (session.pomodoroPhase === "short_break" ||
      session.pomodoroPhase === "long_break");
  const phaseRemaining = isPomodoro
    ? getPomodoroRemainingSeconds(
        session.pomodoroPhaseEndsAt,
        session.pomodoroRemainingSeconds,
        now,
      )
    : null;
  const timerRunning =
    running ||
    (isPomodoroBreak && phaseRemaining !== null && phaseRemaining > 0);
  const breakFinished = isPomodoroBreak && phaseRemaining === 0;

  const phaseDurationSeconds =
    session.pomodoroPhase === "long_break"
      ? session.pomodoroLongBreakMinutes * 60
      : session.pomodoroPhase === "short_break"
        ? session.pomodoroShortBreakMinutes * 60
        : session.pomodoroFocusMinutes * 60;
  const phaseProgress =
    isPomodoro && phaseRemaining !== null && phaseDurationSeconds > 0
      ? Math.min(
          100,
          Math.max(
            0,
            ((phaseDurationSeconds - phaseRemaining) / phaseDurationSeconds) *
              100,
          ),
        )
      : 0;

  // In Pomodoro mode the countdown is the actionable number; the tracked
  // elapsed time stays available in the finish dialog.
  const displaySeconds =
    isPomodoro && phaseRemaining !== null ? phaseRemaining : elapsed;
  const timerCaption = isPomodoro
    ? breakFinished
      ? "complete"
      : isPomodoroBreak
        ? "break left"
        : "focus left"
    : "elapsed";
  const compactTimerCaption = breakFinished
    ? "done"
    : isPomodoro
      ? "left"
      : "elapsed";

  const pomodoroPresetLabel = `${session.pomodoroFocusMinutes}/${session.pomodoroShortBreakMinutes}`;
  const statusLabel = isPomodoro
    ? isPomodoroBreak
      ? breakFinished
        ? `Pomodoro ${pomodoroPresetLabel} · Break complete`
        : timerRunning
          ? `Pomodoro ${pomodoroPresetLabel} · ${
              session.pomodoroPhase === "long_break"
                ? "Long break"
                : "Short break"
            }`
          : `Pomodoro ${pomodoroPresetLabel} · Break paused`
      : timerRunning
        ? `Pomodoro ${pomodoroPresetLabel} · Running`
        : `Pomodoro ${pomodoroPresetLabel} · Paused`
    : timerRunning
      ? "Working"
      : "Working · Paused";

  const primaryActionLabel = timerRunning
    ? isPomodoroBreak
      ? "Pause break"
      : "Pause"
    : isPomodoroBreak
      ? breakFinished
        ? "Start focus"
        : "Resume break"
      : "Resume";

  const toneIsAmber = isPomodoroBreak || !timerRunning;
  const dotClass = toneIsAmber ? "bg-amber-500" : "bg-emerald-500";

  const collapseToggleButton = (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="h-8 w-8 shrink-0 rounded-full text-muted-foreground hover:bg-muted/60 hover:text-foreground"
      onClick={onToggleCollapsed}
      aria-expanded={!collapsed}
      aria-label={collapsed ? "Expand focus timer" : "Collapse focus timer"}
      title={collapsed ? "Expand focus timer" : "Collapse focus timer"}
    >
      {collapsed ? (
        <Maximize2 className="h-4 w-4" />
      ) : (
        <Minimize2 className="h-4 w-4" />
      )}
    </Button>
  );

  return (
    <div
      role="timer"
      aria-live="off"
      aria-label={`${statusLabel} timer for ${session.taskTitle}`}
      className={cn(
        "rounded-2xl p-px shadow-2xl motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-300",
        isPomodoroBreak
          ? "bg-gradient-to-br from-amber-400/80 via-amber-500/30 to-orange-500/70 shadow-amber-500/25"
          : timerRunning
            ? "bg-gradient-to-br from-emerald-400/80 via-emerald-500/30 to-teal-500/70 shadow-emerald-500/25"
            : "bg-gradient-to-br from-amber-400/70 via-amber-500/25 to-amber-600/60 shadow-amber-500/20",
      )}
    >
      <div className="relative overflow-hidden rounded-[calc(1rem-1px)] bg-card/95 text-card-foreground backdrop-blur-xl">
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-0 bg-gradient-to-br via-transparent",
            isPomodoroBreak
              ? "from-amber-500/10 to-orange-500/5"
              : timerRunning
                ? "from-emerald-500/10 to-teal-500/5"
                : "from-amber-500/10 to-amber-500/5",
          )}
        />

        <div
          className={cn(
            "relative flex items-center gap-2 py-2 pl-3 pr-2",
            !collapsed && "hidden",
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              "size-1.5 shrink-0 rounded-full",
              dotClass,
              timerRunning && "motion-safe:animate-pulse",
            )}
          />
          <p className="text-lg font-semibold leading-none tracking-tight tabular-nums">
            {formatFocusElapsed(displaySeconds)}
          </p>
          {collapseToggleButton}
        </div>

        <div
          className={cn(
            "relative px-3 py-2.5 sm:px-4 sm:py-3",
            collapsed && "hidden",
          )}
        >
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="relative hidden size-11 shrink-0 sm:block">
              <svg
                viewBox="0 0 44 44"
                className="size-11 -rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx="22"
                  cy="22"
                  r={RING_RADIUS}
                  fill="none"
                  strokeWidth="3"
                  className="stroke-muted"
                />
                {isPomodoro && (
                  <circle
                    cx="22"
                    cy="22"
                    r={RING_RADIUS}
                    fill="none"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray={RING_CIRCUMFERENCE}
                    strokeDashoffset={
                      RING_CIRCUMFERENCE * (1 - phaseProgress / 100)
                    }
                    className={cn(
                      "transition-[stroke-dashoffset] duration-1000 ease-linear",
                      toneIsAmber ? "stroke-amber-500" : "stroke-emerald-500",
                    )}
                  />
                )}
              </svg>
              <span
                aria-hidden="true"
                className={cn(
                  "absolute inset-0 flex items-center justify-center",
                  toneIsAmber
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-emerald-600 dark:text-emerald-400",
                )}
              >
                <Timer className="size-[18px]" strokeWidth={2.2} />
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-1.5 shrink-0 rounded-full",
                    dotClass,
                    timerRunning && "motion-safe:animate-pulse",
                  )}
                />
                <span className="truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground sm:text-[11px]">
                  {statusLabel}
                </span>
              </div>
              <Link
                href={`/planner?date=${session.taskDate}`}
                className="mt-1 block truncate text-left text-sm font-semibold tracking-tight underline-offset-4 hover:underline"
                title="Open the focused task's date"
              >
                {session.taskTitle}
              </Link>
            </div>

            <div className="shrink-0 text-right">
              <p className="text-xl font-semibold leading-none tracking-tight tabular-nums sm:text-[1.75rem]">
                {formatFocusElapsed(displaySeconds)}
              </p>
              <p className="mt-1 text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                <span className="sm:hidden">{compactTimerCaption}</span>
                <span className="hidden sm:inline">{timerCaption}</span>
              </p>
            </div>

            <Button
              variant="ghost"
              size="icon"
              className={cn(
                "relative h-8 w-auto gap-1 rounded-full border px-2 text-[11px] font-semibold shadow-sm transition-colors",
                "border-amber-500/50 bg-amber-500/15 text-amber-800 hover:bg-amber-500/25 dark:text-amber-200",
                isPomodoro &&
                  "border-amber-500/60 bg-amber-500/20 text-amber-900 dark:text-amber-100",
              )}
              onClick={() => {
                dismissPomodoroHint();
                setPomodoroDialogOpen(true);
              }}
              disabled={isMutating}
              aria-haspopup="dialog"
              aria-label={
                isPomodoro ? "Open Pomodoro timer" : "Set up Pomodoro timer"
              }
              title={
                isPomodoro ? "Open Pomodoro timer" : "Set up Pomodoro timer"
              }
            >
              <Timer className="h-4 w-4" />
              <span className="text-[11px]">Pomodoro</span>
              {!isPomodoro && (
                <span
                  aria-hidden="true"
                  className="absolute -right-1 -top-1 flex size-3.5 items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold leading-none text-white shadow-sm"
                >
                  +
                </span>
              )}
            </Button>
            {collapseToggleButton}
          </div>

          {showPomodoroHint && !isPomodoro && (
            <div className="mt-1.5 flex items-center gap-1.5 rounded-md bg-muted/60 px-2 py-1 text-[10px] font-medium text-muted-foreground">
              <Timer className="size-3 shrink-0 text-primary" />
              <p className="min-w-0 flex-1">
                Tip: Pomodoro has 25/5 and 50/10 focus cycles.
              </p>
              <button
                type="button"
                onClick={dismissPomodoroHint}
                className="shrink-0 rounded px-1 underline underline-offset-2 hover:text-foreground"
                aria-label="Dismiss Pomodoro tip"
              >
                Dismiss
              </button>
            </div>
          )}

          <div className="mt-2 grid grid-cols-2 gap-2 border-t border-border/60 pt-2 sm:flex sm:justify-end">
            <Button
              variant="outline"
              size="sm"
              className="h-9 w-full rounded-full border-border/70 bg-background/60 px-3 text-xs font-semibold text-muted-foreground shadow-sm hover:text-foreground sm:h-8 sm:w-auto sm:min-w-24"
              onClick={requestFinish}
              disabled={isMutating}
              aria-haspopup="dialog"
              aria-label="Finish focus session"
              title="Finish focus session"
            >
              <Square className="h-3.5 w-3.5" />
              Finish
            </Button>
            <Button
              size="sm"
              className={cn(
                "h-9 w-full rounded-full px-3 text-xs font-semibold shadow-md transition-transform motion-safe:active:scale-[0.98] sm:h-8 sm:w-auto sm:min-w-28",
                isPomodoroBreak
                  ? "bg-amber-500 text-white shadow-amber-500/30 hover:bg-amber-400"
                  : timerRunning
                    ? "bg-emerald-600 text-white shadow-emerald-600/30 hover:bg-emerald-500"
                    : "bg-primary text-primary-foreground shadow-primary/25 hover:bg-primary/90",
              )}
              onClick={() =>
                runPlannerAction(timerRunning ? pause() : resume(), {
                  fallback: "Failed to update work timer",
                })
              }
              disabled={isMutating}
              aria-label={
                timerRunning
                  ? isPomodoroBreak
                    ? "Pause Pomodoro break"
                    : "Pause work timer"
                  : isPomodoroBreak
                    ? breakFinished
                      ? "Start next focus session"
                      : "Resume Pomodoro break"
                    : "Resume work timer"
              }
              title={
                timerRunning
                  ? isPomodoroBreak
                    ? "Pause Pomodoro break"
                    : "Pause work timer"
                  : isPomodoroBreak
                    ? breakFinished
                      ? "Start next focus session"
                      : "Resume Pomodoro break"
                    : "Resume work timer"
              }
            >
              {timerRunning ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              {primaryActionLabel}
            </Button>
          </div>
        </div>

        {isPomodoro && (
          <div
            role="progressbar"
            aria-label="Pomodoro phase progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(phaseProgress)}
            className="relative h-1 bg-muted/80"
          >
            <div
              className={cn(
                "h-full transition-[width] duration-1000 ease-linear",
                toneIsAmber ? "bg-amber-500" : "bg-emerald-500",
              )}
              style={{ width: `${phaseProgress}%` }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
