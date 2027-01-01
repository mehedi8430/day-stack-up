"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  getDurationMinutesUpdate,
  getHabitOptionsForTask,
} from "@/lib/planner-utils";
import type { PlannerPriority, PlannerTask } from "@/lib/planner-types";
import type { Habit } from "@/lib/types";
import { usePlannerStore } from "@/stores/planner.store";

function EditTaskForm({
  task,
  habits,
  onCancel,
}: {
  task: PlannerTask;
  habits: Habit[];
  onCancel: () => void;
}) {
  const updateTask = usePlannerStore((s) => s.updateTask);
  const selectableHabits = getHabitOptionsForTask(habits, task.habitId);
  const [title, setTitle] = React.useState(task.title);
  const [startTime, setStartTime] = React.useState(task.startTime ?? "");
  const [duration, setDuration] = React.useState(
    task.durationMinutes ? String(task.durationMinutes) : "",
  );
  const [priority, setPriority] = React.useState<PlannerPriority>(
    task.priority,
  );
  const [habitId, setHabitId] = React.useState(
    task.habitId && selectableHabits.some((h) => h.id === task.habitId)
      ? task.habitId
      : "",
  );
  const [isDeepWork, setIsDeepWork] = React.useState(task.isDeepWork);
  const [notes, setNotes] = React.useState(task.notes ?? "");
  const [saving, setSaving] = React.useState(false);
  const initialDuration = React.useRef(task.durationMinutes);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    setSaving(true);
    try {
      const durationUpdate = getDurationMinutesUpdate(
        initialDuration.current,
        duration,
      );
      await updateTask(task.id, {
        title: trimmed,
        startTime: startTime || null,
        ...(durationUpdate === undefined
          ? {}
          : { durationMinutes: durationUpdate }),
        priority,
        notes: notes || null,
        habitId: habitId || null,
        isDeepWork,
      });
      setSaving(false);
      onCancel();
      toast.success("Task updated");
    } catch (error) {
      setSaving(false);
      toast.error(
        error instanceof Error ? error.message : "Failed to update task",
      );
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="edit-title">Title</Label>
        <Input
          id="edit-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="What needs to happen?"
          disabled={saving}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="edit-time">Start time</Label>
          <Input
            id="edit-time"
            type="time"
            value={startTime}
            onChange={(event) => setStartTime(event.target.value)}
            disabled={saving}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="edit-duration">Actual time worked (min)</Label>
          <Input
            id="edit-duration"
            type="number"
            min="1"
            placeholder="Not logged"
            value={duration}
            onChange={(event) => setDuration(event.target.value)}
            disabled={saving}
          />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Only time recorded here counts toward your work goals. Once time is
        logged, this task cannot be moved to another day.
      </p>
      <div className="flex items-end gap-4">
        {/* priority */}
        <div className="min-w-0 flex-1 space-y-2">
          <Label htmlFor="edit-priority">Priority</Label>
          <select
            id="edit-priority"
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
        <label
          htmlFor="edit-deep-work"
          className="flex h-10 shrink-0 cursor-pointer items-center gap-2 text-sm"
        >
          <input
            id="edit-deep-work"
            type="checkbox"
            checked={isDeepWork}
            onChange={(event) => setIsDeepWork(event.target.checked)}
            disabled={saving}
            className="size-4 rounded border-input accent-violet-600"
          />
          <span className="font-medium">Deep Work</span>
        </label>
      </div>
      {/* habit */}
      <div className="space-y-2">
        <Label htmlFor="edit-habit">Habit</Label>
        <select
          id="edit-habit"
          value={habitId}
          onChange={(event) => setHabitId(event.target.value)}
          disabled={saving}
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="">No habit</option>
          {selectableHabits.map((habit) => (
            <option key={habit.id} value={habit.id}>
              {habit.name}
              {habit.archivedOn ? " (archived)" : ""}
            </option>
          ))}
        </select>
      </div>
      {/* notes */}
      <div className="space-y-2">
        <Label htmlFor="edit-notes">Notes</Label>
        <textarea
          id="edit-notes"
          placeholder="Link, context, or definition of done"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          disabled={saving}
          className="min-h-20 w-full resize-y rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
        />
      </div>
      <DialogFooter>
        <Button
          type="button"
          variant="ghost"
          onClick={onCancel}
          disabled={saving}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={!title.trim() || saving}>
          Save changes
        </Button>
      </DialogFooter>
    </form>
  );
}

export function EditTaskDialog({ habits }: { habits: Habit[] }) {
  const task = usePlannerStore(
    (s) => s.tasks.find((item) => item.id === s.editingTaskId) ?? null,
  );
  const closeEditTask = usePlannerStore((s) => s.closeEditTask);

  return (
    <Dialog
      open={!!task}
      onOpenChange={(open) => {
        if (!open) closeEditTask();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit task</DialogTitle>
        </DialogHeader>
        {task && (
          <EditTaskForm
            key={task.id}
            task={task}
            habits={habits}
            onCancel={closeEditTask}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
