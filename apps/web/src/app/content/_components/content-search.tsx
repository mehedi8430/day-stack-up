"use client";

import * as React from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function withSearchQuery<T extends { q?: string }>(
  filters: T,
  searchText: string,
): T {
  const next = { ...filters };
  const q = searchText.trim();
  if (q) next.q = q;
  else delete next.q;
  return next;
}

interface UseContentSearchOptions<T extends { q?: string }> {
  filters: T;
  onSearch: (filters: T) => void;
  onBeforeSearch?: () => void;
  delay?: number;
}

export function useContentSearch<T extends { q?: string }>({
  filters,
  onSearch,
  onBeforeSearch,
  delay = 300,
}: UseContentSearchOptions<T>) {
  const [searchText, setSearchText] = React.useState(filters.q ?? "");
  const timeoutRef = React.useRef<number | null>(null);
  const skipNextSyncRef = React.useRef(false);
  const onSearchRef = React.useRef(onSearch);
  const onBeforeSearchRef = React.useRef(onBeforeSearch);

  React.useEffect(() => {
    onSearchRef.current = onSearch;
    onBeforeSearchRef.current = onBeforeSearch;
  });

  const cancelPending = React.useCallback(() => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  React.useEffect(() => {
    if (skipNextSyncRef.current) {
      skipNextSyncRef.current = false;
      return;
    }
    const normalized = searchText.trim();
    if (normalized === (filters.q ?? "")) return;
    cancelPending();
    timeoutRef.current = window.setTimeout(() => {
      timeoutRef.current = null;
      onBeforeSearchRef.current?.();
      onSearchRef.current(withSearchQuery(filters, normalized));
    }, delay);
    return cancelPending;
  }, [searchText, filters, delay, cancelPending]);

  const resetSearch = React.useCallback(() => {
    cancelPending();
    if (searchText === "") return;
    skipNextSyncRef.current = true;
    setSearchText("");
  }, [cancelPending, searchText]);

  return { searchText, setSearchText, cancelPending, resetSearch };
}

interface ContentSearchInputProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  className?: string;
}

export function ContentSearchInput({
  value,
  onChange,
  label = "Search ideas",
  placeholder = "Search ideas",
  className,
}: ContentSearchInputProps) {
  return (
    <div className={cn("relative w-full sm:w-56", className)}>
      <Search
        aria-hidden="true"
        className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={label}
        placeholder={placeholder}
        className="h-9 pl-9"
      />
    </div>
  );
}
