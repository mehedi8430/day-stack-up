"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  CircleCheck,
  Compass,
  Target,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { browserApi } from "@/lib/api/browser";
import type {
  ContentOverview as ContentOverviewData,
  ContentVersion,
} from "@/lib/api/contracts";
import { ContentOverviewSkeleton } from "./content-overview-skeleton";

function getTimeZone(): string | undefined {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
}

function formatDate(value: string | null, time?: string | null): string {
  if (!value) return "Date not set";
  const date = new Date(`${value}T${time ?? "12:00"}:00`);
  const formatted = new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
  }).format(date);
  return time ? `${formatted} at ${time}` : formatted;
}

function VersionLink({
  version,
  kind,
}: {
  version: ContentVersion;
  kind: "scheduled" | "review";
}) {
  return (
    <li className="flex items-start justify-between gap-4 py-3">
      <div className="min-w-0">
        <Link
          href={`/content/versions/${version.id}`}
          className="font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {version.idea.title}
        </Link>
        <p className="mt-1 text-sm text-muted-foreground">
          {version.channel.name}
          <span aria-hidden="true"> · </span>
          {kind === "scheduled"
            ? formatDate(version.plannedDate, version.plannedTime)
            : `Review due ${formatDate(version.reviewDueDate)}`}
        </p>
      </div>
      <span className="shrink-0 rounded-full border bg-muted/40 px-2.5 py-1 text-xs capitalize text-muted-foreground">
        {kind === "scheduled" ? "Scheduled" : "Review"}
      </span>
    </li>
  );
}

export function ContentOverview() {
  const [overview, setOverview] = React.useState<ContentOverviewData | null>(
    null,
  );
  const [weeklyTarget, setWeeklyTarget] = React.useState("2");
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSavingGoal, setIsSavingGoal] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [goalMessage, setGoalMessage] = React.useState<string | null>(null);

  const loadOverview = React.useCallback(async () => {
    try {
      const timeZone = getTimeZone();
      await browserApi.content.setup(timeZone ? { timeZone } : {});
      const result = await browserApi.content.getOverview(timeZone);
      setOverview(result);
      setWeeklyTarget(String(result.goal.weeklyTarget));
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Could not load your content overview.",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    const initialize = async () => {
      try {
        const timeZone = getTimeZone();
        await browserApi.content.setup(timeZone ? { timeZone } : {});
        const result = await browserApi.content.getOverview(timeZone);
        if (active) {
          setOverview(result);
          setWeeklyTarget(String(result.goal.weeklyTarget));
        }
      } catch (loadError) {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load your content overview.",
          );
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void initialize();
    return () => {
      active = false;
    };
  }, []);

  const saveGoal = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setGoalMessage(null);
    setIsSavingGoal(true);
    try {
      const timeZone = getTimeZone();
      const result = await browserApi.content.saveGoal({
        weeklyTarget: Number(weeklyTarget),
        ...(timeZone ? { timeZone } : {}),
      });
      setOverview((current) =>
        current ? { ...current, goal: result.goal } : current,
      );
      setGoalMessage("Your weekly goal is saved.");
    } catch (saveError) {
      setGoalMessage(
        saveError instanceof Error
          ? saveError.message
          : "Could not save your weekly goal.",
      );
    } finally {
      setIsSavingGoal(false);
    }
  };

  const progress = overview
    ? Math.min(
        100,
        Math.round(
          (overview.publishedCount / overview.goal.weeklyTarget) * 100,
        ),
      )
    : 0;

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-5 rounded-2xl border bg-card p-5 shadow-sm sm:flex-row sm:items-end sm:p-7">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Your creative workspace
          </p>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Content overview
          </h1>
          <p className="text-sm leading-6 text-muted-foreground sm:text-base">
            Make useful work visible, then learn from what you publish. Progress
            is about showing up, not chasing reach.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild className="gap-2">
            <Link href="/content/ideas">
              Capture an idea
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </Button>
          <Button asChild variant="outline" className="gap-2">
            <Link href="/content/published/new">
              <CircleCheck aria-hidden="true" className="size-4" />
              Add published content
            </Link>
          </Button>
        </div>
      </header>

      {error ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
            <p role="alert" className="text-sm text-destructive">
              Could not load your overview. {error}
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsLoading(true);
                setError(null);
                void loadOverview();
              }}
            >
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : isLoading ? (
        <ContentOverviewSkeleton />
      ) : overview ? (
        <>
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(19rem,0.9fr)]">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Target
                    aria-hidden="true"
                    className="size-5 text-muted-foreground"
                  />
                  This week
                </CardTitle>
                <CardDescription>
                  Count versions published from Saturday through Friday.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="flex items-end justify-between gap-4">
                  <p className="text-4xl font-semibold tabular-nums">
                    {overview.publishedCount}
                    <span className="ml-2 text-lg font-normal text-muted-foreground">
                      of {overview.goal.weeklyTarget}
                    </span>
                  </p>
                  <span className="text-sm text-muted-foreground">
                    {progress}% of goal
                  </span>
                </div>
                <progress
                  className="h-2 w-full overflow-hidden rounded-full accent-primary"
                  value={overview.publishedCount}
                  max={overview.goal.weeklyTarget}
                  aria-label={`${overview.publishedCount} of ${overview.goal.weeklyTarget} weekly publications`}
                />
                <form
                  onSubmit={saveGoal}
                  className="flex flex-wrap items-end gap-3 border-t pt-4"
                >
                  <div className="space-y-2">
                    <Label htmlFor="content-weekly-goal">
                      Weekly publication goal
                    </Label>
                    <Input
                      id="content-weekly-goal"
                      type="number"
                      min="1"
                      max="50"
                      required
                      value={weeklyTarget}
                      onChange={(event) => setWeeklyTarget(event.target.value)}
                      disabled={isSavingGoal}
                      className="w-28"
                    />
                  </div>
                  <Button
                    type="submit"
                    variant="outline"
                    disabled={isSavingGoal}
                  >
                    {isSavingGoal ? "Saving…" : "Update goal"}
                  </Button>
                  {goalMessage && (
                    <p
                      role={
                        goalMessage.includes("Could not") ? "alert" : "status"
                      }
                      className={`w-full text-sm ${
                        goalMessage.includes("Could not")
                          ? "text-destructive"
                          : "text-muted-foreground"
                      }`}
                    >
                      {goalMessage}
                    </p>
                  )}
                </form>
              </CardContent>
            </Card>

            <Card className="bg-muted/30">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Compass
                    aria-hidden="true"
                    className="size-5 text-muted-foreground"
                  />
                  A steady workflow
                </CardTitle>
                <CardDescription>
                  Move an idea forward when it is ready, not because a metric
                  says so.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Link
                  href="/content/ideas"
                  className="flex items-center justify-between gap-4 rounded-lg border bg-card px-4 py-3 text-sm font-medium hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Collect an idea
                  <ArrowRight
                    aria-hidden="true"
                    className="size-4 text-muted-foreground"
                  />
                </Link>
                <Link
                  href="/content/settings"
                  className="flex items-center justify-between gap-4 rounded-lg border bg-card px-4 py-3 text-sm font-medium hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Set up your channels
                  <ArrowRight
                    aria-hidden="true"
                    className="size-4 text-muted-foreground"
                  />
                </Link>
                <Link
                  href="/content/board"
                  className="flex items-center justify-between gap-4 rounded-lg border bg-card px-4 py-3 text-sm font-medium hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Review your workflow
                  <ArrowRight
                    aria-hidden="true"
                    className="size-4 text-muted-foreground"
                  />
                </Link>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CalendarClock
                    aria-hidden="true"
                    className="size-5 text-muted-foreground"
                  />
                  Coming up
                </CardTitle>
                <CardDescription>
                  Scheduled versions for the next seven days.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {overview.upcoming.length ? (
                  <ul className="divide-y">
                    {overview.upcoming.map((version) => (
                      <VersionLink
                        key={version.id}
                        version={version}
                        kind="scheduled"
                      />
                    ))}
                  </ul>
                ) : (
                  <div className="rounded-lg border border-dashed p-6 text-center">
                    <p className="font-medium">Nothing scheduled yet</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Add a channel version and choose a date when you are
                      ready.
                    </p>
                    <Button asChild variant="link" className="mt-2">
                      <Link href="/content/ideas">Open your ideas</Link>
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CircleCheck
                    aria-hidden="true"
                    className="size-5 text-muted-foreground"
                  />
                  Reviews due
                </CardTitle>
                <CardDescription>
                  Published work ready for a useful reflection.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {overview.reviewsDue.length ? (
                  <ul className="divide-y">
                    {overview.reviewsDue.map((version) => (
                      <VersionLink
                        key={version.id}
                        version={version}
                        kind="review"
                      />
                    ))}
                  </ul>
                ) : (
                  <div className="rounded-lg border border-dashed p-6 text-center">
                    <p className="font-medium">No reviews due</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      A review will appear here seven days after you publish.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
