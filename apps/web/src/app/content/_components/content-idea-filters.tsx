"use client";

import * as React from "react";
import { Search } from "lucide-react";
import type {
  ContentChannel,
  ContentPillar,
  ContentVersionStatus,
  ContentVersionsQuery,
} from "@/lib/api/contracts";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { CONTENT_STATUS_OPTIONS } from "./content-idea-utils";
import { useIsMobile } from "./use-is-mobile";

interface ContentFiltersProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  filters: ContentVersionsQuery;
  channels: ContentChannel[];
  pillars: ContentPillar[];
  title: string;
  description: string;
  hasSearchFilter?: boolean;
  statusLabel?: string;
  includeArchivedLabel?: string;
  showDateRange?: boolean;
  showIncludeArchived?: boolean;
  showStatus?: boolean;
  pageSize?: number;
  onApply: (filters: ContentVersionsQuery) => void;
  onClear: () => void;
}

interface ContentFilterFormProps {
  filters: ContentVersionsQuery;
  channels: ContentChannel[];
  pillars: ContentPillar[];
  hasSearchFilter: boolean;
  statusLabel: string;
  includeArchivedLabel: string;
  showDateRange: boolean;
  showIncludeArchived: boolean;
  showStatus: boolean;
  pageSize: number;
  onApply: (filters: ContentVersionsQuery) => void;
  onClear: () => void;
}

function parseContentStatus(value: string): ContentVersionStatus | "" {
  if (
    value === "selected" ||
    value === "draft" ||
    value === "review" ||
    value === "scheduled" ||
    value === "published" ||
    value === "analyzed"
  ) {
    return value;
  }
  return "";
}

function ContentFilterForm({
  filters,
  channels,
  pillars,
  hasSearchFilter,
  statusLabel,
  includeArchivedLabel,
  showDateRange,
  showIncludeArchived,
  showStatus,
  pageSize,
  onApply,
  onClear,
}: ContentFilterFormProps) {
  const [channelFilter, setChannelFilter] = React.useState(
    filters.channelId ?? "",
  );
  const [pillarFilter, setPillarFilter] = React.useState(
    filters.pillarId ?? "",
  );
  const [statusFilter, setStatusFilter] = React.useState<
    ContentVersionStatus | ""
  >(filters.status ?? "");
  const [fromFilter, setFromFilter] = React.useState(filters.from ?? "");
  const [toFilter, setToFilter] = React.useState(filters.to ?? "");
  const [includeArchived, setIncludeArchived] = React.useState(
    Boolean(filters.includeArchived),
  );

  const hasDraftFilters = Boolean(
    channelFilter ||
    pillarFilter ||
    (showStatus && statusFilter) ||
    fromFilter ||
    toFilter ||
    (showIncludeArchived && includeArchived),
  );

  const getCurrentFilters = (): ContentVersionsQuery => ({
    pageSize,
    ...(filters.q ? { q: filters.q } : {}),
    ...(includeArchived ? { includeArchived: true } : {}),
    ...(channelFilter ? { channelId: channelFilter } : {}),
    ...(pillarFilter ? { pillarId: pillarFilter } : {}),
    ...(showStatus && statusFilter ? { status: statusFilter } : {}),
    ...(fromFilter ? { from: fromFilter } : {}),
    ...(toFilter ? { to: toFilter } : {}),
  });

  const clearFilters = () => {
    setChannelFilter("");
    setPillarFilter("");
    setStatusFilter("");
    setFromFilter("");
    setToFilter("");
    setIncludeArchived(false);
    onClear();
  };

  const applyFilters = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onApply(getCurrentFilters());
  };

  return (
    <form onSubmit={applyFilters} className="space-y-4">
      <div
        className={`grid gap-3 ${showStatus ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}
      >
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
        {showStatus && (
          <div className="space-y-2">
            <Label htmlFor="content-status-filter">{statusLabel}</Label>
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
        )}
      </div>
      {showDateRange && (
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
      )}
      <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
        {showIncludeArchived ? (
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(event) => setIncludeArchived(event.target.checked)}
              className="size-4 rounded border-input accent-primary focus-visible:ring-2 focus-visible:ring-ring"
            />
            {includeArchivedLabel}
          </label>
        ) : (
          <span aria-hidden="true" />
        )}
        <div className="flex flex-col-reverse gap-2 sm:ml-auto sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="ghost"
            onClick={clearFilters}
            disabled={!hasDraftFilters && !hasSearchFilter}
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
}

export function ContentFilters({
  open,
  onOpenChange,
  filters,
  channels,
  pillars,
  title,
  description,
  hasSearchFilter = false,
  statusLabel = "Version status",
  includeArchivedLabel = "Include archived ideas and versions",
  showDateRange = true,
  showIncludeArchived = true,
  showStatus = true,
  pageSize = 25,
  onApply,
  onClear,
}: ContentFiltersProps) {
  const isMobile = useIsMobile();
  const filterForm = (
    <ContentFilterForm
      filters={filters}
      channels={channels}
      pillars={pillars}
      hasSearchFilter={hasSearchFilter}
      statusLabel={statusLabel}
      includeArchivedLabel={includeArchivedLabel}
      showDateRange={showDateRange}
      showIncludeArchived={showIncludeArchived}
      showStatus={showStatus}
      pageSize={pageSize}
      onApply={onApply}
      onClear={onClear}
    />
  );

  return isMobile ? (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="max-h-[85dvh] overflow-y-auto p-4 pb-6"
      >
        <SheetHeader className="pr-8 text-left">
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>
        <div className="mt-4">{filterForm}</div>
      </SheetContent>
    </Sheet>
  ) : (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader className="pr-8">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {filterForm}
      </DialogContent>
    </Dialog>
  );
}
