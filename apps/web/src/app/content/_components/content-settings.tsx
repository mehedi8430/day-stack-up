"use client";

import * as React from "react";
import { Archive, Pencil, Plus, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { browserApi } from "@/lib/api/browser";
import type {
  ContentChannel,
  ContentChecklistItem,
  ContentPillar,
} from "@/lib/api/contracts";

type ResourceKind = "channel" | "pillar" | "checklist";
type Resource = ContentChannel | ContentPillar | ContentChecklistItem;

const SECTION_LINKS = [
  { id: "channels", label: "Channels" },
  { id: "pillars", label: "Pillars" },
  { id: "checklist", label: "Checklist" },
] as const;

function getResourceLabel(kind: ResourceKind, item: Resource): string {
  return kind === "checklist"
    ? (item as ContentChecklistItem).label
    : (item as ContentChannel | ContentPillar).name;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Try again.";
}

export function ContentSettings() {
  const [channels, setChannels] = React.useState<ContentChannel[]>([]);
  const [pillars, setPillars] = React.useState<ContentPillar[]>([]);
  const [checklist, setChecklist] = React.useState<ContentChecklistItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [kind, setKind] = React.useState<ResourceKind>("channel");
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [name, setName] = React.useState("");
  const [profileUrl, setProfileUrl] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [position, setPosition] = React.useState("0");
  const [archiveTarget, setArchiveTarget] = React.useState<{
    kind: ResourceKind;
    id: string;
    label: string;
  } | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);

  const loadResources = React.useCallback(async () => {
    try {
      const [channelPage, pillarPage, checklistPage] = await Promise.all([
        browserApi.content.getChannels({
          pageSize: 100,
          includeArchived: true,
        }),
        browserApi.content.getPillars({ pageSize: 100, includeArchived: true }),
        browserApi.content.getChecklist({
          pageSize: 100,
          includeArchived: true,
        }),
      ]);
      setChannels(channelPage.channels);
      setPillars(pillarPage.pillars);
      setChecklist(checklistPage.checklist);
    } catch (error) {
      setLoadError(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    const initialize = async () => {
      try {
        const [channelPage, pillarPage, checklistPage] = await Promise.all([
          browserApi.content.getChannels({
            pageSize: 100,
            includeArchived: true,
          }),
          browserApi.content.getPillars({
            pageSize: 100,
            includeArchived: true,
          }),
          browserApi.content.getChecklist({
            pageSize: 100,
            includeArchived: true,
          }),
        ]);
        if (active) {
          setChannels(channelPage.channels);
          setPillars(pillarPage.pillars);
          setChecklist(checklistPage.checklist);
          setLoadError(null);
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

  const openForm = (resourceKind: ResourceKind, item?: Resource) => {
    setKind(resourceKind);
    setEditingId(item?.id ?? null);
    setName(item ? getResourceLabel(resourceKind, item) : "");
    setProfileUrl(
      resourceKind === "channel" && item
        ? ((item as ContentChannel).profileUrl ?? "")
        : "",
    );
    setDescription(
      resourceKind === "pillar" && item
        ? ((item as ContentPillar).description ?? "")
        : "",
    );
    setPosition(
      resourceKind === "checklist" && item
        ? String((item as ContentChecklistItem).position)
        : String(checklist.filter((entry) => !entry.archivedAt).length),
    );
    setFormError(null);
    setDialogOpen(true);
  };

  const submitResource = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);
    setFormError(null);
    try {
      if (kind === "channel") {
        const input = {
          ...(editingId ? { id: editingId } : {}),
          name,
          profileUrl: profileUrl.trim() || null,
        };
        if (editingId) {
          await browserApi.content.updateChannel({ ...input, id: editingId });
        } else {
          await browserApi.content.createChannel(input);
        }
      } else if (kind === "pillar") {
        const input = {
          ...(editingId ? { id: editingId } : {}),
          name,
          description: description.trim() || null,
        };
        if (editingId) {
          await browserApi.content.updatePillar({ ...input, id: editingId });
        } else {
          await browserApi.content.createPillar(input);
        }
      } else {
        const input = {
          ...(editingId ? { id: editingId } : {}),
          label: name,
          position: Number(position),
        };
        if (editingId) {
          await browserApi.content.updateChecklistItem({
            ...input,
            id: editingId,
          });
        } else {
          await browserApi.content.createChecklistItem(input);
        }
      }
      setDialogOpen(false);
      await loadResources();
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  const setArchived = async (
    resourceKind: ResourceKind,
    id: string,
    archived: boolean,
  ) => {
    setActionError(null);
    try {
      if (resourceKind === "channel") {
        if (archived) await browserApi.content.archiveChannel(id);
        else await browserApi.content.restoreChannel(id);
      } else if (resourceKind === "pillar") {
        if (archived) await browserApi.content.archivePillar(id);
        else await browserApi.content.restorePillar(id);
      } else if (archived) {
        await browserApi.content.archiveChecklistItem(id);
      } else {
        await browserApi.content.restoreChecklistItem(id);
      }
      setArchiveTarget(null);
      await loadResources();
    } catch (error) {
      setActionError(getErrorMessage(error));
    }
  };

  const renderSection = (
    resourceKind: ResourceKind,
    title: string,
    sectionDescription: string,
    items: Resource[],
  ) => {
    const activeItems = items.filter((item) => !item.archivedAt);
    const archivedItems = items.filter((item) => item.archivedAt);
    return (
      <section
        id={resourceKind === "checklist" ? "checklist" : `${resourceKind}s`}
        className="scroll-mt-24"
        aria-labelledby={`${resourceKind}-heading`}
      >
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div className="space-y-1">
              <CardTitle id={`${resourceKind}-heading`}>{title}</CardTitle>
              <CardDescription>{sectionDescription}</CardDescription>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="shrink-0 gap-2"
              onClick={() => openForm(resourceKind)}
            >
              <Plus aria-hidden="true" className="size-4" />
              Add
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {activeItems.length ? (
              <ul className="divide-y rounded-lg border">
                {activeItems.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="font-medium">
                        {getResourceLabel(resourceKind, item)}
                      </p>
                      {resourceKind === "channel" &&
                        (item as ContentChannel).profileUrl && (
                          <a
                            href={
                              (item as ContentChannel).profileUrl ?? undefined
                            }
                            target="_blank"
                            rel="noreferrer"
                            className="text-sm text-muted-foreground underline-offset-4 hover:underline"
                          >
                            {(item as ContentChannel).profileUrl}
                          </a>
                        )}
                      {resourceKind === "pillar" &&
                        (item as ContentPillar).description && (
                          <p className="text-sm text-muted-foreground">
                            {(item as ContentPillar).description}
                          </p>
                        )}
                      {resourceKind === "checklist" && (
                        <p className="text-sm text-muted-foreground">
                          Position {(item as ContentChecklistItem).position + 1}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        aria-label={`Edit ${getResourceLabel(resourceKind, item)}`}
                        onClick={() => openForm(resourceKind, item)}
                      >
                        <Pencil aria-hidden="true" className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        aria-label={`Archive ${getResourceLabel(resourceKind, item)}`}
                        onClick={() =>
                          setArchiveTarget({
                            kind: resourceKind,
                            id: item.id,
                            label: getResourceLabel(resourceKind, item),
                          })
                        }
                      >
                        <Archive aria-hidden="true" className="size-4" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="rounded-lg border border-dashed p-6 text-center">
                <p className="font-medium">No {title.toLowerCase()} yet</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Add your own{" "}
                  {resourceKind === "checklist"
                    ? "review checks"
                    : title.toLowerCase()}{" "}
                  when they are useful.
                </p>
              </div>
            )}
            {archivedItems.length > 0 && (
              <details className="rounded-lg border px-4 py-3">
                <summary className="cursor-pointer font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  Archived {title.toLowerCase()} ({archivedItems.length})
                </summary>
                <ul className="mt-3 divide-y">
                  {archivedItems.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <span className="text-sm text-muted-foreground">
                        {getResourceLabel(resourceKind, item)}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="gap-2"
                        onClick={() =>
                          void setArchived(resourceKind, item.id, false)
                        }
                      >
                        <RotateCcw aria-hidden="true" className="size-4" />
                        Restore
                      </Button>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </CardContent>
        </Card>
      </section>
    );
  };

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          Make it yours
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">
          Content settings
        </h1>
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
          Keep your channels, themes, and review checklist flexible. Nothing is
          preloaded, so start with only what you use.
        </p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[12rem_minmax(0,1fr)]">
        <nav
          aria-label="Content settings sections"
          className="lg:sticky lg:top-20 lg:self-start"
        >
          <ul className="flex gap-2 overflow-x-auto border-b pb-2 lg:block lg:space-y-1 lg:overflow-visible lg:border-0">
            {SECTION_LINKS.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className="block whitespace-nowrap rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="space-y-6">
          {actionError && (
            <p role="alert" className="text-sm text-destructive">
              {actionError}
            </p>
          )}
          {loadError ? (
            <Card>
              <CardContent className="space-y-3 p-6 text-center">
                <p role="alert" className="text-sm text-destructive">
                  Could not load Content settings. {loadError}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setLoadError(null);
                    setIsLoading(true);
                    void loadResources();
                  }}
                >
                  Try again
                </Button>
              </CardContent>
            </Card>
          ) : isLoading ? (
            <div className="space-y-4" aria-busy="true">
              <div className="h-52 animate-pulse rounded-xl border bg-card" />
              <div className="h-52 animate-pulse rounded-xl border bg-card" />
            </div>
          ) : (
            <>
              {renderSection(
                "channel",
                "Channels",
                "Where you may publish. Existing versions remain available when a channel is archived.",
                channels,
              )}
              {renderSection(
                "pillar",
                "Pillars",
                "Themes that help you connect ideas to the work you want to share.",
                pillars,
              )}
              {renderSection(
                "checklist",
                "Checklist",
                "Small reminders copied onto each new channel version.",
                checklist,
              )}
            </>
          )}
        </div>
      </div>

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (!isSaving) setDialogOpen(open);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingId ? "Edit" : "Add"}{" "}
              {kind === "checklist" ? "checklist item" : kind}
            </DialogTitle>
            <DialogDescription>
              Your settings are private to your account.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitResource} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="content-resource-name">
                {kind === "checklist" ? "Checklist item" : "Name"}
              </Label>
              <Input
                id="content-resource-name"
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                disabled={isSaving}
                autoFocus
              />
            </div>
            {kind === "channel" && (
              <div className="space-y-2">
                <Label htmlFor="content-channel-url">Profile URL</Label>
                <Input
                  id="content-channel-url"
                  type="url"
                  placeholder="https://example.com/your-profile"
                  value={profileUrl}
                  onChange={(event) => setProfileUrl(event.target.value)}
                  disabled={isSaving}
                />
              </div>
            )}
            {kind === "pillar" && (
              <div className="space-y-2">
                <Label htmlFor="content-pillar-description">Description</Label>
                <textarea
                  id="content-pillar-description"
                  rows={3}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  disabled={isSaving}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
            )}
            {kind === "checklist" && (
              <div className="space-y-2">
                <Label htmlFor="content-checklist-position">Saved order</Label>
                <Input
                  id="content-checklist-position"
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={position}
                  onChange={(event) => setPosition(event.target.value)}
                  disabled={isSaving}
                />
              </div>
            )}
            {formError && (
              <p role="alert" className="text-sm text-destructive">
                {formError}
              </p>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setDialogOpen(false)}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? "Saving…" : "Save"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={archiveTarget !== null}
        onOpenChange={(open) => {
          if (!open) setArchiveTarget(null);
        }}
        title={`Archive ${archiveTarget?.label ?? "this item"}?`}
        description="It will be hidden from active choices. Existing versions and records remain available."
        confirmLabel="Archive"
        onConfirm={() => {
          if (archiveTarget) {
            void setArchived(archiveTarget.kind, archiveTarget.id, true);
          }
        }}
      />
    </div>
  );
}
