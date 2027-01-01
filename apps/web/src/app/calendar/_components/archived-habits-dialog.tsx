"use client";

import * as React from "react";
import { format } from "date-fns";
import { RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useHabitStore } from "@/stores/habit.store";
import { getCategory, isHabitActive, type Habit } from "@/lib/types";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface ArchivedHabitsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ArchivedHabitsDialog({
  open,
  onOpenChange,
}: ArchivedHabitsDialogProps) {
  const habits = useHabitStore((s) => s.habits);
  const restoreHabit = useHabitStore((s) => s.restoreHabit);
  const deleteHabit = useHabitStore((s) => s.deleteHabit);
  const [toDelete, setToDelete] = React.useState<Habit | null>(null);

  const archivedHabits = habits
    .filter((h) => !isHabitActive(h))
    .sort(
      (a, b) =>
        (b.archivedOn ?? "").localeCompare(a.archivedOn ?? "") ||
        a.name.localeCompare(b.name),
    );

  const handleRestore = async (habit: Habit) => {
    try {
      await restoreHabit(habit.id);
      toast.success(`Restored ${habit.name}`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to restore habit",
      );
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Archived habits</DialogTitle>
            <DialogDescription>
              Restore a habit to track it again, or delete it permanently.
            </DialogDescription>
          </DialogHeader>
          {archivedHabits.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center">
              <p className="text-sm font-medium">No archived habits</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Habits you archive stay visible in previous weeks and can be
                restored from here.
              </p>
            </div>
          ) : (
            <ul className="divide-y rounded-lg border">
              {archivedHabits.map((habit) => {
                const cat = getCategory(habit.category);
                return (
                  <li
                    key={habit.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-3 py-3 sm:px-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: cat.color }}
                          aria-hidden="true"
                        />
                        <p className="truncate text-sm font-medium">
                          {habit.name}
                        </p>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {cat.label}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {habit.archivedOn
                          ? `Archived week of ${format(
                              new Date(`${habit.archivedOn}T12:00:00`),
                              "MMM d, yyyy",
                            )}`
                          : "Archived"}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="gap-1.5"
                        onClick={() => void handleRestore(habit)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Restore
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="gap-1.5 text-destructive hover:text-destructive"
                        aria-label={`Delete ${habit.name} permanently`}
                        onClick={() => setToDelete(habit)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Delete</span>
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="Delete habit permanently?"
        description={
          <>
            This will permanently remove{" "}
            <span className="font-semibold">{toDelete?.name}</span> and all of
            its completion history. This action cannot be undone.
          </>
        }
        confirmLabel="Delete"
        onConfirm={async () => {
          if (!toDelete) return;
          const name = toDelete.name;
          try {
            await deleteHabit(toDelete.id);
            setToDelete(null);
            toast.success(`Deleted ${name}`);
          } catch (err) {
            toast.error(
              err instanceof Error ? err.message : "Failed to delete habit",
            );
          }
        }}
      />
    </>
  );
}
