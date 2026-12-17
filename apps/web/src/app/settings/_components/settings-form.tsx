"use client";

import * as React from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { browserApi } from "@/lib/api/browser";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { WorkGoalSettings } from "@/lib/settings";
import {
  SettingsBox,
  SettingsField,
  SettingsFooter,
  SettingsRow,
  SettingsSection,
} from "./settings-section";

export function SettingsForm({
  initialWorkGoals,
}: {
  initialWorkGoals: WorkGoalSettings;
}) {
  const [dailyHours, setDailyHours] = React.useState(
    String(initialWorkGoals.dailyTargetMinutes / 60),
  );
  const [workdaysPerWeek, setWorkdaysPerWeek] = React.useState(
    String(initialWorkGoals.workdaysPerWeek),
  );

  const saveMutation = useMutation({
    mutationFn: (settings: WorkGoalSettings) =>
      browserApi.settings.saveWorkGoals(settings),
  });
  const saving = saveMutation.isPending;

  const dailyMinutes = Number(dailyHours) * 60;
  const weeklyHours = (dailyMinutes * Number(workdaysPerWeek)) / 60;

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      await saveMutation.mutateAsync({
        dailyTargetMinutes: Math.round(dailyMinutes),
        workdaysPerWeek: Number(workdaysPerWeek),
      });

      toast.success("Work goals saved");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to save work goals",
      );
    }
  };

  return (
    <SettingsSection
      id="work-goals"
      title="Work goals"
      description="Set your daily target and the number of qualifying days that make a full week."
    >
      <form onSubmit={submit}>
        <SettingsBox>
          <SettingsRow>
            <SettingsField
              label="Daily target hours"
              htmlFor="daily-target"
              hint="In 15-minute increments, from 15 minutes up to 24 hours."
            >
              <Input
                id="daily-target"
                type="number"
                min="0.25"
                max="24"
                step="0.25"
                required
                value={dailyHours}
                onChange={(event) => setDailyHours(event.target.value)}
                disabled={saving}
                className="max-w-[10rem]"
              />
            </SettingsField>
          </SettingsRow>

          <SettingsRow>
            <SettingsField
              label="Minimum qualifying days per week"
              htmlFor="workdays-per-week"
              hint="A day qualifies when you reach your daily hours target."
            >
              <Input
                id="workdays-per-week"
                type="number"
                min="1"
                max="7"
                step="1"
                required
                value={workdaysPerWeek}
                onChange={(event) => setWorkdaysPerWeek(event.target.value)}
                disabled={saving}
                className="max-w-[10rem]"
              />
            </SettingsField>
          </SettingsRow>

          <SettingsRow className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">Weekly target</p>
              <p className="text-xs text-muted-foreground">
                {dailyHours || 0} hours × {workdaysPerWeek || 0} qualifying days.
                Week runs Saturday–Friday.
              </p>
            </div>
            <p className="text-xl font-semibold tabular-nums">
              {Number.isFinite(weeklyHours) ? weeklyHours : 0} hours
            </p>
          </SettingsRow>

          <SettingsFooter>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save work goals"}
            </Button>
          </SettingsFooter>
        </SettingsBox>
      </form>
    </SettingsSection>
  );
}
