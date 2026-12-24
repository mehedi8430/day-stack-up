"use client";

import { Plus, Search } from "lucide-react";
import type { ContentIdea, ContentVersion } from "@/lib/api/contracts";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ContentIdeaRow } from "./content-idea-row";

interface ContentIdeasListProps {
  ideas: ContentIdea[];
  versionsByIdea: Record<string, ContentVersion[]>;
  isLoading: boolean;
  loadError: string | null;
  isLoadingMore: boolean;
  loadMoreError: string | null;
  nextCursor: string | null;
  activeFilterCount: number;
  onRetry: () => void;
  onClearFilters: () => void;
  onCapture: () => void;
  onLoadMore: () => void;
  onEdit: (idea: ContentIdea) => void;
  onAddVersions: (idea: ContentIdea) => void;
  onArchive: (idea: ContentIdea) => void;
  onRestore: (idea: ContentIdea) => void;
}

export function ContentIdeasList({
  ideas,
  versionsByIdea,
  isLoading,
  loadError,
  isLoadingMore,
  loadMoreError,
  nextCursor,
  activeFilterCount,
  onRetry,
  onClearFilters,
  onCapture,
  onLoadMore,
  onEdit,
  onAddVersions,
  onArchive,
  onRestore,
}: ContentIdeasListProps) {
  if (isLoading) {
    return (
      <Card aria-busy="true">
        <p className="sr-only" role="status">
          Loading content ideas
        </p>
        <CardContent className="p-0" aria-hidden="true">
          <div className="border-b bg-muted/50 px-4 py-3">
            <Skeleton className="h-3 w-32" />
          </div>
          <div className="divide-y">
            {Array.from({ length: 3 }, (_, index) => (
              <div
                key={index}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-5 w-2/5" />
                  <Skeleton className="h-4 w-3/4" />
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Skeleton className="h-6 w-20 rounded-full" />
                  <Skeleton className="h-9 w-36 rounded-md" />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (loadError) {
    return (
      <Card>
        <CardContent className="space-y-3 p-6 text-center">
          <p role="alert" className="text-sm text-destructive">
            Could not load your ideas. {loadError}
          </p>
          <Button type="button" variant="outline" onClick={onRetry}>
            Try again
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (ideas.length === 0) {
    return (
      <Card>
        <CardContent className="space-y-2 p-8 text-center sm:p-12">
          <div className="mx-auto flex size-11 items-center justify-center rounded-full bg-muted">
            <Search
              aria-hidden="true"
              className="size-5 text-muted-foreground"
            />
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
          {activeFilterCount > 0 ? (
            <Button type="button" variant="ghost" onClick={onClearFilters}>
              Clear filters
            </Button>
          ) : (
            <Button type="button" className="mt-2 gap-2" onClick={onCapture}>
              <Plus aria-hidden="true" className="size-4" />
              Capture your first idea
            </Button>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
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
                  <ContentIdeaRow
                    key={idea.id}
                    idea={idea}
                    versions={versionsByIdea[idea.id] ?? []}
                    onEdit={() => onEdit(idea)}
                    onAddVersions={() => onAddVersions(idea)}
                    onArchive={() => onArchive(idea)}
                    onRestore={() => onRestore(idea)}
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
            onClick={onLoadMore}
            disabled={isLoadingMore}
          >
            {isLoadingMore
              ? "Loading…"
              : loadMoreError
                ? "Try again"
                : "Load more"}
          </Button>
        </div>
      )}
    </div>
  );
}
