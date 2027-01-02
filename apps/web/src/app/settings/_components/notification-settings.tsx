"use client";

import * as React from "react";
import { Bell, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  getNotificationPermission,
  getPomodoroNotificationPreferences,
  isNotificationSupported,
  playPomodoroCompletionSound,
  requestNotificationPermission,
  savePomodoroNotificationPreferences,
  showPomodoroCompletion,
} from "@/lib/notifications";
import type { FocusSession } from "@/lib/focus-types";
import {
  SettingsBox,
  SettingsRow,
  SettingsSection,
} from "./settings-section";

function PreferenceSwitch({
  checked,
  label,
  description,
  icon,
  onChange,
}: {
  checked: boolean;
  label: string;
  description: string;
  icon: React.ReactNode;
  onChange: (checked: boolean) => void;
}) {
  return (
    <SettingsRow className="group flex min-h-20 items-center justify-between gap-4">
      <div className="flex min-w-0 items-start gap-3">
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border bg-muted/50 text-muted-foreground transition-colors group-hover:bg-muted"
          aria-hidden="true"
        >
          {icon}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold">{label}</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            {description}
          </p>
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className="relative h-11 w-11 shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        data-checked={checked}
      >
        <span
          className="absolute left-1/2 top-1/2 h-6 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full border border-input bg-muted shadow-inner transition-colors data-[checked=true]:border-primary data-[checked=true]:bg-primary"
          data-checked={checked}
          aria-hidden="true"
        />
        <span
          className="absolute left-[calc(50%-19px)] top-1/2 h-4 w-4 -translate-y-1/2 rounded-full border border-border bg-background shadow-sm transition-transform duration-200 data-[checked=true]:translate-x-5 data-[checked=true]:border-primary"
          data-checked={checked}
          aria-hidden="true"
        />
      </button>
    </SettingsRow>
  );
}

export function NotificationSettings() {
  const [preferences, setPreferences] = React.useState(
    getPomodoroNotificationPreferences,
  );
  const [permission, setPermission] = React.useState(getNotificationPermission);
  const supported = isNotificationSupported();

  React.useEffect(() => {
    const refresh = () => {
      setPreferences(getPomodoroNotificationPreferences());
      setPermission(getNotificationPermission());
    };
    window.addEventListener("daystackup-notification-preferences", refresh);
    return () =>
      window.removeEventListener(
        "daystackup-notification-preferences",
        refresh,
      );
  }, []);

  const updatePreferences = (
    patch: Partial<typeof preferences>,
  ) => {
    const next = { ...preferences, ...patch };
    setPreferences(next);
    savePomodoroNotificationPreferences(next);
  };

  const enableNotifications = async () => {
    if (!supported) {
      toast.error("This browser does not support desktop notifications.");
      return;
    }

    const result = await requestNotificationPermission();
    setPermission(result);
    if (result === "granted") {
      toast.success("Desktop notifications enabled");
    } else if (result === "denied") {
      toast.error("Notification permission was denied in this browser");
    }
  };

  const testNotification = () => {
    if (preferences.notificationsEnabled && permission === "granted") {
      const testSession = {
        id: "notification-test",
        pomodoroCompletedCount: 1,
        pomodoroFocusMinutes: 25,
        taskTitle: "Notification test",
      } as FocusSession;
      showPomodoroCompletion(testSession);
      toast.success("Test notification sent");
    } else {
      playPomodoroCompletionSound();
      toast.info("Enable browser notifications to test the desktop alert");
    }
  };

  const status =
    !supported
      ? "Not supported by this browser"
      : permission === "granted"
        ? "Allowed in browser settings"
        : permission === "denied"
          ? "Blocked. Allow notifications in browser site settings."
          : "Not requested yet";

  return (
    <SettingsSection
      id="notifications"
      title="Notifications"
      description="Choose alerts for completed Pomodoro focus sessions."
    >
      <SettingsBox>
        <PreferenceSwitch
          checked={preferences.notificationsEnabled}
          label="Desktop notifications"
          description={status}
          icon={<Bell className="h-4 w-4" />}
          onChange={(notificationsEnabled) =>
            updatePreferences({ notificationsEnabled })
          }
        />
        <PreferenceSwitch
          checked={preferences.soundEnabled}
          label="Completion sound"
          description="Play a soft chime when a focus phase finishes."
          icon={<Volume2 className="h-4 w-4" />}
          onChange={(soundEnabled) =>
            updatePreferences({ soundEnabled })
          }
        />
        <SettingsRow className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">Test and permission</p>
            <p className="text-xs text-muted-foreground">
              Browser permission is separate from app notification settings.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void testNotification()}
            >
              Test alert
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => void enableNotifications()}
              disabled={!supported || permission === "granted"}
            >
              {permission === "granted"
                ? "Permission allowed"
                : "Enable notifications"}
            </Button>
          </div>
        </SettingsRow>
      </SettingsBox>
    </SettingsSection>
  );
}
