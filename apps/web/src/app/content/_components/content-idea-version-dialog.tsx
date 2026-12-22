"use client";

import Link from "next/link";
import type { ContentChannel, ContentIdea } from "@/lib/api/contracts";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface ContentIdeaVersionDialogProps {
  idea: ContentIdea | null;
  channels: ContentChannel[];
  usedChannelIds: string[];
  selectedChannelIds: string[];
  isLoadingChoices: boolean;
  error: string | null;
  isCreating: boolean;
  onOpenChange: (open: boolean) => void;
  onToggleChannel: (channelId: string, checked: boolean) => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}

export function ContentIdeaVersionDialog({
  idea,
  channels,
  usedChannelIds,
  selectedChannelIds,
  isLoadingChoices,
  error,
  isCreating,
  onOpenChange,
  onToggleChannel,
  onSubmit,
}: ContentIdeaVersionDialogProps) {
  const availableChannels = channels.filter(
    (channel) => !usedChannelIds.includes(channel.id),
  );

  return (
    <Dialog
      open={idea !== null}
      onOpenChange={(open) => {
        if (!open && isCreating) return;
        onOpenChange(open);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add channel versions</DialogTitle>
          <DialogDescription>
            Choose where to adapt “{idea?.title}”. Each channel gets its own
            draft and workflow.
          </DialogDescription>
        </DialogHeader>
        {isLoadingChoices ? (
          <p className="py-4 text-sm text-muted-foreground">
            Loading your channels…
          </p>
        ) : availableChannels.length > 0 ? (
          <form onSubmit={onSubmit} className="space-y-4">
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">
                Available channels
              </legend>
              <ul className="max-h-64 space-y-2 overflow-y-auto rounded-lg border p-3">
                {availableChannels.map((channel) => (
                  <li key={channel.id}>
                    <label className="flex cursor-pointer items-start gap-3 rounded-md p-2 hover:bg-muted/50">
                      <input
                        type="checkbox"
                        checked={selectedChannelIds.includes(channel.id)}
                        onChange={(event) =>
                          onToggleChannel(channel.id, event.target.checked)
                        }
                        className="mt-0.5 size-4 rounded border-input accent-primary focus-visible:ring-2 focus-visible:ring-ring"
                      />
                      <span className="text-sm font-medium">
                        {channel.name}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => onOpenChange(false)}
                disabled={isCreating}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isCreating || selectedChannelIds.length === 0}
              >
                {isCreating ? "Creating…" : "Create versions"}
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
  );
}
