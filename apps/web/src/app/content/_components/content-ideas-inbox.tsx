"use client";

import * as React from "react";
import Link from "next/link";
import {
  Archive,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { browserApi } from "@/lib/api/browser";
import type {
  ContentChannel,
  ContentIdea,
  ContentIdeasQuery,
  ContentPillar,
  ContentVersion,
  ContentVersionStatus,
  CreateContentIdeaInput,
} from "@/lib/api/contracts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

interface EvidenceDraft {
  id: number;
  url: string;
  label: string;
}

const INITIAL_FILTERS: ContentIdeasQuery = { pageSize: 25 };
const CONTENT_STATUS_OPTIONS = [
  { value: "selected", label: "Selected" },
  { value: "draft", label: "Draft" },
  { value: "review", label: "Review" },
  { value: "scheduled", label: "Scheduled" },
  { value: "published", label: "Published" },
  { value: "reviewed", label: "Reviewed" },
] as const satisfies ReadonlyArray<{
  value: ContentVersionStatus;
  label: string;
}>;

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

function getBrowserTimeZone(): string | undefined {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
}

function parseContentStatus(value: string): ContentVersionStatus | "" {
  if (
    value === "selected" ||
    value === "draft" ||
    value === "review" ||
    value === "scheduled" ||
    value === "published" ||
    value === "reviewed"
  ) {
    return value;
  }
  return "";
}

function useIsMobile() {
  const [isMobile, setIsMobile] = React.useState(false);

  React.useEffect(() => {
    const query = window.matchMedia("(max-width: 639px)");
    const update = () => setIsMobile(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return isMobile;
}

function countActiveFilters(filters: ContentIdeasQuery): number {
  return [
    filters.q,
    filters.channelId,
    filters.pillarId,
    filters.status,
    filters.from,
    filters.to,
    filters.includeArchived ? "archived" : "",
  ].filter(Boolean).length;
}

function Textarea({
  id,
  value,
  onChange,
  rows = 3,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
}) {
  return (
    <textarea
      id={id}
      rows={rows}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    />
  );
}

export function ContentIdeasInbox() {
  const [ideas, setIdeas] = React.useState<ContentIdea[]>([]);
  const [channels, setChannels] = React.useState<ContentChannel[]>([]);
  const [pillars, setPillars] = React.useState<ContentPillar[]>([]);
  const [nextCursor, setNextCursor] = React.useState<string | null>(null);
  const [searchText, setSearchText] = React.useState("");
  const [channelFilter, setChannelFilter] = React.useState("");
  const [pillarFilter, setPillarFilter] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<
    ContentVersionStatus | ""
  >("");
  const [fromFilter, setFromFilter] = React.useState("");
  const [toFilter, setToFilter] = React.useState("");
  const [activeFilters, setActiveFilters] =
    React.useState<ContentIdeasQuery>(INITIAL_FILTERS);
  const [filtersOpen, setFiltersOpen] = React.useState(false);
  const isMobile = useIsMobile();
  const [isLoading, setIsLoading] = React.useState(true);
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [loadMoreError, setLoadMoreError] = React.useState<string | null>(null);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [brief, setBrief] = React.useState("");
  const [ideaPillarId, setIdeaPillarId] = React.useState("");
  const [evidenceNote, setEvidenceNote] = React.useState("");
  const [evidenceLinks, setEvidenceLinks] = React.useState<EvidenceDraft[]>([]);
  const nextEvidenceId = React.useRef(0);
  const [includeArchived, setIncludeArchived] = React.useState(false);
  const [versionsByIdea, setVersionsByIdea] = React.useState<
    Record<string, ContentVersion[]>
  >({});
  const [versionIdea, setVersionIdea] = React.useState<ContentIdea | null>(null);
  const [usedChannelIds, setUsedChannelIds] = React.useState<string[]>([]);
  const [selectedChannelIds, setSelectedChannelIds] = React.useState<string[]>([]);
  const [versionError, setVersionError] = React.useState<string | null>(null);
  const [isLoadingVersionChoices, setIsLoadingVersionChoices] = React.useState(false);
  const [isCreatingVersions, setIsCreatingVersions] = React.useState(false);
  const [archiveIdea, setArchiveIdea] = React.useState<ContentIdea | null>(null);
  const idempotencyRef = React.useRef<{ signature: string; key: string } | null>(
    null,
  );

  const activeFilterCount = countActiveFilters(activeFilters);
  const hasDraftFilters = Boolean(
    searchText.trim() ||
      channelFilter ||
      pillarFilter ||
      statusFilter ||
      fromFilter ||
      toFilter ||
      includeArchived,
  );

  const loadFirstPage = React.useCallback(
    async (filters: ContentIdeasQuery, initialize = false) => {
      setIsLoading(true);
      setLoadError(null);
      setLoadMoreError(null);
      try {
        if (initialize) {
          const timeZone = getBrowserTimeZone();
          await browserApi.content.setup(timeZone ? { timeZone } : {});
          const [channelPage, pillarPage] = await Promise.all([
            browserApi.content.getChannels({ pageSize: 100 }),
            browserApi.content.getPillars({ pageSize: 100 }),
          ]);
          setChannels(channelPage.channels);
          setPillars(pillarPage.pillars);
        }
        const page = await browserApi.content.getIdeas(filters);
        setIdeas(page.ideas);
        setNextCursor(page.nextCursor);
        setActiveFilters(filters);
      } catch (error) {
        setLoadError(getErrorMessage(error));
      } finally {
        setIsLoading(false);
      }
    },
    [],
  );

  React.useEffect(() => {
    let active = true;
    const initialize = async () => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const timeZone = getBrowserTimeZone();
        await browserApi.content.setup(timeZone ? { timeZone } : {});
        const [channelPage, pillarPage, page] = await Promise.all([
          browserApi.content.getChannels({ pageSize: 100 }),
          browserApi.content.getPillars({ pageSize: 100 }),
          browserApi.content.getIdeas(INITIAL_FILTERS),
        ]);
        if (active) {
          setChannels(channelPage.channels);
          setPillars(pillarPage.pillars);
          setIdeas(page.ideas);
          setNextCursor(page.nextCursor);
          setActiveFilters(INITIAL_FILTERS);
        }
      } catch (error) {
        if (active) setLoadError(getErrorMessage(error));
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void initialize();
    return () => {
      active = false;
    };
  }, []);

  const loadMore = async () => {
    if (!nextCursor) return;
    setIsLoadingMore(true);
    setLoadMoreError(null);
    try {
      const page = await browserApi.content.getIdeas({
        ...activeFilters,
        cursor: nextCursor,
      });
      setIdeas((current) => [...current, ...page.ideas]);
      setNextCursor(page.nextCursor);
    } catch (error) {
      setLoadMoreError(getErrorMessage(error));
    } finally {
      setIsLoadingMore(false);
    }
  };

  const getCurrentFilters = (): ContentIdeasQuery => ({
    pageSize: 25,
    ...(includeArchived ? { includeArchived: true } : {}),
    ...(searchText.trim() ? { q: searchText.trim() } : {}),
    ...(channelFilter ? { channelId: channelFilter } : {}),
    ...(pillarFilter ? { pillarId: pillarFilter } : {}),
    ...(statusFilter ? { status: statusFilter } : {}),
    ...(fromFilter ? { from: fromFilter } : {}),
    ...(toFilter ? { to: toFilter } : {}),
  });

  const syncFilterInputs = React.useCallback((filters: ContentIdeasQuery) => {
    setSearchText(filters.q ?? "");
    setChannelFilter(filters.channelId ?? "");
    setPillarFilter(filters.pillarId ?? "");
    setStatusFilter(filters.status ?? "");
    setFromFilter(filters.from ?? "");
    setToFilter(filters.to ?? "");
    setIncludeArchived(Boolean(filters.includeArchived));
  }, []);

  const openFilters = () => {
    syncFilterInputs(activeFilters);
    setFiltersOpen(true);
  };

  const handleFiltersOpenChange = (open: boolean) => {
    if (!open) syncFilterInputs(activeFilters);
    setFiltersOpen(open);
  };

  const clearFilters = () => {
    syncFilterInputs(INITIAL_FILTERS);
    setFiltersOpen(false);
    void loadFirstPage(INITIAL_FILTERS);
  };

  const applyFilters = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFiltersOpen(false);
    void loadFirstPage(getCurrentFilters());
  };

  const addEvidenceLink = () => {
    nextEvidenceId.current += 1;
    setEvidenceLinks((current) => [
      ...current,
      { id: nextEvidenceId.current, url: "", label: "" },
    ]);
  };

  const updateEvidenceLink = (
    id: number,
    field: "url" | "label",
    value: string,
  ) => {
    setEvidenceLinks((current) =>
      current.map((link) =>
        link.id === id ? { ...link, [field]: value } : link,
      ),
    );
  };

  const createIdea = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setSuccessMessage(null);

    const incompleteLink = evidenceLinks.find(
      (link) => !link.url.trim() && link.label.trim(),
    );
    if (incompleteLink) {
      setFormError("Add a URL or remove the empty evidence link.");
      return;
    }

    const input: CreateContentIdeaInput = {
      title,
      brief,
      ...(ideaPillarId ? { pillarId: ideaPillarId } : {}),
      evidenceNote,
      evidenceLinks: evidenceLinks
        .filter((link) => link.url.trim())
        .map(({ url, label }) => ({ url, label })),
    };

    setIsSaving(true);
    try {
      await browserApi.content.createIdea(input);
      setTitle("");
      setBrief("");
      setIdeaPillarId("");
      setEvidenceNote("");
      setEvidenceLinks([]);
      setSuccessMessage("Your idea was saved to the inbox.");
      syncFilterInputs(INITIAL_FILTERS);
      await loadFirstPage(INITIAL_FILTERS);
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  const retryInitialization = () => {
    void loadFirstPage(getCurrentFilters(), true);
  };

  const openVersionDialog = async (idea: ContentIdea) => {
    setVersionIdea(idea);
    setVersionError(null);
    setSelectedChannelIds([]);
    idempotencyRef.current = null;
    setIsLoadingVersionChoices(true);
    try {
      const page = await browserApi.content.getVersions({
        ideaId: idea.id,
        pageSize: 100,
        includeArchived: true,
      });
      setUsedChannelIds(page.versions.map((version) => version.channelId));
      setVersionsByIdea((current) => ({ ...current, [idea.id]: page.versions }));
    } catch (error) {
      setVersionError(getErrorMessage(error));
    } finally {
      setIsLoadingVersionChoices(false);
    }
  };

  const submitVersions = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!versionIdea || selectedChannelIds.length === 0) return;
    const signature = JSON.stringify({
      ideaId: versionIdea.id,
      channelIds: selectedChannelIds,
    });
    if (idempotencyRef.current?.signature !== signature) {
      idempotencyRef.current = {
        signature,
        key: window.crypto.randomUUID(),
      };
    }
    setIsCreatingVersions(true);
    setVersionError(null);
    try {
      const result = await browserApi.content.createVersions(versionIdea.id, {
        channelIds: selectedChannelIds,
        idempotencyKey: idempotencyRef.current.key,
      });
      setVersionsByIdea((current) => ({
        ...current,
        [versionIdea.id]: [
          ...(current[versionIdea.id] ?? []),
          ...result.versions,
        ],
      }));
      setVersionIdea(null);
      setSelectedChannelIds([]);
    } catch (error) {
      setVersionError(getErrorMessage(error));
    } finally {
      setIsCreatingVersions(false);
    }
  };

  const setIdeaArchiveState = async (idea: ContentIdea, archived: boolean) => {
    setFormError(null);
    try {
      if (archived) await browserApi.content.archiveIdea(idea.id);
      else await browserApi.content.restoreIdea(idea.id);
      setArchiveIdea(null);
      await loadFirstPage(getCurrentFilters());
    } catch (error) {
      setFormError(getErrorMessage(error));
    }
  };

  const filterForm = (
    <form onSubmit={applyFilters} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="content-search">Search ideas</Label>
        <div className="relative">
          <Search
            aria-hidden="true"
            className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="content-search"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            placeholder="Search by title"
            className="pl-9"
          />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="content-channel-filter">Channel</Label>
          <select
            id="content-channel-filter"
            value={channelFilter}
            onChange={(event) => setChannelFilter(event.target.value)}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <option value="">All channels</option>
            {channels.map((channel) => (
              <option key={channel.id} value={channel.id}>
                {channel.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="content-pillar-filter">Pillar</Label>
          <select
            id="content-pillar-filter"
            value={pillarFilter}
            onChange={(event) => setPillarFilter(event.target.value)}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <option value="">All pillars</option>
            {pillars.map((pillar) => (
              <option key={pillar.id} value={pillar.id}>
                {pillar.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="content-status-filter">Version status</Label>
          <select
            id="content-status-filter"
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(parseContentStatus(event.target.value))
            }
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <option value="">All statuses</option>
            {CONTENT_STATUS_OPTIONS.map((status) => (
              <option key={status.value} value={status.value}>
                {status.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="content-date-from">
            Planned or publish date from
          </Label>
          <Input
            id="content-date-from"
            type="date"
            value={fromFilter}
            onChange={(event) => setFromFilter(event.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="content-date-to">Through</Label>
          <Input
            id="content-date-to"
            type="date"
            value={toFilter}
            onChange={(event) => setToFilter(event.target.value)}
          />
        </div>
      </div>
      <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input
            type="checkbox"
            checked={includeArchived}
            onChange={(event) => setIncludeArchived(event.target.checked)}
            className="size-4 rounded border-input accent-primary focus-visible:ring-2 focus-visible:ring-ring"
          />
          Include archived ideas and versions
        </label>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="ghost"
            onClick={clearFilters}
            disabled={!hasDraftFilters}
          >
            Clear filters
          </Button>
          <Button type="submit" className="gap-2">
            <Search aria-hidden="true" />
            Apply filters
          </Button>
        </div>
      </div>
    </form>
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-5 rounded-2xl border bg-card p-5 shadow-sm sm:flex-row sm:items-end sm:p-7">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Your creative workspace
          </p>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Content
          </h1>
          <p className="text-sm leading-6 text-muted-foreground sm:text-base">
            Collect ideas first. Choose where and when to publish when you are
            ready.
          </p>
        </div>
        <div className="rounded-xl bg-muted/60 px-5 py-4 sm:min-w-40">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            In this inbox
          </p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {isLoading ? "…" : ideas.length}
          </p>
          <p className="text-xs text-muted-foreground">
            {ideas.length === 1 ? "idea shown" : "ideas shown"}
          </p>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(19rem,0.7fr)]">
        <section aria-labelledby="idea-inbox-heading" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2
                id="idea-inbox-heading"
                className="text-xl font-semibold tracking-tight"
              >
                Idea inbox
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Keep a useful thought here, even before you choose a channel.
              </p>
            </div>
            <div className="flex items-center gap-2">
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
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-2"
                onClick={openFilters}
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

          {isLoading ? (
            <div
              className="space-y-3"
              aria-busy="true"
              aria-label="Loading content ideas"
            >
              <div className="h-28 animate-pulse rounded-xl border bg-card" />
              <div className="h-28 animate-pulse rounded-xl border bg-card" />
            </div>
          ) : loadError ? (
            <Card>
              <CardContent className="space-y-3 p-6 text-center">
                <p role="alert" className="text-sm text-destructive">
                  Could not load your ideas. {loadError}
                </p>
                <Button type="button" variant="outline" onClick={retryInitialization}>
                  Try again
                </Button>
              </CardContent>
            </Card>
          ) : ideas.length === 0 ? (
            <Card>
              <CardContent className="space-y-2 p-8 text-center sm:p-12">
                <div className="mx-auto flex size-11 items-center justify-center rounded-full bg-muted">
                  <Search aria-hidden="true" className="size-5 text-muted-foreground" />
                </div>
                <h3 className="font-semibold">
                  {activeFilterCount > 0
                    ? "No ideas match these filters"
                    : "Your inbox is ready for its first idea"}
                </h3>
                <p className="mx-auto max-w-md text-sm leading-6 text-muted-foreground">
                  {activeFilterCount > 0
                    ? "Try a different title or date range, or clear the filters."
                    : "Start with a real project, a lesson, or a useful moment you may want to share later."}
                </p>
                {activeFilterCount > 0 && (
                  <Button type="button" variant="ghost" onClick={clearFilters}>
                    Clear filters
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4" aria-live="polite" aria-busy={isLoadingMore}>
              <Card>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
                      <caption className="sr-only">Content ideas</caption>
                      <thead className="bg-muted/50 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        <tr>
                          <th scope="col" className="px-4 py-3">
                            Idea
                          </th>
                          <th scope="col" className="px-4 py-3">
                            Pillar
                          </th>
                          <th scope="col" className="px-4 py-3">
                            Versions
                          </th>
                          <th scope="col" className="px-4 py-3">
                            Saved
                          </th>
                          <th scope="col" className="px-4 py-3 text-right">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y align-top">
                        {ideas.map((idea) => (
                          <IdeaRow
                            key={idea.id}
                            idea={idea}
                            versions={versionsByIdea[idea.id] ?? []}
                            onAddVersions={() => void openVersionDialog(idea)}
                            onArchive={() => setArchiveIdea(idea)}
                            onRestore={() =>
                              void setIdeaArchiveState(idea, false)
                            }
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
              {loadMoreError && (
                <p role="alert" className="text-sm text-destructive">
                  Could not load more ideas. {loadMoreError}
                </p>
              )}
              {nextCursor && (
                <div className="flex justify-center">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void loadMore()}
                    disabled={isLoadingMore}
                  >
                    {isLoadingMore ? "Loading…" : loadMoreError ? "Try again" : "Load more"}
                  </Button>
                </div>
              )}
            </div>
          )}
        </section>

        <aside className="space-y-4">
          <Card>
            <CardHeader className="space-y-1 p-5">
              <CardTitle className="text-lg">Capture an idea</CardTitle>
              <CardDescription>
                Save the thought now. You can shape it into channel drafts later.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-5 pt-0">
              <form onSubmit={createIdea} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="idea-title">Title</Label>
                  <Input
                    id="idea-title"
                    required
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="What might you share?"
                    disabled={isSaving}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="idea-brief">Brief</Label>
                  <Textarea
                    id="idea-brief"
                    value={brief}
                    onChange={setBrief}
                    rows={3}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="idea-pillar">Pillar</Label>
                  <select
                    id="idea-pillar"
                    value={ideaPillarId}
                    onChange={(event) => setIdeaPillarId(event.target.value)}
                    disabled={isSaving}
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="">No pillar</option>
                    {pillars.map((pillar) => (
                      <option key={pillar.id} value={pillar.id}>
                        {pillar.name}
                      </option>
                    ))}
                  </select>
                  {pillars.length === 0 && (
                    <p className="text-xs text-muted-foreground">
                      You can assign a pillar after you create one in Content settings.
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="idea-evidence-note">Evidence note</Label>
                  <Textarea
                    id="idea-evidence-note"
                    value={evidenceNote}
                    onChange={setEvidenceNote}
                    rows={2}
                  />
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Label>Evidence links</Label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={addEvidenceLink}
                      disabled={isSaving}
                      className="gap-1"
                    >
                      <Plus aria-hidden="true" />
                      Add link
                    </Button>
                  </div>
                  {evidenceLinks.map((link, index) => (
                    <div
                      key={link.id}
                      className="space-y-2 rounded-lg border bg-muted/20 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Label htmlFor={`evidence-url-${link.id}`}>
                          Link {index + 1}
                        </Label>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Remove evidence link ${index + 1}`}
                          onClick={() =>
                            setEvidenceLinks((current) =>
                              current.filter((item) => item.id !== link.id),
                            )
                          }
                        >
                          <Trash2 aria-hidden="true" />
                        </Button>
                      </div>
                      <Input
                        id={`evidence-url-${link.id}`}
                        type="url"
                        value={link.url}
                        onChange={(event) =>
                          updateEvidenceLink(link.id, "url", event.target.value)
                        }
                        placeholder="https://example.com"
                      />
                      <Input
                        value={link.label}
                        onChange={(event) =>
                          updateEvidenceLink(link.id, "label", event.target.value)
                        }
                        aria-label={`Label for evidence link ${index + 1}`}
                        placeholder="Optional label"
                      />
                    </div>
                  ))}
                </div>

                {formError && (
                  <p role="alert" className="text-sm text-destructive">
                    {formError}
                  </p>
                )}
                {successMessage && (
                  <p role="status" aria-live="polite" className="text-sm text-primary">
                    {successMessage}
                  </p>
                )}
                <Button
                  type="submit"
                  className="w-full gap-2"
                  disabled={isSaving}
                >
                  <Plus aria-hidden="true" />
                  {isSaving ? "Saving idea…" : "Save idea"}
                </Button>
              </form>
            </CardContent>
          </Card>
          <div className="rounded-xl border bg-muted/40 p-4">
            <p className="text-sm font-medium">A useful starting point</p>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              Keep the idea specific. A project detail, lesson learned, or
              question from your work can become a stronger draft later.
            </p>
          </div>
        </aside>
      </div>

      {isMobile ? (
        <Sheet open={filtersOpen} onOpenChange={handleFiltersOpenChange}>
          <SheetContent
            side="bottom"
            className="max-h-[85dvh] overflow-y-auto p-4 pb-6"
          >
            <SheetHeader className="pr-8 text-left">
              <SheetTitle>Filter ideas</SheetTitle>
              <SheetDescription>
                Narrow the inbox by channel, pillar, stage, or date.
              </SheetDescription>
            </SheetHeader>
            <div className="mt-4">{filterForm}</div>
          </SheetContent>
        </Sheet>
      ) : (
        <Dialog open={filtersOpen} onOpenChange={handleFiltersOpenChange}>
          <DialogContent className="max-w-2xl">
            <DialogHeader className="pr-8">
              <DialogTitle>Filter ideas</DialogTitle>
              <DialogDescription>
                Narrow the inbox by channel, pillar, stage, or date.
              </DialogDescription>
            </DialogHeader>
            {filterForm}
          </DialogContent>
        </Dialog>
      )}

      <Dialog
        open={versionIdea !== null}
        onOpenChange={(open) => {
          if (!open && !isCreatingVersions) setVersionIdea(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add channel versions</DialogTitle>
            <DialogDescription>
              Choose where to adapt “{versionIdea?.title}”. Each channel gets its own draft and workflow.
            </DialogDescription>
          </DialogHeader>
          {isLoadingVersionChoices ? (
            <p className="py-4 text-sm text-muted-foreground">Loading your channels…</p>
          ) : channels.filter((channel) => !usedChannelIds.includes(channel.id)).length > 0 ? (
            <form onSubmit={submitVersions} className="space-y-4">
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium">Available channels</legend>
                <ul className="max-h-64 space-y-2 overflow-y-auto rounded-lg border p-3">
                  {channels
                    .filter((channel) => !usedChannelIds.includes(channel.id))
                    .map((channel) => (
                      <li key={channel.id}>
                        <label className="flex cursor-pointer items-start gap-3 rounded-md p-2 hover:bg-muted/50">
                          <input
                            type="checkbox"
                            checked={selectedChannelIds.includes(channel.id)}
                            onChange={(event) => {
                              setSelectedChannelIds((current) =>
                                event.target.checked
                                  ? [...current, channel.id]
                                  : current.filter((id) => id !== channel.id),
                              );
                              idempotencyRef.current = null;
                            }}
                            className="mt-0.5 size-4 rounded border-input accent-primary focus-visible:ring-2 focus-visible:ring-ring"
                          />
                          <span className="text-sm font-medium">{channel.name}</span>
                        </label>
                      </li>
                    ))}
                </ul>
              </fieldset>
              {versionError && (
                <p role="alert" className="text-sm text-destructive">
                  {versionError}
                </p>
              )}
              <DialogFooter>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setVersionIdea(null)}
                  disabled={isCreatingVersions}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isCreatingVersions || selectedChannelIds.length === 0}
                >
                  {isCreatingVersions ? "Creating…" : "Create versions"}
                </Button>
              </DialogFooter>
            </form>
          ) : (
            <div className="space-y-3 rounded-lg border border-dashed p-5 text-center">
              <p className="text-sm text-muted-foreground">
                {channels.length === 0
                  ? "Add a channel before creating a version."
                  : "This idea already has a version for every active channel."}
              </p>
              <Button asChild variant="outline">
                <Link href="/content/settings">Open Content settings</Link>
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={archiveIdea !== null && !includeArchived}
        onOpenChange={(open) => {
          if (!open) setArchiveIdea(null);
        }}
        title={`Archive “${archiveIdea?.title ?? "this idea"}”?`}
        description="The idea and its versions will leave active views and weekly progress. You can restore them later."
        confirmLabel="Archive idea"
        onConfirm={() => {
          if (archiveIdea) void setIdeaArchiveState(archiveIdea, true);
        }}
      />
    </div>
  );
}

function IdeaRow({
  idea,
  versions,
  onAddVersions,
  onArchive,
  onRestore,
}: {
  idea: ContentIdea;
  versions: ContentVersion[];
  onAddVersions: () => void;
  onArchive: () => void;
  onRestore: () => void;
}) {
  return (
    <tr className="transition-colors hover:bg-muted/30">
      <th
        scope="row"
        className="max-w-md px-4 py-4 text-left align-top font-normal"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-base font-semibold leading-6">
            {idea.title}
          </span>
          {idea.archivedAt && (
            <span className="rounded-full border bg-muted/40 px-2.5 py-1 text-xs text-muted-foreground">
              Archived
            </span>
          )}
        </div>
        {idea.brief && (
          <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
            {idea.brief}
          </p>
        )}
        {idea.evidenceNote && (
          <p className="mt-2 rounded-md bg-muted/40 px-3 py-2 text-sm leading-6">
            {idea.evidenceNote}
          </p>
        )}
        {idea.evidenceLinks.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
            {idea.evidenceLinks.map((link) => (
              <li key={link.id} className="max-w-full">
                <a
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex max-w-full items-center text-xs font-medium underline-offset-4 hover:underline"
                >
                  <span className="truncate">{link.label || link.url}</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </th>
      <td className="px-4 py-4 align-top">
        {idea.pillar ? (
          <span className="inline-flex rounded-full border bg-muted/40 px-2.5 py-1 text-xs text-muted-foreground">
            {idea.pillar.name}
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </td>
      <td className="px-4 py-4 align-top">
        {versions.length > 0 ? (
          <ul className="space-y-2">
            {versions.map((version) => (
              <li key={version.id}>
                <span className="block text-sm">
                  {version.channel.name}
                  <span className="text-muted-foreground">
                    {" "}
                    · {version.status}
                  </span>
                </span>
                {!version.archivedAt ? (
                  <Link
                    href={`/content/versions/${version.id}`}
                    className="text-xs font-medium underline-offset-4 hover:underline"
                  >
                    Edit draft
                  </Link>
                ) : (
                  <span className="text-xs text-muted-foreground">
                    Archived
                  </span>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <span className="text-sm text-muted-foreground">No versions yet</span>
        )}
      </td>
      <td className="whitespace-nowrap px-4 py-4 align-top text-sm text-muted-foreground">
        {new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
          new Date(idea.createdAt),
        )}
      </td>
      <td className="px-4 py-4 align-top">
        <div className="flex flex-col items-end gap-1.5">
          {!idea.archivedAt ? (
            <>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="gap-2 whitespace-nowrap"
                onClick={onAddVersions}
              >
                <Plus aria-hidden="true" className="size-4" />
                Add channel versions
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="gap-2"
                onClick={onArchive}
              >
                <Archive aria-hidden="true" className="size-4" />
                Archive
              </Button>
            </>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="gap-2 whitespace-nowrap"
              onClick={onRestore}
            >
              <RotateCcw aria-hidden="true" className="size-4" />
              Restore idea
            </Button>
          )}
        </div>
      </td>
    </tr>
  );
}
