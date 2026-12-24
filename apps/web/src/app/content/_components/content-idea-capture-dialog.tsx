"use client";

import * as React from "react";
import { Check, ChevronDown, Plus, Trash2 } from "lucide-react";
import { browserApi } from "@/lib/api/browser";
import type {
  ContentIdea,
  ContentPillar,
  CreateContentIdeaInput,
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
import { cn } from "@/lib/utils";
import { type EvidenceDraft, getErrorMessage } from "./content-idea-utils";
import { useIsMobile } from "./use-is-mobile";

interface ContentIdeaCaptureDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  idea: ContentIdea | null;
  pillars: ContentPillar[];
  onCreated: () => Promise<void> | void;
  onUpdated: () => Promise<void> | void;
}

function Textarea({
  id,
  value,
  onChange,
  rows = 3,
  placeholder,
  disabled = false,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  placeholder?: string;
  disabled?: boolean;
}) {
  return (
    <textarea
      id={id}
      rows={rows}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      disabled={disabled}
      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
    />
  );
}

function IdeaForm({
  idea,
  pillars,
  isSaving,
  onSavingChange,
  onCancel,
  onSaved,
}: {
  idea: ContentIdea | null;
  pillars: ContentPillar[];
  isSaving: boolean;
  onSavingChange: (saving: boolean) => void;
  onCancel: () => void;
  onSaved: () => Promise<void> | void;
}) {
  const isEditing = idea !== null;
  const [title, setTitle] = React.useState(idea?.title ?? "");
  const [brief, setBrief] = React.useState(idea?.brief ?? "");
  const [ideaPillarId, setIdeaPillarId] = React.useState(
    idea?.pillar?.id ?? "",
  );
  const [evidenceNote, setEvidenceNote] = React.useState(
    idea?.evidenceNote ?? "",
  );
  const [evidenceLinks, setEvidenceLinks] = React.useState<EvidenceDraft[]>(
    () =>
      (idea?.evidenceLinks ?? []).map((link, index) => ({
        id: index + 1,
        url: link.url,
        label: link.label ?? "",
      })),
  );
  const nextEvidenceId = React.useRef(idea?.evidenceLinks.length ?? 0);
  const [detailsOpen, setDetailsOpen] = React.useState(isEditing);
  const [formError, setFormError] = React.useState<string | null>(null);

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

  const saveIdea = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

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

    onSavingChange(true);
    try {
      if (idea) await browserApi.content.updateIdea(idea.id, input);
      else await browserApi.content.createIdea(input);
    } catch (saveError) {
      setFormError(getErrorMessage(saveError));
      onSavingChange(false);
      return;
    }

    await onSaved();
  };

  return (
    <form onSubmit={saveIdea} className="space-y-4">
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
          placeholder="The key point or angle, in a sentence or two."
          disabled={isSaving}
        />
      </div>

      <div className="rounded-lg border">
        <button
          type="button"
          aria-expanded={detailsOpen}
          aria-controls="idea-capture-details"
          onClick={() => setDetailsOpen((current) => !current)}
          disabled={isSaving}
          className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
        >
          <span className="flex flex-wrap items-baseline gap-x-2">
            Add details
            <span className="text-xs font-normal text-muted-foreground">
              Pillar and evidence
            </span>
          </span>
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "size-4 shrink-0 text-muted-foreground transition-transform",
              detailsOpen && "rotate-180",
            )}
          />
        </button>
        <div
          id="idea-capture-details"
          hidden={!detailsOpen}
          className="space-y-4 border-t p-4"
        >
          <div className="space-y-2">
            <Label htmlFor="idea-pillar">Pillar</Label>
            <select
              id="idea-pillar"
              value={ideaPillarId}
              onChange={(event) => setIdeaPillarId(event.target.value)}
              disabled={isSaving || pillars.length === 0}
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
                You can assign a pillar after you create one in Content
                settings.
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
              placeholder="What made this idea worth keeping?"
              disabled={isSaving}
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
                    disabled={isSaving}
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
                  disabled={isSaving}
                />
                <Input
                  value={link.label}
                  onChange={(event) =>
                    updateEvidenceLink(link.id, "label", event.target.value)
                  }
                  aria-label={`Label for evidence link ${index + 1}`}
                  placeholder="Optional label"
                  disabled={isSaving}
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      {formError && (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="ghost"
          onClick={onCancel}
          disabled={isSaving}
        >
          Cancel
        </Button>
        <Button type="submit" className="gap-2" disabled={isSaving}>
          {isSaving
            ? isEditing
              ? "Saving changes…"
              : "Saving idea…"
            : isEditing
              ? (
                  <>
                    <Check aria-hidden="true" />
                    Save changes
                  </>
                )
              : (
                  <>
                    <Plus aria-hidden="true" />
                    Save idea
                  </>
                )}
        </Button>
      </div>
    </form>
  );
}

export function ContentIdeaCaptureDialog({
  open,
  onOpenChange,
  idea,
  pillars,
  onCreated,
  onUpdated,
}: ContentIdeaCaptureDialogProps) {
  const isMobile = useIsMobile();
  const [isSaving, setIsSaving] = React.useState(false);
  const isEditing = idea !== null;

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && isSaving) return;
    onOpenChange(nextOpen);
  };

  const handleSaved = async () => {
    setIsSaving(false);
    onOpenChange(false);
    if (isEditing) await onUpdated();
    else await onCreated();
  };

  const dialogTitle = isEditing ? "Edit idea" : "Capture an idea";
  const dialogDescription = isEditing
    ? "Update the idea, add a pillar, or refine its evidence."
    : "Save the thought now. A project detail, lesson, or question is enough to start. You can shape it into channel drafts later.";

  const form = (
    <IdeaForm
      idea={idea}
      pillars={pillars}
      isSaving={isSaving}
      onSavingChange={setIsSaving}
      onCancel={() => handleOpenChange(false)}
      onSaved={handleSaved}
    />
  );

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={handleOpenChange}>
        <SheetContent
          side="bottom"
          className="max-h-[90dvh] overflow-y-auto p-4 pb-6"
        >
          <SheetHeader className="pr-8 text-left">
            <SheetTitle>{dialogTitle}</SheetTitle>
            <SheetDescription>{dialogDescription}</SheetDescription>
          </SheetHeader>
          <div className="mt-4">{form}</div>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader className="pr-8">
          <DialogTitle>{dialogTitle}</DialogTitle>
          <DialogDescription>{dialogDescription}</DialogDescription>
        </DialogHeader>
        {form}
      </DialogContent>
    </Dialog>
  );
}
