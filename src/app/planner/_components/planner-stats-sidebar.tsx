"use client";

import * as React from "react";
import Link from "next/link";
import { usePlannerStore } from "@/stores/planner.store";
import { formatDuration } from "@/lib/planner-utils";

export function PlannerStatsSidebar() {
  const tasks = usePlannerStore((s) => s.tasks);
  const selectedDate = usePlannerStore((s) => s.selectedDate);
  const isLoading = usePlannerStore((s) => s.isLoading);

  const {
    completedCount,
    totalTaskCount,
    activeCount,
    loggedMinutes,
    completionRate,
  } = React.useMemo(() => {
    const dayTasks = tasks.filter((task) => task.date === selectedDate);
    const completed = dayTasks.filter((task) => task.status === "done").length;
    return {
      completedCount: completed,
      totalTaskCount: dayTasks.length,
      activeCount: dayTasks.filter(
        (task) => task.status !== "done" && task.status !== "skipped",
      ).length,
      loggedMinutes: dayTasks.reduce(
        (total, task) => total + (task.durationMinutes ?? 0),
        0,
      ),
      completionRate:
        dayTasks.length === 0
          ? 0
          : Math.round((completed / dayTasks.length) * 100),
    };
  }, [tasks, selectedDate]);

  if (isLoading) {
    return (
      <aside className="space-y-3" aria-label="Loading daily planner summary">
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
          {Array.from({ length: 3 }, (_, index) => (
            <div
              key={index}
              className="animate-pulse rounded-lg border bg-card p-4"
            >
              <div className="h-3 w-20 rounded bg-muted" />
              <div className="mt-3 h-8 w-24 rounded bg-muted" />
              <div className="mt-2 h-3 w-28 rounded bg-muted" />
            </div>
          ))}
        </div>
      </aside>
    );
  }

  return (
    <aside className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Completed
          </p>
          <p className="mt-1 text-2xl font-bold">
            {completedCount}
            <span className="text-base font-normal text-muted-foreground">
              /{totalTaskCount}
            </span>
          </p>
          <div
            className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-label="Daily task completion"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={completionRate}
            aria-valuetext={`${completedCount} of ${totalTaskCount} tasks completed`}
          >
            <div
              className="h-full rounded-full bg-primary transition-[width]"
              style={{ width: `${completionRate}%` }}
            />
          </div>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Remaining
          </p>
          <p className="mt-1 text-2xl font-bold">{activeCount}</p>
          <p className="text-xs text-muted-foreground">
            planned or in progress
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Time logged
          </p>
          <p
            className="mt-1 text-xl font-bold leading-tight lg:text-2xl"
            title={`${loggedMinutes} minutes`}
          >
            {formatDuration(loggedMinutes)}
          </p>
          <p className="text-xs text-muted-foreground">
            across the selected day&apos;s tasks
          </p>
          <Link
            href="/settings"
            className="mt-2 inline-flex items-center rounded-md bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary/15"
          >
            Set work goals in Settings
            <span aria-hidden="true" className="ml-1">
              →
            </span>
          </Link>
        </div>
      </div>
      <div className="rounded-lg border bg-card p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Focus timer
        </p>
        <p className="mt-1 text-sm font-semibold">Count-up or Pomodoro</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Press play on any task to start. Open Pomodoro from the timer bar for
          25/5 or 50/10 cycles.
        </p>
        <Link
          href="#planner-tasks"
          className="mt-2 inline-flex items-center text-xs font-semibold text-primary underline-offset-4 hover:underline"
        >
          Go to tasks
          <span aria-hidden="true" className="ml-1">
            →
          </span>
        </Link>
      </div>
    </aside>
  );
}
