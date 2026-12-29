"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { browserApi } from "@/lib/api/browser";
import type {
  ContentChannel,
  ContentPillar,
  ContentVersion,
  ContentVersionsQuery,
  ContentVersionStatus,
} from "@/lib/api/contracts";
import { ContentFilters } from "../_components/content-idea-filters";
import { countActiveFilters } from "../_components/content-idea-utils";
import {
  ContentSearchInput,
  useContentSearch,
  withSearchQuery,
} from "../_components/content-search";

const STAGES: Array<{ value: ContentVersionStatus; label: string }> = [
  { value: "selected", label: "Selected" },
  { value: "draft", label: "Draft" },
  { value: "review", label: "Review" },
  { value: "scheduled", label: "Scheduled" },
  { value: "published", label: "Published" },
  { value: "analyzed", label: "Analyzed" },
];

const INITIAL_BOARD_FILTERS: ContentVersionsQuery = { pageSize: 100 };

function getTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
}

function hasStageVersions(
  versions: ContentVersion[],
  status: ContentVersionStatus,
) {
  return versions.some((version) => version.status === status);
}

function pickActiveStage(
  current: ContentVersionStatus,
  versions: ContentVersion[],
) {
  if (hasStageVersions(versions, current)) return current;
  return (
    STAGES.find((stage) => hasStageVersions(versions, stage.value))?.value ??
    current
  );
}

function VersionCard({
  version,
  onRestore,
}: {
  version: ContentVersion;
  onRestore: () => void;
}) {
  const isOverdue =
    version.status === "scheduled" &&
    version.plannedDate !== null &&
    version.plannedDate < new Date().toLocaleDateString("en-CA");
  return (
    <Card className="h-full">
      <CardContent className="flex h-full flex-col gap-3 p-4">
        <div className="min-w-0 space-y-1">
          <div className="flex items-start justify-between gap-2">
            <p className="font-medium leading-5">{version.idea.title}</p>
            {version.archivedAt && (
              <span className="shrink-0 rounded-full border bg-muted/40 px-2 py-0.5 text-xs text-muted-foreground">
                Archived
              </span>
            )}
          </div>
          <p className="text-sm text-muted-foreground">{version.channel.name}</p>
        </div>
        <div className="mt-auto space-y-3">
          {version.plannedDate && (
            <p
              className={`text-sm ${isOverdue ? "font-medium text-destructive" : "text-muted-foreground"}`}
            >
              {isOverdue ? "Overdue · " : "Planned · "}
              {new Intl.DateTimeFormat(undefined, {
                month: "short",
                day: "numeric",
              }).format(new Date(`${version.plannedDate}T12:00:00`))}
            </p>
          )}
          {version.archivedAt ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full"
              onClick={onRestore}
            >
              Restore version
            </Button>
          ) : (
            <Button
              asChild
              variant="outline"
              size="sm"
              className="w-full justify-between"
            >
              <Link href={`/content/versions/${version.id}`}>
                Open version
                <ArrowUpRight aria-hidden="true" className="size-4" />
              </Link>
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default function ContentBoardPage() {
  const [versions, setVersions] = React.useState<ContentVersion[]>([]);
  const [channels, setChannels] = React.useState<ContentChannel[]>([]);
  const [pillars, setPillars] = React.useState<ContentPillar[]>([]);
  const [filtersOpen, setFiltersOpen] = React.useState(false);
  const [activeStage, setActiveStage] =
    React.useState<ContentVersionStatus>("selected");
  const [activeFilters, setActiveFilters] =
    React.useState<ContentVersionsQuery>(INITIAL_BOARD_FILTERS);
  const [cursor, setCursor] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const activeFilterCount = countActiveFilters(activeFilters);

  const stageCounts = React.useMemo(() => {
    const counts: Record<ContentVersionStatus, number> = {
      selected: 0,
      draft: 0,
      review: 0,
      scheduled: 0,
      published: 0,
      analyzed: 0,
    };
    for (const version of versions) {
      counts[version.status] += 1;
    }
    return counts;
  }, [versions]);

  const visibleVersions = React.useMemo(
    () => versions.filter((version) => version.status === activeStage),
    [versions, activeStage],
  );

  const loadBoard = React.useCallback(
    async (filters: ContentVersionsQuery = INITIAL_BOARD_FILTERS) => {
      try {
        const timeZone = getTimeZone();
        const [, channelPage, pillarPage, page] = await Promise.all([
          browserApi.content.setup(timeZone ? { timeZone } : {}),
          browserApi.content.getChannels({ pageSize: 100 }),
          browserApi.content.getPillars({ pageSize: 100 }),
          browserApi.content.getVersions({ pageSize: 100, ...filters }),
        ]);
        setChannels(channelPage.channels);
        setPillars(pillarPage.pillars);
        setVersions(page.versions);
        setActiveStage((current) => pickActiveStage(current, page.versions));
        setCursor(page.nextCursor);
        setActiveFilters(filters);
        setError(null);
      } catch (loadError) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Could not load the board.",
        );
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const search = useContentSearch({
    filters: activeFilters,
    onBeforeSearch: () => {
      setLoading(true);
      setError(null);
    },
    onSearch: (filters) => {
      void loadBoard(filters);
    },
  });

  React.useEffect(() => {
    let active = true;
    const initialize = async () => {
      try {
        const timeZone = getTimeZone();
        const [, channelPage, pillarPage, page] = await Promise.all([
          browserApi.content.setup(timeZone ? { timeZone } : {}),
          browserApi.content.getChannels({ pageSize: 100 }),
          browserApi.content.getPillars({ pageSize: 100 }),
          browserApi.content.getVersions({ pageSize: 100 }),
        ]);
        if (active) {
          setChannels(channelPage.channels);
          setPillars(pillarPage.pillars);
          setVersions(page.versions);
          setActiveStage((current) => pickActiveStage(current, page.versions));
          setCursor(page.nextCursor);
          setActiveFilters(INITIAL_BOARD_FILTERS);
          setError(null);
        }
      } catch (loadError) {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load the board.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void initialize();
    return () => {
      active = false;
    };
  }, []);

  const applyFilters = (filters: ContentVersionsQuery) => {
    search.cancelPending();
    setFiltersOpen(false);
    setLoading(true);
    setError(null);
    void loadBoard(withSearchQuery(filters, search.searchText));
  };

  const clearFilters = () => {
    search.cancelPending();
    search.resetSearch();
    setFiltersOpen(false);
    setLoading(true);
    setError(null);
    void loadBoard(INITIAL_BOARD_FILTERS);
  };

  const loadMore = async () => {
    if (!cursor) return;
    setLoadingMore(true);
    try {
      const page = await browserApi.content.getVersions({
        ...activeFilters,
        pageSize: 100,
        cursor,
      });
      setVersions((current) => [...current, ...page.versions]);
      setCursor(page.nextCursor);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Could not load more versions.",
      );
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          The work in motion
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">Content board</h1>
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
          See each channel version at its own stage. Move work forward when it
          is ready.
        </p>
      </header>

      <section aria-labelledby="board-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2
              id="board-heading"
              className="text-xl font-semibold tracking-tight"
            >
              Channel versions
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {loading
                ? "Loading versions…"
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
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setLoading(true);
                  setError(null);
                  void loadBoard(
                    withSearchQuery(activeFilters, search.searchText),
                  );
                }}
              >
                Try again
              </Button>
            </CardContent>
          </Card>
        )}

        {loading ? (
          <div className="space-y-4" aria-busy="true">
            <div className="h-11 animate-pulse rounded-lg border bg-muted/40" />
            <div className="grid gap-3 md:grid-cols-2">
              {STAGES.slice(0, 4).map((stage) => (
                <div
                  key={stage.value}
                  className="h-36 animate-pulse rounded-xl border bg-card"
                />
              ))}
            </div>
          </div>
        ) : (
          <Tabs
            value={activeStage}
            onValueChange={(value) =>
              setActiveStage(value as ContentVersionStatus)
            }
          >
            <TabsList
              aria-label="Stages"
              className="flex h-auto w-full items-center justify-start gap-1 overflow-x-auto bg-muted/60 p-1"
            >
              {STAGES.map((stage) => (
                <TabsTrigger
                  key={stage.value}
                  value={stage.value}
                  className="flex-none gap-2 sm:flex-1"
                >
                  {stage.label}
                  <span className="rounded-full bg-muted px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-muted-foreground">
                    {stageCounts[stage.value]}
                  </span>
                </TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value={activeStage} className="mt-4">
              {visibleVersions.length === 0 ? (
                <div className="rounded-xl border border-dashed bg-muted/20 p-10 text-center text-sm text-muted-foreground">
                  {versions.length === 0
                    ? activeFilterCount > 0
                      ? "No versions match your search or filters."
                      : "No versions yet. Add an idea and create a version to see it here."
                    : "No versions in this stage."}
                </div>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {visibleVersions.map((version) => (
                    <VersionCard
                      key={version.id}
                      version={version}
                      onRestore={() => {
                        void browserApi.content
                          .restoreVersion(version.id)
                          .then(() => {
                            void loadBoard(activeFilters);
                          })
                          .catch((restoreError: unknown) => {
                            setError(
                              restoreError instanceof Error
                                ? restoreError.message
                                : "Could not restore the version.",
                            );
                          });
                      }}
                    />
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        )}

        {cursor && !loading && (
          <div className="flex justify-center">
            <Button
              type="button"
              variant="outline"
              onClick={() => void loadMore()}
              disabled={loadingMore}
            >
              {loadingMore ? "Loading…" : "Load more versions"}
            </Button>
          </div>
        )}

        <ContentFilters
          open={filtersOpen}
          onOpenChange={setFiltersOpen}
          filters={activeFilters}
          channels={channels}
          pillars={pillars}
          title="Filter board"
          description="Narrow the board by channel or pillar."
          hasSearchFilter={Boolean(search.searchText.trim())}
          includeArchivedLabel="Include archived versions and ideas"
          showDateRange={false}
          showStatus={false}
          pageSize={100}
          onApply={applyFilters}
          onClear={clearFilters}
        />
      </section>
    </div>
  );
}
