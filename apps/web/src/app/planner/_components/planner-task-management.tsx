"use client";

import * as React from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { CheckCircle2, Play, X } from "lucide-react";
import { NewTaskForm } from "@/app/planner/_components/new-task-form";
import { TaskRow } from "@/app/planner/_components/task-row";
import { Button } from "@/components/ui/button";
import {
  getHabitOptionsForTask,
  sortPlannerTasks,
} from "@/lib/planner-utils";
import { dismissOnboardingPrompt, useOnboardingPrompt } from "@/lib/onboarding";
import type { Habit } from "@/lib/types";
import { usePlannerStore } from "@/stores/planner.store";

export function PlannerTaskManagement({
  userId,
  habits,
}: {
  userId: string;
  habits: Habit[];
}) {
  const tasks = usePlannerStore((s) => s.tasks);
  const selectedDate = usePlannerStore((s) => s.selectedDate);
  const isLoading = usePlannerStore((s) => s.isLoading);
  const reorderTasks = usePlannerStore((s) => s.reorderTasks);

  const activeHabits = React.useMemo(
    () => getHabitOptionsForTask(habits, null),
    [habits],
  );
  const dayTasks = React.useMemo(
    () => sortPlannerTasks(tasks.filter((task) => task.date === selectedDate)),
    [tasks, selectedDate],
  );
  const focusPromptVisible = useOnboardingPrompt(userId, "planner-focus-hint");
  const showFocusHint = focusPromptVisible && dayTasks.length > 0;

  const dismissFocusHint = () => {
    dismissOnboardingPrompt(userId, "planner-focus-hint");
  };

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 150, tolerance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const handleDragEnd = async ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const oldIndex = dayTasks.findIndex((task) => task.id === active.id);
    const newIndex = dayTasks.findIndex((task) => task.id === over.id);
    const reordered = arrayMove(dayTasks, oldIndex, newIndex);
    await reorderTasks(reordered.map((task) => task.id));
  };

  return (
    <div className="space-y-6">
      <NewTaskForm date={selectedDate} habits={activeHabits} />

      {showFocusHint && (
        <div className="flex items-start gap-3 rounded-xl border border-primary/20 bg-primary/5 px-3 py-3 sm:px-4">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Play className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">
              Start a focus session from any task
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              Press the play button on a task to start the timer, or open
              Pomodoro from the timer bar for 25/5 or 50/10 cycles.
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="size-7 shrink-0"
            onClick={dismissFocusHint}
            aria-label="Dismiss focus timer tip"
            title="Dismiss"
          >
            <X className="size-4" />
          </Button>
        </div>
      )}

      <section aria-live="polite" aria-busy={isLoading} className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold">Today&apos;s plan</h2>
          <p className="text-sm text-muted-foreground">
            Tasks are ordered by start time. Unscheduled tasks appear last.
          </p>
        </div>

        {isLoading ? (
          <div className="space-y-3" aria-label="Loading tasks">
            {Array.from({ length: 4 }, (_, index) => (
              <div
                key={index}
                className="animate-pulse rounded-xl border bg-card p-4"
              >
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-muted" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-2/5 rounded bg-muted" />
                    <div className="h-3 w-1/4 rounded bg-muted" />
                  </div>
                  <div className="h-8 w-20 rounded bg-muted" />
                </div>
              </div>
            ))}
          </div>
        ) : dayTasks.length === 0 ? (
          <div className="rounded-xl border border-dashed px-6 py-16 text-center">
            <CheckCircle2 className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
            <h3 className="font-semibold">Nothing scheduled yet</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Add a task below, then press the play button on it to start the
              focus timer. You can switch to a 25/5 or 50/10 Pomodoro cycle from
              the timer bar.
            </p>
          </div>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={dayTasks.map((task) => task.id)}
              strategy={verticalListSortingStrategy}
            >
              <ul className="space-y-2">
                {dayTasks.map((task) => (
                  <li key={task.id}>
                    <TaskRow task={task} habits={habits} />
                  </li>
                ))}
              </ul>
            </SortableContext>
          </DndContext>
        )}
      </section>
    </div>
  );
}
