"use client";

import type { ContentVersion } from "@/lib/api/contracts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface VersionSidebarProps {
  version: ContentVersion;
  onToggleChecklist: (itemId: string, checked: boolean) => void;
}

export function VersionSidebar({
  version,
  onToggleChecklist,
}: VersionSidebarProps) {
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Idea context</CardTitle>
          <CardDescription>
            Keep the source close while you adapt this version for{" "}
            {version.channel.name}.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <h2 className="text-sm font-semibold">Brief</h2>
            <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
              {version.idea.brief || "No brief added yet."}
            </p>
          </div>
          {version.idea.pillar && (
            <div>
              <h2 className="text-sm font-semibold">Pillar</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {version.idea.pillar.name}
              </p>
            </div>
          )}
          {version.idea.evidenceNote && (
            <div>
              <h2 className="text-sm font-semibold">Evidence note</h2>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                {version.idea.evidenceNote}
              </p>
            </div>
          )}
          {version.idea.evidenceLinks.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold">Evidence links</h2>
              <ul className="mt-2 space-y-2">
                {version.idea.evidenceLinks.map((link) => (
                  <li key={link.id}>
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noreferrer"
                      className="break-all text-sm text-primary underline-offset-4 hover:underline"
                    >
                      {link.label || link.url}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Version checklist</CardTitle>
          <CardDescription>
            Advisory reminders copied from your settings.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {version.checklist.length ? (
            <ul className="space-y-3">
              {version.checklist.map((item) => (
                <li key={item.itemId}>
                  <label className="flex cursor-pointer items-start gap-3 text-sm">
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={(event) =>
                        onToggleChecklist(item.itemId, event.target.checked)
                      }
                      className="mt-0.5 size-4 rounded border-input accent-primary focus-visible:ring-2 focus-visible:ring-ring"
                    />
                    <span
                      className={
                        item.checked ? "text-muted-foreground line-through" : ""
                      }
                    >
                      {item.label}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              No checklist items were active when this version was created.
            </p>
          )}
        </CardContent>
      </Card>
    </>
  );
}
