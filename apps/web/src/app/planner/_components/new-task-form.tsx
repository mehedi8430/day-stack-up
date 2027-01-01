"use client";

import * as React from "react";
import { MoreHorizontal, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import type { PlannerPriority } from "@/lib/planner-types";
import type { Habit } from "@/lib/types";
import { usePlannerStore } from "@/stores/planner.store";

export function NewTaskForm({
  date,
  habits,
}: {
  date: string;
  habits: Habit[];
}) {
  const createTask = usePlannerStore((s) => s.createTask);
  const [title, setTitle] = React.useState("");
  const [startTime, setStartTime] = React.useState("");
  const [priority, setPriority] = React.useState<PlannerPriority>("medium");
  const [habitId, setHabitId] = React.useState("");
  const [isDeepWork, setIsDeepWork] = React.useState(false);
  const [notes, setNotes] = React.useState("");
  const [detailsOpen, setDetailsOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    setSaving(true);
    try {
      await createTask({
        title: trimmed,
        date,
        startTime: startTime || undefined,
        priority,
        notes: notes || undefined,
        habitId: habitId || null,
        isDeepWork,
      });
      setTitle("");
      setStartTime("");
      setNotes("");
      setPriority("medium");
      setHabitId("");
      setIsDeepWork(false);
      setDetailsOpen(false);
      toast.success("Task added to your planner");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to add task",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      id="planner-quick-add"
      onSubmit={submit}
      className="scroll-mt-[12.5rem] rounded-xl border bg-card p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row">
        <Input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="What needs to happen?"
          aria-label="Task title"
          autoComplete="off"
          disabled={saving}
          className="sm:flex-1"
        />
        <div className="flex items-center gap-2">
          <Input
            type="time"
            value={startTime}
            onChange={(event) => setStartTime(event.target.value)}
            aria-label="Start time"
            title="Start time"
            disabled={saving}
          />
          <Button
            type="submit"
            disabled={!title.trim() || saving}
            className="w-full"
          >
            <Plus className="h-4 w-4" />
            Add task
          </Button>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setDetailsOpen((open) => !open)}
          className="flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          aria-expanded={detailsOpen}
        >
          <MoreHorizontal className="h-4 w-4" />
          {detailsOpen ? "Hide details" : "Add details"}
        </button>
        {!detailsOpen && (
          <span className="text-xs text-muted-foreground">
            Press Enter after entering a task title to add it quickly.
          </span>
        )}
      </div>
      {detailsOpen && (
        <div className="mt-4 border-t pt-4">
          <div className="flex w-full flex-col gap-4 sm:max-w-2xl sm:flex-row sm:items-end">
            {/* Priority */}
            <div className="w-full space-y-2 sm:w-32 sm:shrink-0">
              <Label htmlFor="task-priority">Priority</Label>
              <select
                id="task-priority"
                value={priority}
                onChange={(event) =>
                  setPriority(event.target.value as PlannerPriority)
                }
                disabled={saving}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
            {/* Habit */}
            <div className="w-full min-w-0 flex-1 space-y-2">
              <Label htmlFor="task-habit">Habit</Label>
              <select
                id="task-habit"
                value={habitId}
                onChange={(event) => setHabitId(event.target.value)}
                disabled={saving}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">No habit</option>
                {habits.map((habit) => (
                  <option key={habit.id} value={habit.id}>
                    {habit.name}
                  </option>
                ))}
              </select>
            </div>
            <label
              htmlFor="task-deep-work"
              className="flex h-10 w-fit shrink-0 cursor-pointer items-center gap-2 text-sm"
            >
              <input
                id="task-deep-work"
                type="checkbox"
                checked={isDeepWork}
                onChange={(event) => setIsDeepWork(event.target.checked)}
                disabled={saving}
                className="size-4 rounded border-input accent-violet-600"
              />
              <span className="font-medium">Deep Work</span>
            </label>
          </div>
          {/* Notes */}
          <div className="mt-4 space-y-2">
            <Label htmlFor="task-notes">Notes</Label>
            <textarea
              id="task-notes"
              placeholder="Link, context, or definition of done"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              className="min-h-20 w-full resize-y rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
        </div>
      )}
    </form>
  );
}
