"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { browserApi } from "@/lib/api/browser";
import type {
  ContentCalendarVersion,
  ContentChannel,
  ContentPillar,
  ContentVersionStatus,
} from "@/lib/api/contracts";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const STATUS_OPTIONS: ContentVersionStatus[] = [
  "selected",
  "draft",
  "review",
  "scheduled",
  "published",
  "reviewed",
];

function currentMonthKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function getMonthGrid(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const firstDay = new Date(year, monthNumber - 1, 1);
  const start = new Date(year, monthNumber - 1, 1 - firstDay.getDay());
  const lastDay = new Date(year, monthNumber, 0);
  const dayCount = Math.ceil((firstDay.getDay() + lastDay.getDate()) / 7) * 7;
  return Array.from({ length: dayCount }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  });
}

function shiftMonth(value: string, amount: number) {
  const [year, month] = value.split("-").map(Number);
  const date = new Date(year, month - 1 + amount, 1);
  return currentMonthKey(date);
}

export default function ContentCalendarPage() {
  const [month, setMonth] = React.useState(currentMonthKey);
  const [versions, setVersions] = React.useState<ContentCalendarVersion[]>([]);
  const [channels, setChannels] = React.useState<ContentChannel[]>([]);
  const [pillars, setPillars] = React.useState<ContentPillar[]>([]);
  const [q, setQ] = React.useState("");
  const [channelId, setChannelId] = React.useState("");
  const [pillarId, setPillarId] = React.useState("");
  const [status, setStatus] = React.useState<ContentVersionStatus | "">("");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadCalendar = React.useCallback(async () => {
    try {
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
      await browserApi.content.setup(timeZone ? { timeZone } : {});
      const [channelPage, pillarPage, calendar] = await Promise.all([
        browserApi.content.getChannels({ pageSize: 100 }),
        browserApi.content.getPillars({ pageSize: 100 }),
        browserApi.content.getCalendar({
          month,
          ...(timeZone ? { timeZone } : {}),
          ...(q.trim() ? { q: q.trim() } : {}),
          ...(channelId ? { channelId } : {}),
          ...(pillarId ? { pillarId } : {}),
          ...(status ? { status } : {}),
        }),
      ]);
      setChannels(channelPage.channels);
      setPillars(pillarPage.pillars);
      setVersions(calendar.versions);
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load the calendar.");
    } finally {
      setLoading(false);
    }
  }, [channelId, month, pillarId, q, status]);

  React.useEffect(() => {
    let active = true;
    const initialize = async () => {
      setLoading(true);
      try {
        const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
        await browserApi.content.setup(timeZone ? { timeZone } : {});
        const [channelPage, pillarPage, calendar] = await Promise.all([
          browserApi.content.getChannels({ pageSize: 100 }),
          browserApi.content.getPillars({ pageSize: 100 }),
          browserApi.content.getCalendar({
            month,
            ...(timeZone ? { timeZone } : {}),
            ...(q.trim() ? { q: q.trim() } : {}),
            ...(channelId ? { channelId } : {}),
            ...(pillarId ? { pillarId } : {}),
            ...(status ? { status } : {}),
          }),
        ]);
        if (active) {
          setChannels(channelPage.channels);
          setPillars(pillarPage.pillars);
          setVersions(calendar.versions);
          setError(null);
        }
      } catch (loadError) {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "Could not load the calendar.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void initialize();
    return () => {
      active = false;
    };
  }, [channelId, month, pillarId, q, status]);

  const gridDays = getMonthGrid(month);
  const versionsByDay = new Map<string, ContentCalendarVersion[]>();
  for (const version of versions) {
    const dayVersions = versionsByDay.get(version.calendarDate) ?? [];
    dayVersions.push(version);
    versionsByDay.set(version.calendarDate, dayVersions);
  }
  const monthLabel = new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: "numeric",
  }).format(new Date(`${month}-01T12:00:00`));

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Plan with room to adapt
          </p>
          <h1 className="text-3xl font-semibold tracking-tight">Content calendar</h1>
          <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
            Before publication, a version appears on its planned date. After publication, it stays on its actual date.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="icon" aria-label="Previous month" onClick={() => { setLoading(true); setError(null); setMonth((value) => shiftMonth(value, -1)); }}>
            <ChevronLeft aria-hidden="true" className="size-4" />
          </Button>
          <p className="min-w-36 text-center font-medium">{monthLabel}</p>
          <Button type="button" variant="outline" size="icon" aria-label="Next month" onClick={() => { setLoading(true); setError(null); setMonth((value) => shiftMonth(value, 1)); }}>
            <ChevronRight aria-hidden="true" className="size-4" />
          </Button>
        </div>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Find a date</CardTitle>
          <CardDescription>Filter planned and published work by title, channel, pillar, or stage.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(event) => { event.preventDefault(); setLoading(true); setError(null); void loadCalendar(); }}>
            <div className="space-y-2">
              <Label htmlFor="calendar-search">Title</Label>
              <Input id="calendar-search" value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search ideas" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="calendar-channel">Channel</Label>
              <select id="calendar-channel" value={channelId} onChange={(event) => setChannelId(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <option value="">All channels</option>
                {channels.map((channel) => <option key={channel.id} value={channel.id}>{channel.name}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="calendar-pillar">Pillar</Label>
              <select id="calendar-pillar" value={pillarId} onChange={(event) => setPillarId(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <option value="">All pillars</option>
                {pillars.map((pillar) => <option key={pillar.id} value={pillar.id}>{pillar.name}</option>)}
              </select>
            </div>
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1 space-y-2">
                <Label htmlFor="calendar-status">Stage</Label>
                <select id="calendar-status" value={status} onChange={(event) => setStatus(event.target.value as ContentVersionStatus | "")} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <option value="">All stages</option>
                  {STATUS_OPTIONS.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </div>
              <Button type="submit" variant="outline">Apply</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {error && (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-6 text-center">
            <p role="alert" className="text-sm text-destructive">{error}</p>
            <Button type="button" variant="outline" onClick={() => { setLoading(true); setError(null); void loadCalendar(); }}>Try again</Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-3 sm:p-5">
          {loading ? (
            <div className="h-96 animate-pulse rounded-lg bg-muted" aria-busy="true" />
          ) : versions.length === 0 ? (
            <div className="rounded-lg border border-dashed p-10 text-center">
              <h2 className="font-semibold">No dated versions this month</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Add a channel version and choose a planned date to see it here.
              </p>
              <Button asChild variant="link" className="mt-2">
                <Link href="/content/ideas">Open your ideas</Link>
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <div className="min-w-[42rem]">
                <div className="grid grid-cols-7 border-b">
                  {WEEKDAYS.map((day) => (
                    <p key={day} className="px-2 py-3 text-center text-xs font-medium text-muted-foreground">{day}</p>
                  ))}
                </div>
                <div className="grid grid-cols-7">
                  {gridDays.map((day) => {
                    const belongsToMonth = day.slice(0, 7) === month;
                    const dayVersions = versionsByDay.get(day) ?? [];
                    return (
                      <section key={day} aria-label={`${day}, ${dayVersions.length} versions`} className={`min-h-28 border-b border-r p-2 ${belongsToMonth ? "bg-background" : "bg-muted/30 text-muted-foreground"}`}>
                        <time dateTime={day} className="text-xs font-medium">{Number(day.slice(-2))}</time>
                        <ul className="mt-2 space-y-1">
                          {dayVersions.map((version) => (
                            <li key={version.id}>
                              <Link
                                href={`/content/versions/${version.id}`}
                                className="block truncate rounded-md border bg-card px-2 py-1 text-xs text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                title={`${version.idea.title} · ${version.channel.name} · ${version.status}`}
                              >
                                <span className="font-medium">{version.channel.name}</span>
                                <span className="block truncate">{version.idea.title}</span>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </section>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
