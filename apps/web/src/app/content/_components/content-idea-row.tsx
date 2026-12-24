"use client";

import Link from "next/link";
import { Archive, Pencil, Plus, RotateCcw } from "lucide-react";
import type { ContentIdea, ContentVersion } from "@/lib/api/contracts";
import { Button } from "@/components/ui/button";

interface ContentIdeaRowProps {
  idea: ContentIdea;
  versions: ContentVersion[];
  onEdit: () => void;
  onAddVersions: () => void;
  onArchive: () => void;
  onRestore: () => void;
}

export function ContentIdeaRow({
  idea,
  versions,
  onEdit,
  onAddVersions,
  onArchive,
  onRestore,
}: ContentIdeaRowProps) {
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
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="gap-2"
                  onClick={onEdit}
                >
                  <Pencil aria-hidden="true" className="size-4" />
                  Edit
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
              </div>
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
