"use client";

import * as React from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { browserApi } from "@/lib/api/browser";
import type {
  ContentChannel,
  ContentIdea,
} from "@/lib/api/contracts";
import { Button } from "@/components/ui/button";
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
import {
  formatContentDateLabel,
  getErrorMessage,
} from "./content-idea-utils";
import { useIsMobile } from "./use-is-mobile";

interface ContentCalendarQuickAddDialogProps {
  date: string;
  channels: ContentChannel[];
  timeZone?: string;
  onOpenChange: (open: boolean) => void;
  onCreated: () => Promise<void> | void;
}

function QuickAddForm({
  date,
  channels,
  timeZone,
  isSaving,
  onSavingChange,
  onCancel,
  onCreated,
}: Omit<ContentCalendarQuickAddDialogProps, "onOpenChange"> & {
  isSaving: boolean;
  onSavingChange: (saving: boolean) => void;
  onCancel: () => void;
}) {
  const dateLabel = formatContentDateLabel(date);
  const [title, setTitle] = React.useState("");
  const [brief, setBrief] = React.useState("");
  const [selectedChannelIds, setSelectedChannelIds] = React.useState<string[]>(
    [],
  );
  const [createdIdea, setCreatedIdea] = React.useState<ContentIdea | null>(
    null,
  );
  const [formError, setFormError] = React.useState<string | null>(null);
  const idempotencyRef = React.useRef<{
    signature: string;
    key: string;
  } | null>(null);
  const hasChannels = channels.length > 0;

  const toggleChannel = (channelId: string, checked: boolean) => {
    setSelectedChannelIds((current) =>
      checked
        ? [...current, channelId]
        : current.filter((id) => id !== channelId),
    );
    idempotencyRef.current = null;
  };

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    if (!hasChannels || selectedChannelIds.length === 0) return;

    onSavingChange(true);
    let ideaSaved = createdIdea !== null;
    try {
      let idea = createdIdea;
      if (!idea) {
        const result = await browserApi.content.createIdea({ title, brief });
        idea = result.idea;
        ideaSaved = true;
        setCreatedIdea(idea);
      }

      const signature = JSON.stringify({
        ideaId: idea.id,
        channelIds: selectedChannelIds,
        plannedDate: date,
      });
      if (idempotencyRef.current?.signature !== signature) {
        idempotencyRef.current = {
          signature,
          key: window.crypto.randomUUID(),
        };
      }

      await browserApi.content.createVersions(idea.id, {
        channelIds: selectedChannelIds,
        idempotencyKey: idempotencyRef.current.key,
        plannedDate: date,
        ...(timeZone ? { timeZone } : {}),
      });
      await onCreated();
    } catch (error) {
      setFormError(
        ideaSaved
          ? `The idea was saved, but its versions could not be scheduled. ${getErrorMessage(error)}`
          : getErrorMessage(error),
      );
      onSavingChange(false);
    }
  };

  if (!hasChannels) {
    return (
      <div className="space-y-3 rounded-lg border border-dashed p-5 text-center">
        <p className="text-sm text-muted-foreground">
          Add a channel before scheduling a version for {dateLabel}.
        </p>
        <Button asChild variant="outline">
          <Link href="/content/settings">Open Content settings</Link>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <div className="flex items-center justify-between gap-3 rounded-md border bg-muted/30 px-3 py-2 text-sm">
        <span className="text-muted-foreground">Planned date</span>
        <span className="font-medium">{dateLabel}</span>
      </div>

      <div className="space-y-2">
        <Label htmlFor="calendar-idea-title">Title</Label>
        <Input
          id="calendar-idea-title"
          required
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="What might you share?"
          disabled={isSaving || createdIdea !== null}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="calendar-idea-brief">Brief</Label>
        <textarea
          id="calendar-idea-brief"
          rows={3}
          value={brief}
          onChange={(event) => setBrief(event.target.value)}
          placeholder="The key point or angle, in a sentence or two."
          disabled={isSaving || createdIdea !== null}
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        />
      </div>

      <fieldset className="space-y-2" disabled={isSaving}>
        <legend className="text-sm font-medium">
          Channels
          <span className="ml-1 font-normal text-muted-foreground">
            (choose at least one)
          </span>
        </legend>
        <ul className="max-h-56 space-y-2 overflow-y-auto rounded-lg border p-3">
          {channels.map((channel) => (
            <li key={channel.id}>
              <label className="flex cursor-pointer items-start gap-3 rounded-md p-2 hover:bg-muted/50">
                <input
                  type="checkbox"
                  checked={selectedChannelIds.includes(channel.id)}
                  onChange={(event) =>
                    toggleChannel(channel.id, event.target.checked)
                  }
                  className="mt-0.5 size-4 rounded border-input accent-primary focus-visible:ring-2 focus-visible:ring-ring"
                />
                <span className="text-sm font-medium">{channel.name}</span>
              </label>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground">
          Each selected channel gets a Scheduled version for this date.
        </p>
      </fieldset>

      {formError && (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      )}

      <DialogFooter className="gap-2">
        <Button
          type="button"
          variant="ghost"
          onClick={onCancel}
          disabled={isSaving}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          className="gap-2"
          disabled={isSaving || selectedChannelIds.length === 0}
        >
          {isSaving ? (
            "Saving…"
          ) : (
            <>
              <Plus aria-hidden="true" />
              Add to calendar
            </>
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function ContentCalendarQuickAddDialog({
  date,
  channels,
  timeZone,
  onOpenChange,
  onCreated,
}: ContentCalendarQuickAddDialogProps) {
  const isMobile = useIsMobile();
  const dateLabel = formatContentDateLabel(date);
  const [isSaving, setIsSaving] = React.useState(false);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && isSaving) return;
    onOpenChange(nextOpen);
  };

  const handleCreated = async () => {
    await onCreated();
    setIsSaving(false);
    onOpenChange(false);
  };

  const content = (
    <QuickAddForm
      date={date}
      channels={channels}
      {...(timeZone ? { timeZone } : {})}
      isSaving={isSaving}
      onSavingChange={setIsSaving}
      onCancel={() => handleOpenChange(false)}
      onCreated={handleCreated}
    />
  );

  if (isMobile) {
    return (
      <Sheet open onOpenChange={handleOpenChange}>
        <SheetContent
          side="bottom"
          className="max-h-[90dvh] overflow-y-auto p-4 pb-6"
        >
          <SheetHeader className="pr-8 text-left">
            <SheetTitle>Add idea for {dateLabel}</SheetTitle>
            <SheetDescription>
              Capture the idea and schedule its channel versions for this day.
            </SheetDescription>
          </SheetHeader>
          <div className="mt-4">{content}</div>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader className="pr-8">
          <DialogTitle>Add idea for {dateLabel}</DialogTitle>
          <DialogDescription>
            Capture the idea and schedule its channel versions for this day.
          </DialogDescription>
        </DialogHeader>
        {content}
      </DialogContent>
    </Dialog>
  );
}
