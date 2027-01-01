"use client";

import { Pause, Play, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  formatFocusElapsed,
  getPomodoroRemainingSeconds,
} from "@/lib/focus-timer";
import type { PlannerTask } from "@/lib/planner-types";
import { useFocusStore } from "@/stores/focus.store";
import { runPlannerAction } from "./planner-feedback";
import { useFocusClock, useFocusElapsed } from "./use-focus-elapsed";

export function TaskFocusControls({
  task,
  compact = false,
  showLabel = false,
}: {
  task: PlannerTask;
  compact?: boolean;
  showLabel?: boolean;
}) {
  const activeSession = useFocusStore((s) => s.activeSession);
  const isMutating = useFocusStore((s) => s.isMutating);
  const requestStart = useFocusStore((s) => s.requestStart);
  const pause = useFocusStore((s) => s.pause);
  const resume = useFocusStore((s) => s.resume);
  const requestFinish = useFocusStore((s) => s.requestFinish);

  const isActive =
    activeSession?.taskId === task.id && activeSession.status !== "completed";
  const elapsed = useFocusElapsed(isActive ? activeSession : null);
  const now = useFocusClock(isActive ? activeSession : null);
  const iconClass = compact ? "h-8 w-8" : "h-9 w-9";
  const terminal = task.status === "done" || task.status === "skipped";

  if (!isActive) {
    if (terminal) return null;

    return (
      <Button
        variant="ghost"
        size={showLabel ? "sm" : "icon"}
        className={
          showLabel
            ? "h-9 gap-1.5 px-2 text-xs font-semibold text-primary"
            : iconClass
        }
        onClick={() =>
          runPlannerAction(
            requestStart(task.id, { openPomodoro: task.isDeepWork }),
            {
              fallback: "Failed to start work timer",
            },
          )
        }
        disabled={isMutating}
        aria-label={
          task.isDeepWork
            ? "Open Pomodoro for Deep Work task"
            : "Start work timer"
        }
        title={
          task.isDeepWork
            ? "Open Pomodoro for Deep Work task"
            : "Start work timer"
        }
      >
        <Play className="h-4 w-4" />
        {showLabel && <span className="hidden sm:inline">Focus</span>}
      </Button>
    );
  }

  const isPomodoroBreak =
    activeSession.pomodoroEnabled &&
    (activeSession.pomodoroPhase === "short_break" ||
      activeSession.pomodoroPhase === "long_break");
  const breakRemaining = isPomodoroBreak
    ? getPomodoroRemainingSeconds(
        activeSession.pomodoroPhaseEndsAt,
        activeSession.pomodoroRemainingSeconds,
        now,
      )
    : null;
  const running =
    activeSession.status === "running" ||
    (isPomodoroBreak && breakRemaining !== null && breakRemaining > 0);

  return (
    <div className="flex items-center gap-1">
      {!compact && (
        <span className="text-xs tabular-nums text-muted-foreground">
          {formatFocusElapsed(elapsed)}
        </span>
      )}
      <Button
        variant="ghost"
        size="icon"
        className={iconClass}
        onClick={() =>
          runPlannerAction(running ? pause() : resume(), {
            fallback: "Failed to update work timer",
          })
        }
        disabled={isMutating}
        aria-label={
          running
            ? isPomodoroBreak
              ? "Pause Pomodoro break"
              : "Pause work timer"
            : isPomodoroBreak
              ? breakRemaining === 0
                ? "Start next focus session"
                : "Resume Pomodoro break"
              : "Resume work timer"
        }
        title={
          running
            ? isPomodoroBreak
              ? "Pause Pomodoro break"
              : "Pause work timer"
            : isPomodoroBreak
              ? breakRemaining === 0
                ? "Start next focus session"
                : "Resume Pomodoro break"
              : "Resume work timer"
        }
      >
        {running ? (
          <Pause className="h-4 w-4" />
        ) : (
          <Play className="h-4 w-4" />
        )}
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className={iconClass}
        onClick={requestFinish}
        disabled={isMutating}
        aria-label="Finish focus session"
        title="Finish focus session"
      >
        <Square className="h-4 w-4" />
      </Button>
    </div>
  );
}
