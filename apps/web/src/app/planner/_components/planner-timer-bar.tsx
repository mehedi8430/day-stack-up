"use client";

import * as React from "react";
import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Square,
  Timer,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  formatFocusElapsed,
  getPomodoroRemainingSeconds,
} from "@/lib/focus-timer";
import {
  dismissOnboardingPrompt,
  useOnboardingPrompt,
} from "@/lib/onboarding";
import {
  clampTimerBarPosition,
  parseTimerBarCollapsed,
  parseTimerBarPosition,
  TIMER_BAR_COLLAPSED_STORAGE_KEY,
  TIMER_BAR_POSITION_STORAGE_KEY,
  type TimerBarPosition,
  type TimerBarSize,
} from "@/lib/timer-bar-position";
import { useFocusStore } from "@/stores/focus.store";
import { cn } from "@/lib/utils";
import { runPlannerAction } from "./planner-feedback";
import { useFocusClock, useFocusElapsed } from "./use-focus-elapsed";

const RING_RADIUS = 20;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const DRAG_START_DISTANCE = 4;
const INTERACTIVE_DRAG_TARGET =
  "button, a, input, textarea, select, [role='button'], [contenteditable='true']";

type TimerBarDrag = {
  pointerId: number;
  startX: number;
  startY: number;
  originX: number;
  originY: number;
  barSize: TimerBarSize;
  moved: boolean;
};

function getViewportSize(): TimerBarSize {
  return { width: window.innerWidth, height: window.innerHeight };
}

function persistTimerBarPosition(position: TimerBarPosition) {
  try {
    window.localStorage.setItem(
      TIMER_BAR_POSITION_STORAGE_KEY,
      JSON.stringify(position),
    );
  } catch {}
}

function persistTimerBarCollapsed(collapsed: boolean) {
  try {
    window.localStorage.setItem(
      TIMER_BAR_COLLAPSED_STORAGE_KEY,
      collapsed ? "1" : "0",
    );
  } catch {}
}

function readStoredTimerBarCollapsed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return parseTimerBarCollapsed(
      window.localStorage.getItem(TIMER_BAR_COLLAPSED_STORAGE_KEY),
    );
  } catch {
    return false;
  }
}

export function PlannerTimerBar() {
  const activeSession = useFocusStore((s) => s.activeSession);
  const isMutating = useFocusStore((s) => s.isMutating);
  const pause = useFocusStore((s) => s.pause);
  const resume = useFocusStore((s) => s.resume);
  const requestFinish = useFocusStore((s) => s.requestFinish);
  const setPomodoroDialogOpen = useFocusStore(
    (s) => s.setPomodoroDialogOpen,
  );
  const elapsed = useFocusElapsed(activeSession);
  const now = useFocusClock(activeSession);
  const pomodoroPromptVisible = useOnboardingPrompt(
    activeSession?.userId ?? null,
    "pomodoro-hint",
  );
  const barRef = React.useRef<HTMLDivElement>(null);
  const dragRef = React.useRef<TimerBarDrag | null>(null);
  const positionRef = React.useRef<TimerBarPosition | null>(null);
  const [position, setPosition] = React.useState<TimerBarPosition | null>(
    null,
  );
  const [isDragging, setIsDragging] = React.useState(false);
  const [collapsed, setCollapsed] = React.useState(readStoredTimerBarCollapsed);

  const applyPosition = React.useCallback(
    (nextPosition: TimerBarPosition | null) => {
      positionRef.current = nextPosition;
      setPosition(nextPosition);
    },
    [],
  );

  const clearStalledDrag = React.useCallback(() => {
    const drag = dragRef.current;
    if (!drag) return;

    dragRef.current = null;
    setIsDragging(false);

    const currentPosition = positionRef.current;
    if (drag.moved && currentPosition) {
      persistTimerBarPosition(currentPosition);
    }
  }, []);

  const setBarRef = React.useCallback(
    (node: HTMLDivElement | null) => {
      barRef.current = node;
      if (!node) return;

      // Touch-only devices keep the default dock; the saved spot targets
      // mouse/pen users who can drag the bar again.
      if (
        typeof window.matchMedia !== "function" ||
        !window.matchMedia("(pointer: fine)").matches
      ) {
        return;
      }

      let stored: string | null = null;
      try {
        stored = window.localStorage.getItem(TIMER_BAR_POSITION_STORAGE_KEY);
      } catch {
        return;
      }

      const savedPosition = parseTimerBarPosition(stored);
      if (!savedPosition) return;

      const rect = node.getBoundingClientRect();
      applyPosition(
        clampTimerBarPosition(savedPosition, getViewportSize(), {
          width: rect.width,
          height: rect.height,
        }),
      );
    },
    [applyPosition],
  );

  React.useEffect(() => {
    const handleResize = () => {
      const bar = barRef.current;
      const currentPosition = positionRef.current;
      if (!bar || !currentPosition) return;

      const rect = bar.getBoundingClientRect();
      applyPosition(
        clampTimerBarPosition(currentPosition, getViewportSize(), {
          width: rect.width,
          height: rect.height,
        }),
      );
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [applyPosition]);

  React.useEffect(() => {
    const bar = barRef.current;
    const currentPosition = positionRef.current;
    if (!bar || !currentPosition) return;

    const rect = bar.getBoundingClientRect();
    applyPosition(
      clampTimerBarPosition(currentPosition, getViewportSize(), {
        width: rect.width,
        height: rect.height,
      }),
    );
  }, [collapsed, applyPosition]);

  if (!activeSession) return null;

  const running = activeSession.status === "running";
  const isPomodoro = activeSession.pomodoroEnabled;
  const showPomodoroHint = pomodoroPromptVisible && !isPomodoro;

  const dismissPomodoroHint = () => {
    dismissOnboardingPrompt(activeSession.userId, "pomodoro-hint");
  };
  const isPomodoroBreak =
    isPomodoro &&
    (activeSession.pomodoroPhase === "short_break" ||
      activeSession.pomodoroPhase === "long_break");
  const phaseRemaining = isPomodoro
    ? getPomodoroRemainingSeconds(
        activeSession.pomodoroPhaseEndsAt,
        activeSession.pomodoroRemainingSeconds,
        now,
      )
    : null;
  const timerRunning =
    running ||
    (isPomodoroBreak && phaseRemaining !== null && phaseRemaining > 0);
  const breakFinished = isPomodoroBreak && phaseRemaining === 0;

  const phaseDurationSeconds =
    activeSession.pomodoroPhase === "long_break"
      ? activeSession.pomodoroLongBreakMinutes * 60
      : activeSession.pomodoroPhase === "short_break"
        ? activeSession.pomodoroShortBreakMinutes * 60
        : activeSession.pomodoroFocusMinutes * 60;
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

  const pomodoroPresetLabel = `${activeSession.pomodoroFocusMinutes}/${activeSession.pomodoroShortBreakMinutes}`;
  const statusLabel = isPomodoro
    ? isPomodoroBreak
      ? breakFinished
        ? `Pomodoro ${pomodoroPresetLabel} · Break complete`
        : timerRunning
          ? `Pomodoro ${pomodoroPresetLabel} · ${
              activeSession.pomodoroPhase === "long_break"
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

  const toggleCollapsed = () => {
    const nextCollapsed = !collapsed;
    setCollapsed(nextCollapsed);
    persistTimerBarCollapsed(nextCollapsed);
  };

  const collapseToggleButton = (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="h-8 w-8 shrink-0 rounded-full text-muted-foreground hover:bg-muted/60 hover:text-foreground"
      onClick={toggleCollapsed}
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

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "touch") return;
    if (event.button !== 0) return;

    const target = event.target as Element | null;
    if (target?.closest(INTERACTIVE_DRAG_TARGET)) return;

    const bar = barRef.current;
    if (!bar) return;

    const rect = bar.getBoundingClientRect();
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: rect.left,
      originY: rect.top,
      barSize: { width: rect.width, height: rect.height },
      moved: false,
    };
    setIsDragging(true);
    bar.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    // A missed pointerup can leave the drag armed; a buttonless move means
    // the gesture is over, so commit the last rendered position.
    if (event.buttons === 0) {
      clearStalledDrag();
      return;
    }

    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;
    if (!drag.moved) {
      if (Math.hypot(deltaX, deltaY) < DRAG_START_DISTANCE) return;
      drag.moved = true;
    }

    event.preventDefault();
    applyPosition(
      clampTimerBarPosition(
        { x: drag.originX + deltaX, y: drag.originY + deltaY },
        getViewportSize(),
        drag.barSize,
      ),
    );
  };

  const finishDrag = (
    event: React.PointerEvent<HTMLDivElement>,
    persist: boolean,
  ) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    dragRef.current = null;
    setIsDragging(false);

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (!drag.moved || !persist) return;

    const rect = event.currentTarget.getBoundingClientRect();
    const nextPosition = clampTimerBarPosition(
      {
        x: drag.originX + event.clientX - drag.startX,
        y: drag.originY + event.clientY - drag.startY,
      },
      getViewportSize(),
      { width: rect.width, height: rect.height },
    );

    applyPosition(nextPosition);
    persistTimerBarPosition(nextPosition);
  };

  return (
    <div
      ref={setBarRef}
      role="timer"
      aria-live="off"
      aria-label={`${statusLabel} timer for ${activeSession.taskTitle}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(event) => finishDrag(event, true)}
      onPointerCancel={(event) => finishDrag(event, false)}
      onLostPointerCapture={clearStalledDrag}
      style={position ? { left: position.x, top: position.y } : undefined}
      className={cn(
        "fixed z-40 rounded-2xl p-px",
        position
          ? collapsed
            ? "w-auto max-w-[calc(100vw-1.5rem)]"
            : "w-[calc(100vw-1.5rem)] max-w-md sm:w-[34rem] sm:max-w-none"
          : collapsed
            ? "bottom-[calc(4.5rem_+_env(safe-area-inset-bottom))] right-3 w-auto max-w-[calc(100vw-1.5rem)] sm:bottom-6 sm:right-6"
            : "inset-x-3 bottom-[calc(4.5rem_+_env(safe-area-inset-bottom))] mx-auto max-w-md sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[34rem] sm:max-w-none",
        "cursor-grab shadow-2xl [&_a]:cursor-pointer [&_button]:cursor-pointer motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-300",
        isDragging &&
          "cursor-grabbing select-none [&_a]:cursor-grabbing [&_button]:cursor-grabbing",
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
                href={`/planner?date=${activeSession.taskDate}`}
                className="mt-1 block truncate text-left text-sm font-semibold tracking-tight underline-offset-4 hover:underline"
                title="Open the focused task's date"
              >
                {activeSession.taskTitle}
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
                isPomodoro
                  ? "Open Pomodoro timer"
                  : "Set up Pomodoro timer"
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
