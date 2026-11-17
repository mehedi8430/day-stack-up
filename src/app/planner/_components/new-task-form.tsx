"use client";

import * as React from "react";
import { format } from "date-fns";
import { Clock3, MoreHorizontal, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import type { PlannerPriority } from "@/lib/planner-types";
import { usePlannerStore } from "@/stores/planner.store";

function formatDisplayTime(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  return format(new Date(2000, 0, 1, hours, minutes), "h:mm a");
}

export function NewTaskForm({ date }: { date: string }) {
  const createTask = usePlannerStore((s) => s.createTask);
  const [title, setTitle] = React.useState("");
  const [startTime, setStartTime] = React.useState("");
  const [priority, setPriority] = React.useState<PlannerPriority>("medium");
  const [notes, setNotes] = React.useState("");
  const [detailsOpen, setDetailsOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const timeInputRef = React.useRef<HTMLInputElement>(null);

  const openTimePicker = () => {
    try {
      timeInputRef.current?.showPicker();
    } catch {
      // Browsers without showPicker still open the picker from the input tap.
    }
  };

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
      });
      setTitle("");
      setStartTime("");
      setNotes("");
      setPriority("medium");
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
      className="rounded-xl border bg-card p-4 shadow-sm sm:p-5"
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
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <div className="relative min-w-0 flex-1 sm:w-36 sm:flex-none">
            <input
              ref={timeInputRef}
              type="time"
              value={startTime}
              onChange={(event) => setStartTime(event.target.value)}
              onClick={openTimePicker}
              aria-label="Start time (optional)"
              title="Start time (optional)"
              disabled={saving}
              className="peer absolute inset-0 z-10 h-10 w-full cursor-pointer rounded-md opacity-0 disabled:cursor-not-allowed"
            />
            <div
              aria-hidden="true"
              className={`flex h-10 w-full items-center gap-2 rounded-md border border-input bg-background px-3 text-sm ring-offset-background peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-disabled:opacity-50 ${
                startTime ? "pr-9" : ""
              }`}
            >
              {!startTime && (
                <Clock3 className="h-4 w-4 shrink-0 text-muted-foreground" />
              )}
              <span
                className={`truncate ${
                  startTime
                    ? "font-medium text-foreground"
                    : "text-muted-foreground"
                }`}
              >
                {startTime ? formatDisplayTime(startTime) : "Add time"}
              </span>
            </div>
            {startTime && !saving && (
              <button
                type="button"
                onClick={() => setStartTime("")}
                aria-label="Clear start time"
                title="Clear start time"
                className="absolute right-1.5 top-1/2 z-20 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <Button
            type="submit"
            disabled={!title.trim() || saving}
            className="shrink-0"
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
          <div className="grid w-full gap-4 sm:max-w-sm">
            {/* Priority */}
            <div className="w-full space-y-2">
              <Label htmlFor="task-priority">Priority</Label>
              <select
                id="task-priority"
                value={priority}
                onChange={(event) =>
                  setPriority(event.target.value as PlannerPriority)
                }
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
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
