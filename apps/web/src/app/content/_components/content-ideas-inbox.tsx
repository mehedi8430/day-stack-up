"use client";

import * as React from "react";
import { SlidersHorizontal } from "lucide-react";
import { browserApi } from "@/lib/api/browser";
import type {
  ContentChannel,
  ContentIdea,
  ContentIdeasQuery,
  ContentPillar,
  ContentVersion,
} from "@/lib/api/contracts";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ContentIdeaComposer } from "./content-idea-composer";
import { ContentIdeaFilters } from "./content-idea-filters";
import { ContentIdeaVersionDialog } from "./content-idea-version-dialog";
import { ContentIdeasList } from "./content-ideas-list";
import {
  getBrowserTimeZone,
  getErrorMessage,
  INITIAL_IDEA_FILTERS,
  countActiveFilters,
} from "./content-idea-utils";

export function ContentIdeasInbox() {
  const [ideas, setIdeas] = React.useState<ContentIdea[]>([]);
  const [channels, setChannels] = React.useState<ContentChannel[]>([]);
  const [pillars, setPillars] = React.useState<ContentPillar[]>([]);
  const [nextCursor, setNextCursor] = React.useState<string | null>(null);
  const [activeFilters, setActiveFilters] =
    React.useState<ContentIdeasQuery>(INITIAL_IDEA_FILTERS);
  const [filtersOpen, setFiltersOpen] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [loadMoreError, setLoadMoreError] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [versionsByIdea, setVersionsByIdea] = React.useState<
    Record<string, ContentVersion[]>
  >({});
  const [versionIdea, setVersionIdea] = React.useState<ContentIdea | null>(
    null,
  );
  const [usedChannelIds, setUsedChannelIds] = React.useState<string[]>([]);
  const [selectedChannelIds, setSelectedChannelIds] = React.useState<string[]>(
    [],
  );
  const [versionError, setVersionError] = React.useState<string | null>(null);
  const [isLoadingVersionChoices, setIsLoadingVersionChoices] =
    React.useState(false);
  const [isCreatingVersions, setIsCreatingVersions] = React.useState(false);
  const [archiveIdea, setArchiveIdea] = React.useState<ContentIdea | null>(
    null,
  );
  const idempotencyRef = React.useRef<{
    signature: string;
    key: string;
  } | null>(null);

  const activeFilterCount = countActiveFilters(activeFilters);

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
          browserApi.content.getIdeas(INITIAL_IDEA_FILTERS),
        ]);
        if (active) {
          setChannels(channelPage.channels);
          setPillars(pillarPage.pillars);
          setIdeas(page.ideas);
          setNextCursor(page.nextCursor);
          setActiveFilters(INITIAL_IDEA_FILTERS);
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

  const clearFilters = () => {
    setFiltersOpen(false);
    void loadFirstPage(INITIAL_IDEA_FILTERS);
  };

  const applyFilters = (filters: ContentIdeasQuery) => {
    setFiltersOpen(false);
    void loadFirstPage(filters);
  };

  const resetInbox = () => loadFirstPage(INITIAL_IDEA_FILTERS);

  const retryInitialization = () => {
    void loadFirstPage(activeFilters, true);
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
      setVersionsByIdea((current) => ({
        ...current,
        [idea.id]: page.versions,
      }));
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

  const toggleVersionChannel = (channelId: string, checked: boolean) => {
    setSelectedChannelIds((current) =>
      checked
        ? [...current, channelId]
        : current.filter((id) => id !== channelId),
    );
    idempotencyRef.current = null;
  };

  const setIdeaArchiveState = async (idea: ContentIdea, archived: boolean) => {
    setActionError(null);
    try {
      if (archived) await browserApi.content.archiveIdea(idea.id);
      else await browserApi.content.restoreIdea(idea.id);
      setArchiveIdea(null);
      await loadFirstPage(activeFilters);
    } catch (error) {
      setActionError(getErrorMessage(error));
    }
  };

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

          <ContentIdeasList
            ideas={ideas}
            versionsByIdea={versionsByIdea}
            isLoading={isLoading}
            loadError={loadError}
            isLoadingMore={isLoadingMore}
            loadMoreError={loadMoreError}
            nextCursor={nextCursor}
            activeFilterCount={activeFilterCount}
            onRetry={retryInitialization}
            onClearFilters={clearFilters}
            onLoadMore={() => void loadMore()}
            onAddVersions={(idea) => void openVersionDialog(idea)}
            onArchive={setArchiveIdea}
            onRestore={(idea) => void setIdeaArchiveState(idea, false)}
          />
        </section>

        <aside className="space-y-4">
          <ContentIdeaComposer
            pillars={pillars}
            onCreated={resetInbox}
            error={actionError}
          />
        </aside>
      </div>

      <ContentIdeaFilters
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        filters={activeFilters}
        channels={channels}
        pillars={pillars}
        onApply={applyFilters}
        onClear={clearFilters}
      />

      <ContentIdeaVersionDialog
        idea={versionIdea}
        channels={channels}
        usedChannelIds={usedChannelIds}
        selectedChannelIds={selectedChannelIds}
        isLoadingChoices={isLoadingVersionChoices}
        error={versionError}
        isCreating={isCreatingVersions}
        onOpenChange={(open) => {
          if (!open) setVersionIdea(null);
        }}
        onToggleChannel={toggleVersionChannel}
        onSubmit={submitVersions}
      />

      <ConfirmDialog
        open={archiveIdea !== null && !activeFilters.includeArchived}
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
