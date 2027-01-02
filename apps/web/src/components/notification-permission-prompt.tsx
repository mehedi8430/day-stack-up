"use client";

import * as React from "react";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  getPomodoroNotificationPreferences,
  getNotificationPermission,
  hasSeenNotificationPrompt,
  isNotificationSupported,
  markNotificationPromptSeen,
  requestNotificationPermission,
  savePomodoroNotificationPreferences,
} from "@/lib/notifications";

export function NotificationPermissionPrompt() {
  const [open, setOpen] = React.useState(false);
  const openRef = React.useRef(false);

  const updateOpen = (nextOpen: boolean) => {
    openRef.current = nextOpen;
    setOpen(nextOpen);
  };

  React.useEffect(() => {
    if (
      isNotificationSupported() &&
      getNotificationPermission() === "default" &&
      !hasSeenNotificationPrompt()
    ) {
      window.queueMicrotask(() => updateOpen(true));
    }
  }, []);

  const dismiss = () => {
    if (!openRef.current) return;
    markNotificationPromptSeen();
    const preferences = getPomodoroNotificationPreferences();
    savePomodoroNotificationPreferences({
      ...preferences,
      notificationsEnabled: false,
    });
    updateOpen(false);
  };

  const enable = async () => {
    if (!openRef.current) return;
    await requestNotificationPermission();
    updateOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => {
      if (!nextOpen && openRef.current) dismiss();
    }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Bell className="h-5 w-5" aria-hidden="true" />
          </div>
          <DialogTitle>Get notified when focus ends</DialogTitle>
          <DialogDescription>
            DayStackUp can show a desktop notification and play a soft chime
            when a Pomodoro focus phase is complete. You can change both later
            in Settings.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:justify-end">
          <Button type="button" variant="outline" onClick={dismiss}>
            Not now
          </Button>
          <Button type="button" onClick={() => void enable()}>
            Enable notifications
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
