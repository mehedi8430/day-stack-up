"use client";

import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { browserApi } from "@/lib/api/browser";
import type {
  ContentPillar,
  CreateContentIdeaInput,
} from "@/lib/api/contracts";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { type EvidenceDraft, getErrorMessage } from "./content-idea-utils";

interface ContentIdeaComposerProps {
  pillars: ContentPillar[];
  onCreated: () => Promise<void> | void;
  error?: string | null;
}

function Textarea({
  id,
  value,
  onChange,
  rows = 3,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
}) {
  return (
    <textarea
      id={id}
      rows={rows}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    />
  );
}

export function ContentIdeaComposer({
  pillars,
  onCreated,
  error: externalError,
}: ContentIdeaComposerProps) {
  const [title, setTitle] = React.useState("");
  const [brief, setBrief] = React.useState("");
  const [ideaPillarId, setIdeaPillarId] = React.useState("");
  const [evidenceNote, setEvidenceNote] = React.useState("");
  const [evidenceLinks, setEvidenceLinks] = React.useState<EvidenceDraft[]>([]);
  const nextEvidenceId = React.useRef(0);
  const [isSaving, setIsSaving] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(
    null,
  );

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

  const createIdea = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setSuccessMessage(null);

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

    setIsSaving(true);
    try {
      await browserApi.content.createIdea(input);
      setTitle("");
      setBrief("");
      setIdeaPillarId("");
      setEvidenceNote("");
      setEvidenceLinks([]);
      setSuccessMessage("Your idea was saved to the inbox.");
      await onCreated();
    } catch (createError) {
      setFormError(getErrorMessage(createError));
    } finally {
      setIsSaving(false);
    }
  };

  const displayedError = formError ?? externalError;

  return (
    <>
      <Card>
        <CardHeader className="space-y-1 p-5">
          <CardTitle className="text-lg">Capture an idea</CardTitle>
          <CardDescription>
            Save the thought now. You can shape it into channel drafts later.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-5 pt-0">
          <form onSubmit={createIdea} className="space-y-4">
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
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="idea-pillar">Pillar</Label>
              <select
                id="idea-pillar"
                value={ideaPillarId}
                onChange={(event) => setIdeaPillarId(event.target.value)}
                disabled={isSaving}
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
                  />
                  <Input
                    value={link.label}
                    onChange={(event) =>
                      updateEvidenceLink(link.id, "label", event.target.value)
                    }
                    aria-label={`Label for evidence link ${index + 1}`}
                    placeholder="Optional label"
                  />
                </div>
              ))}
            </div>

            {displayedError && (
              <p role="alert" className="text-sm text-destructive">
                {displayedError}
              </p>
            )}
            {successMessage && (
              <p
                role="status"
                aria-live="polite"
                className="text-sm text-primary"
              >
                {successMessage}
              </p>
            )}
            <Button type="submit" className="w-full gap-2" disabled={isSaving}>
              <Plus aria-hidden="true" />
              {isSaving ? "Saving idea…" : "Save idea"}
            </Button>
          </form>
        </CardContent>
      </Card>
      <div className="rounded-xl border bg-muted/40 p-4">
        <p className="text-sm font-medium">A useful starting point</p>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          Keep the idea specific. A project detail, lesson learned, or question
          from your work can become a stronger draft later.
        </p>
      </div>
    </>
  );
}
