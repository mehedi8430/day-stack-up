"use client";

import * as React from "react";
import { Save } from "lucide-react";
import type { ContentVersion } from "@/lib/api/contracts";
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

export interface VersionDraftCardProps {
  version: ContentVersion;
  format: string;
  onFormatChange: (value: string) => void;
  draftText: string;
  onDraftTextChange: (value: string) => void;
  plannedDate: string;
  onPlannedDateChange: (value: string) => void;
  plannedTime: string;
  onPlannedTimeChange: (value: string) => void;
  actualDate: string;
  onActualDateChange: (value: string) => void;
  actualTime: string;
  onActualTimeChange: (value: string) => void;
  postUrl: string;
  onPostUrlChange: (value: string) => void;
  reviewDueDate: string;
  onReviewDueDateChange: (value: string) => void;
  learningNote: string;
  onLearningNoteChange: (value: string) => void;
  isSaving: boolean;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}

export function VersionDraftCard({
  version,
  format,
  onFormatChange,
  draftText,
  onDraftTextChange,
  plannedDate,
  onPlannedDateChange,
  plannedTime,
  onPlannedTimeChange,
  actualDate,
  onActualDateChange,
  actualTime,
  onActualTimeChange,
  postUrl,
  onPostUrlChange,
  reviewDueDate,
  onReviewDueDateChange,
  learningNote,
  onLearningNoteChange,
  isSaving,
  onSubmit,
}: VersionDraftCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Draft</CardTitle>
        <CardDescription>
          Plain text keeps your line breaks intact. Maximum 50,000 characters.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="version-format">Format</Label>
            <Input
              id="version-format"
              value={format}
              onChange={(event) => onFormatChange(event.target.value)}
              placeholder="For example, short post or newsletter"
              disabled={isSaving}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="version-draft">Draft text</Label>
            <textarea
              id="version-draft"
              value={draftText}
              onChange={(event) => onDraftTextChange(event.target.value)}
              maxLength={50000}
              rows={20}
              disabled={isSaving}
              className="w-full resize-y rounded-md border border-input bg-background px-3 py-3 text-sm leading-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <p
              className="text-right text-xs text-muted-foreground"
              aria-live="polite"
            >
              {draftText.length.toLocaleString()} of 50,000 characters
            </p>
          </div>

          <div className="grid gap-4 border-t pt-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="version-planned-date">Planned date</Label>
              <Input
                id="version-planned-date"
                type="date"
                value={plannedDate}
                onChange={(event) => onPlannedDateChange(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="version-planned-time">Planned time</Label>
              <Input
                id="version-planned-time"
                type="time"
                value={plannedTime}
                onChange={(event) => onPlannedTimeChange(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="version-actual-date">
                Actual publication date
              </Label>
              <Input
                id="version-actual-date"
                type="date"
                value={actualDate}
                onChange={(event) => onActualDateChange(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="version-actual-time">
                Actual publication time
              </Label>
              <Input
                id="version-actual-time"
                type="time"
                value={actualTime}
                onChange={(event) => onActualTimeChange(event.target.value)}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="version-post-url">Published post URL</Label>
              <Input
                id="version-post-url"
                type="url"
                value={postUrl}
                onChange={(event) => onPostUrlChange(event.target.value)}
                placeholder="https://example.com/post"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="version-review-date">Review date</Label>
              <Input
                id="version-review-date"
                type="date"
                value={reviewDueDate}
                onChange={(event) => onReviewDueDateChange(event.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Suggested seven days after publication. You can change it.
              </p>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="version-learning-note">Learning note</Label>
              <textarea
                id="version-learning-note"
                rows={3}
                value={learningNote}
                onChange={(event) => onLearningNoteChange(event.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <p className="text-xs text-muted-foreground">
              Saved revision {version.revision}
            </p>
            <Button type="submit" className="gap-2" disabled={isSaving}>
              <Save aria-hidden="true" className="size-4" />
              {isSaving ? "Saving…" : "Save draft and details"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
