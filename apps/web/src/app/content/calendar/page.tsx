"use client";

import * as React from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  SlidersHorizontal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { browserApi } from "@/lib/api/browser";
import type {
  ContentCalendarVersion,
  ContentChannel,
  ContentPillar,
  ContentVersionsQuery,
  ContentVersionStatus,
} from "@/lib/api/contracts";
import { ContentCalendarQuickAddDialog } from "../_components/content-calendar-quick-add-dialog";
import { ContentCalendarSkeleton } from "../_components/content-calendar-skeleton";
import { ContentFilters } from "../_components/content-idea-filters";
import {
  countActiveFilters,
  formatContentDateLabel,
  getBrowserTimeZone,
} from "../_components/content-idea-utils";
import { STAGES } from "../_components/version-editor-utils";
import {
  ContentSearchInput,
  useContentSearch,
  withSearchQuery,
} from "../_components/content-search";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const INITIAL_CALENDAR_FILTERS: ContentVersionsQuery = {};
const MAX_CELL_VERSIONS = 2;
const STAGE_LABELS = Object.fromEntries(
  STAGES.map((stage) => [stage.value, stage.label]),
) as Record<ContentVersionStatus, string>;
const STAGE_BADGE_STYLES: Record<ContentVersionStatus, string> = {
  selected:
    "border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200",
  draft:
    "border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300",
  review:
    "border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-300",
  scheduled:
    "border-violet-300 bg-violet-50 text-violet-700 dark:border-violet-800 dark:bg-violet-950 dark:text-violet-300",
  published:
    "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  analyzed:
    "border-teal-300 bg-teal-50 text-teal-700 dark:border-teal-800 dark:bg-teal-950 dark:text-teal-300",
};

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
  const [activeFilters, setActiveFilters] =
    React.useState<ContentVersionsQuery>(INITIAL_CALENDAR_FILTERS);
  const [filtersOpen, setFiltersOpen] = React.useState(false);
  const [quickAddDate, setQuickAddDate] = React.useState<string | null>(null);
  const [versionsDialogDate, setVersionsDialogDate] = React.useState<
    string | null
  >(null);
  const [refreshKey, setRefreshKey] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const activeFilterCount = countActiveFilters(activeFilters);

  const search = useContentSearch({
    filters: activeFilters,
    onBeforeSearch: () => {
      setLoading(true);
      setError(null);
    },
    onSearch: (filters) => {
      setActiveFilters(filters);
    },
  });

  React.useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const timeZone = getBrowserTimeZone();
        await browserApi.content.setup(timeZone ? { timeZone } : {});
        const [channelPage, pillarPage, calendar] = await Promise.all([
          browserApi.content.getChannels({ pageSize: 100 }),
          browserApi.content.getPillars({ pageSize: 100 }),
          browserApi.content.getCalendar({
            month,
            ...(timeZone ? { timeZone } : {}),
            ...(activeFilters.q ? { q: activeFilters.q } : {}),
            ...(activeFilters.channelId
              ? { channelId: activeFilters.channelId }
              : {}),
            ...(activeFilters.pillarId
              ? { pillarId: activeFilters.pillarId }
              : {}),
            ...(activeFilters.status ? { status: activeFilters.status } : {}),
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
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load the calendar.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [activeFilters, month, refreshKey]);

  const changeMonth = (amount: number) => {
    setLoading(true);
    setError(null);
    setMonth((value) => shiftMonth(value, amount));
  };

  const applyFilters = (filters: ContentVersionsQuery) => {
    search.cancelPending();
    setFiltersOpen(false);
    setLoading(true);
    setError(null);
    setActiveFilters(withSearchQuery(filters, search.searchText));
  };

  const clearFilters = () => {
    search.cancelPending();
    search.resetSearch();
    setFiltersOpen(false);
    setLoading(true);
    setError(null);
    setActiveFilters(INITIAL_CALENDAR_FILTERS);
  };

  const retry = () => {
    setLoading(true);
    setError(null);
    setActiveFilters(withSearchQuery(activeFilters, search.searchText));
  };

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
  const browserTimeZone = getBrowserTimeZone();
  const todayDateKey = new Date().toLocaleDateString("en-CA");
  const dialogDayVersions = versionsDialogDate
    ? (versionsByDay.get(versionsDialogDate) ?? [])
    : [];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Plan with room to adapt
          </p>
          <h1 className="text-3xl font-semibold tracking-tight">
            Content calendar
          </h1>
          <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
            Before publication, a version appears on its planned date. After
            publication, it stays on its actual date.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Previous month"
            onClick={() => changeMonth(-1)}
          >
            <ChevronLeft aria-hidden="true" className="size-4" />
          </Button>
          <p className="min-w-36 text-center font-medium">{monthLabel}</p>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Next month"
            onClick={() => changeMonth(1)}
          >
            <ChevronRight aria-hidden="true" className="size-4" />
          </Button>
        </div>
      </header>

      <section aria-labelledby="calendar-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2
              id="calendar-heading"
              className="text-xl font-semibold tracking-tight"
            >
              Month view
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {loading
                ? "Loading calendar…"
                : `${versions.length} ${versions.length === 1 ? "version" : "versions"} shown`}
            </p>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
            {activeFilterCount > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={clearFilters}
              >
                Clear filters
              </Button>
            )}
            <ContentSearchInput
              value={search.searchText}
              onChange={search.setSearchText}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-2"
              onClick={() => setFiltersOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={filtersOpen}
            >
              <SlidersHorizontal aria-hidden="true" className="size-4" />
              Filters
              {activeFilterCount > 0 && (
                <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground">
                  {activeFilterCount}
                </span>
              )}
            </Button>
          </div>
        </div>

        {error && (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 p-6 text-center">
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
              <Button type="button" variant="outline" onClick={retry}>
                Try again
              </Button>
            </CardContent>
          </Card>
        )}

        {loading ? (
          <ContentCalendarSkeleton month={month} days={gridDays} />
        ) : (
          <Card>
            <CardContent className="p-3 sm:p-5">
              {versions.length === 0 ? (
                <div className="rounded-lg border border-dashed p-10 text-center">
                  <h2 className="font-semibold">
                    No dated versions this month
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Add a channel version and choose a planned date to see it
                    here.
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
                        <p
                          key={day}
                          className="px-2 py-3 text-center text-xs font-medium text-muted-foreground"
                        >
                          {day}
                        </p>
                      ))}
                    </div>
                    <div className="grid grid-cols-7">
                      {gridDays.map((day) => {
                        const belongsToMonth = day.slice(0, 7) === month;
                        const canAddIdea = belongsToMonth && day >= todayDateKey;
                        const dayVersions = versionsByDay.get(day) ?? [];
                        const visibleVersions = dayVersions.slice(
                          0,
                          MAX_CELL_VERSIONS,
                        );
                        const hiddenVersionCount =
                          dayVersions.length - visibleVersions.length;
                        return (
                          <section
                            key={day}
                            aria-label={`${day}, ${dayVersions.length} versions`}
                            className={`min-h-28 border-b border-r p-2 ${belongsToMonth ? "bg-background" : "bg-muted/30 text-muted-foreground"}`}
                          >
                            <div className="flex items-start justify-between gap-1">
                              <time
                                dateTime={day}
                                className="text-xs font-medium"
                              >
                                {Number(day.slice(-2))}
                              </time>
                              {canAddIdea && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Add idea for ${formatContentDateLabel(day)}`}
                                  className="-my-1 -mr-1 size-6 text-muted-foreground hover:text-foreground [&_svg]:size-3.5"
                                  onClick={() => setQuickAddDate(day)}
                                >
                                  <Plus aria-hidden="true" />
                                </Button>
                              )}
                            </div>
                            <ul className="mt-2 space-y-1">
                              {visibleVersions.map((version) => {
                                const stageLabel = STAGE_LABELS[version.status];
                                return (
                                  <li key={version.id}>
                                    <Link
                                      href={`/content/versions/${version.id}`}
                                      className="block rounded-md border bg-card px-2 py-1 text-xs text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                      title={`${version.idea.title} · ${version.channel.name} · ${stageLabel}`}
                                    >
                                      <span className="flex items-center justify-between gap-2">
                                        <span className="truncate font-medium">
                                          {version.channel.name}
                                        </span>
                                        <span
                                          className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[10px] font-medium leading-none ${STAGE_BADGE_STYLES[version.status]}`}
                                        >
                                          {stageLabel}
                                        </span>
                                      </span>
                                      <span className="mt-1 block truncate">
                                        {version.idea.title}
                                      </span>
                                    </Link>
                                  </li>
                                );
                              })}
                            </ul>
                            {hiddenVersionCount > 0 && (
                              <button
                                type="button"
                                onClick={() => setVersionsDialogDate(day)}
                                aria-label={`Show all ${dayVersions.length} versions for ${formatContentDateLabel(day)}`}
                                className="mt-1 w-full rounded-md px-1 py-0.5 text-left text-[11px] font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              >
                                +{hiddenVersionCount} more
                              </button>
                            )}
                          </section>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {quickAddDate && (
          <ContentCalendarQuickAddDialog
            date={quickAddDate}
            channels={channels}
            {...(browserTimeZone ? { timeZone: browserTimeZone } : {})}
            onOpenChange={(open) => {
              if (!open) setQuickAddDate(null);
            }}
            onCreated={() => setRefreshKey((current) => current + 1)}
          />
        )}

        {versionsDialogDate && (
          <Dialog
            open
            onOpenChange={(open) => {
              if (!open) setVersionsDialogDate(null);
            }}
          >
            <DialogContent className="max-w-lg">
              <DialogHeader className="pr-8">
                <DialogTitle>
                  {formatContentDateLabel(versionsDialogDate)}
                </DialogTitle>
                <DialogDescription>
                  {dialogDayVersions.length}{" "}
                  {dialogDayVersions.length === 1 ? "version" : "versions"} on
                  this day.
                </DialogDescription>
              </DialogHeader>
              <ul className="max-h-80 space-y-2 overflow-y-auto pr-1">
                {dialogDayVersions.map((version) => {
                  const stageLabel = STAGE_LABELS[version.status];
                  return (
                    <li key={version.id}>
                      <Link
                        href={`/content/versions/${version.id}`}
                        onClick={() => setVersionsDialogDate(null)}
                        className="block rounded-md border bg-card px-3 py-2 text-sm text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        title={`${version.idea.title} · ${version.channel.name} · ${stageLabel}`}
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate font-medium">
                            {version.channel.name}
                          </span>
                          <span
                            className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[10px] font-medium leading-none ${STAGE_BADGE_STYLES[version.status]}`}
                          >
                            {stageLabel}
                          </span>
                        </span>
                        <span className="mt-1 block truncate text-xs text-muted-foreground">
                          {version.idea.title}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </DialogContent>
          </Dialog>
        )}

        <ContentFilters
          open={filtersOpen}
          onOpenChange={setFiltersOpen}
          filters={activeFilters}
          channels={channels}
          pillars={pillars}
          title="Filter calendar"
          description="Narrow the calendar by channel, pillar, or stage."
          hasSearchFilter={Boolean(search.searchText.trim())}
          statusLabel="Stage"
          showDateRange={false}
          showIncludeArchived={false}
          onApply={applyFilters}
          onClear={clearFilters}
        />
      </section>
    </div>
  );
}
