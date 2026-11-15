"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatFocusElapsed } from "@/lib/focus-timer";
import type { FocusSession } from "@/lib/focus-types";
import { useFocusStore } from "@/stores/focus.store";
import { usePlannerStore } from "@/stores/planner.store";
import { useFocusElapsed } from "./use-focus-elapsed";

export function SwitchFocusDialog() {
  const activeSession = useFocusStore((s) => s.activeSession);
  const pendingSwitchTaskId = useFocusStore((s) => s.pendingSwitchTaskId);
  const isMutating = useFocusStore((s) => s.isMutating);
  const confirmSwitch = useFocusStore((s) => s.confirmSwitch);
  const cancelSwitch = useFocusStore((s) => s.cancelSwitch);
  const pendingTask = usePlannerStore((s) =>
    pendingSwitchTaskId
      ? (s.tasks.find((task) => task.id === pendingSwitchTaskId) ?? null)
      : null,
  );

  return (
    <ConfirmDialog
      open={Boolean(activeSession && pendingSwitchTaskId)}
      onOpenChange={(open) => {
        if (!open && !isMutating) cancelSwitch();
      }}
      title="Switch focus?"
      contentClassName="w-[calc(100vw-1rem)] max-h-[calc(100dvh-1rem)] overflow-x-hidden p-3 sm:w-full sm:max-h-[calc(100dvh-2rem)] sm:p-6"
      description={
        <>
          A work timer is running on{" "}
          <strong className="break-words font-semibold text-foreground [overflow-wrap:anywhere]">
            {activeSession?.taskTitle}
          </strong>
          . Starting{" "}
          <strong className="break-words font-semibold text-foreground [overflow-wrap:anywhere]">
            {pendingTask?.title ?? "the new task"}
          </strong>{" "}
          will pause it and keep its tracked time.
        </>
      }
      confirmLabel="Switch focus"
      cancelLabel="Keep current timer"
      variant="default"
      confirmDisabled={isMutating}
      cancelDisabled={isMutating}
      onConfirm={() => {
        void confirmSwitch().catch((error) => {
          toast.error(
            error instanceof Error ? error.message : "Failed to switch focus",
          );
        });
      }}
    />
  );
}

function FinishFocusForm({ session }: { session: FocusSession }) {
  const isMutating = useFocusStore((s) => s.isMutating);
  const confirmFinish = useFocusStore((s) => s.confirmFinish);
  const cancelFinish = useFocusStore((s) => s.cancelFinish);
  const elapsed = useFocusElapsed(session);
  const alreadyDone = session.taskStatus === "done";
  const [markDone, setMarkDone] = React.useState(alreadyDone);

  const handleFinish = async () => {
    try {
      await confirmFinish(markDone);
      toast.success("Focus time saved");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to save focus time",
      );
    }
  };

  return (
    <>
      <DialogHeader className="min-w-0 pr-8 sm:pr-0">
        <DialogTitle>Finish focus session?</DialogTitle>
        <DialogDescription className="break-words [overflow-wrap:anywhere]">
          Your tracked time will be saved. Marking the task done is optional.
        </DialogDescription>
      </DialogHeader>

      <div className="min-w-0 rounded-lg border bg-muted/40 px-3 py-3 sm:px-4">
        <p
          className="break-words text-sm font-medium [overflow-wrap:anywhere]"
          title={session.taskTitle}
        >
          {session.taskTitle}
        </p>
        <p className="mt-1 text-2xl font-semibold tabular-nums">
          {formatFocusElapsed(elapsed)}
        </p>
      </div>

      <label className="flex min-w-0 items-start gap-2 text-sm">
        <input
          type="checkbox"
          checked={markDone}
          onChange={(event) => setMarkDone(event.target.checked)}
          disabled={isMutating || alreadyDone}
          className="mt-0.5 size-4 rounded border-input accent-primary"
        />
        <span className="min-w-0 break-words [overflow-wrap:anywhere]">
          Mark this task as done
          {alreadyDone && (
            <span className="block text-xs text-muted-foreground">
              This task is already done.
            </span>
          )}
        </span>
      </label>

      <DialogFooter className="gap-2 sm:gap-0">
        <Button
          type="button"
          variant="ghost"
          className="w-full sm:w-auto"
          onClick={cancelFinish}
          disabled={isMutating}
        >
          Cancel
        </Button>
        <Button
          type="button"
          className="w-full sm:w-auto"
          onClick={() => void handleFinish()}
          disabled={isMutating}
        >
          Save time
        </Button>
      </DialogFooter>
    </>
  );
}

export function FinishFocusDialog() {
  const activeSession = useFocusStore((s) => s.activeSession);
  const finishingSessionId = useFocusStore((s) => s.finishingSessionId);
  const isMutating = useFocusStore((s) => s.isMutating);
  const cancelFinish = useFocusStore((s) => s.cancelFinish);

  return (
    <Dialog
      open={Boolean(activeSession && finishingSessionId)}
      onOpenChange={(open) => {
        if (!open && !isMutating) cancelFinish();
      }}
    >
      <DialogContent className="w-[calc(100vw-1rem)] max-h-[calc(100dvh-1rem)] overflow-x-hidden p-3 sm:w-full sm:max-h-[calc(100dvh-2rem)] sm:p-6">
        {activeSession && (
          <FinishFocusForm key={activeSession.id} session={activeSession} />
        )}
      </DialogContent>
    </Dialog>
  );
}
