"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check } from "lucide-react";
import { browserApi } from "@/lib/api/browser";
import type {
  ContentChannel,
  ContentPillar,
  CreatePublishedContentInput,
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
import { getBrowserTimeZone, getErrorMessage } from "./content-idea-utils";

function getTodayDateValue(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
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

function PublishedContentForm({
  channels,
  pillars,
}: {
  channels: ContentChannel[];
  pillars: ContentPillar[];
}) {
  const router = useRouter();
  const [title, setTitle] = React.useState("");
  const [channelId, setChannelId] = React.useState("");
  const [actualDate, setActualDate] = React.useState(getTodayDateValue);
  const [actualTime, setActualTime] = React.useState("");
  const [postUrl, setPostUrl] = React.useState("");
  const [brief, setBrief] = React.useState("");
  const [pillarId, setPillarId] = React.useState("");
  const [format, setFormat] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const idempotencyRef = React.useRef<{
    signature: string;
    key: string;
  } | null>(null);

  const savePublished = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    if (!channelId) {
      setFormError("Choose a channel for this post.");
      return;
    }

    const input: Omit<CreatePublishedContentInput, "idempotencyKey"> = {
      title,
      channelId,
      actualDate,
      ...(actualTime ? { actualTime } : {}),
      postUrl,
      ...(brief.trim() ? { brief } : {}),
      ...(pillarId ? { pillarId } : {}),
      ...(format.trim() ? { format } : {}),
    };
    const timeZone = getBrowserTimeZone();
    if (timeZone) input.timeZone = timeZone;
    const signature = JSON.stringify(input);
    let key =
      idempotencyRef.current?.signature === signature
        ? idempotencyRef.current.key
        : null;
    if (!key) {
      key = window.crypto.randomUUID();
      idempotencyRef.current = { signature, key };
    }

    setIsSaving(true);
    try {
      await browserApi.content.createPublishedContent({
        ...input,
        idempotencyKey: key,
      });
      router.push("/content/ideas");
    } catch (saveError) {
      setFormError(getErrorMessage(saveError));
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={savePublished} className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2 lg:col-span-2">
          <Label htmlFor="published-title">Title</Label>
          <Input
            id="published-title"
            required
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="What did you publish?"
            disabled={isSaving}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="published-channel">Channel</Label>
          {channels.length > 0 ? (
            <select
              id="published-channel"
              required
              value={channelId}
              onChange={(event) => setChannelId(event.target.value)}
              disabled={isSaving}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="">Choose a channel</option>
              {channels.map((channel) => (
                <option key={channel.id} value={channel.id}>
                  {channel.name}
                </option>
              ))}
            </select>
          ) : (
            <div className="space-y-2 rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
              <p>Add a channel before logging published content.</p>
              <Button asChild variant="outline" size="sm">
                <Link href="/content/settings">Open Content settings</Link>
              </Button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="published-date">Published date</Label>
            <Input
              id="published-date"
              type="date"
              required
              value={actualDate}
              onChange={(event) => setActualDate(event.target.value)}
              disabled={isSaving}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="published-time">Published time</Label>
            <Input
              id="published-time"
              type="time"
              value={actualTime}
              onChange={(event) => setActualTime(event.target.value)}
              disabled={isSaving}
            />
          </div>
        </div>

        <div className="space-y-2 lg:col-span-2">
          <Label htmlFor="published-url">Published post URL</Label>
          <Input
            id="published-url"
            type="url"
            required
            value={postUrl}
            onChange={(event) => setPostUrl(event.target.value)}
            placeholder="https://example.com/post"
            disabled={isSaving}
          />
        </div>
      </div>

      <div className="space-y-4 border-t pt-6">
        <div>
          <h2 className="text-sm font-semibold">Additional details</h2>
          <p className="text-xs text-muted-foreground">
            Optional context for this idea and channel version.
          </p>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="published-pillar">Pillar</Label>
            <select
              id="published-pillar"
              value={pillarId}
              onChange={(event) => setPillarId(event.target.value)}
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
            <Label htmlFor="published-format">Format</Label>
            <Input
              id="published-format"
              value={format}
              onChange={(event) => setFormat(event.target.value)}
              placeholder="Article, video, newsletter…"
              disabled={isSaving}
            />
          </div>
          <div className="space-y-2 lg:col-span-2">
            <Label htmlFor="published-brief">Brief</Label>
            <Textarea
              id="published-brief"
              value={brief}
              onChange={setBrief}
              rows={3}
              placeholder="The key point or angle of this piece."
              disabled={isSaving}
            />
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
          disabled={isSaving}
          onClick={() => router.push("/content/ideas")}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          className="gap-2"
          disabled={isSaving || channels.length === 0}
        >
          <Check aria-hidden="true" />
          {isSaving ? "Saving…" : "Save published content"}
        </Button>
      </div>
    </form>
  );
}

export function ContentPublishedCreate() {
  const [channels, setChannels] = React.useState<ContentChannel[]>([]);
  const [pillars, setPillars] = React.useState<ContentPillar[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);

  React.useEffect(() => {
    let active = true;
    const initialize = async () => {
      try {
        const timeZone = getBrowserTimeZone();
        await browserApi.content.setup(timeZone ? { timeZone } : {});
        const [channelPage, pillarPage] = await Promise.all([
          browserApi.content.getChannels({ pageSize: 100 }),
          browserApi.content.getPillars({ pageSize: 100 }),
        ]);
        if (!active) return;
        setChannels(channelPage.channels);
        setPillars(pillarPage.pillars);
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
  }, [reloadKey]);

  const retry = () => {
    setIsLoading(true);
    setLoadError(null);
    setReloadKey((current) => current + 1);
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <Button asChild variant="ghost" size="sm" className="-ml-2 gap-2">
            <Link href="/content">
              <ArrowLeft aria-hidden="true" className="size-4" />
              Back to overview
            </Link>
          </Button>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Your creative workspace
          </p>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Add published content
          </h1>
          <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
            Log work that is already live. It creates an idea and a published
            channel version together.
          </p>
        </div>
      </header>

      {isLoading ? (
        <Card aria-busy="true">
          <CardContent className="p-6">
            <p role="status" className="text-sm text-muted-foreground">
              Loading your channels…
            </p>
          </CardContent>
        </Card>
      ) : loadError ? (
        <Card>
          <CardContent className="space-y-3 p-6 text-center">
            <p role="alert" className="text-sm text-destructive">
              Could not load your content settings. {loadError}
            </p>
            <Button type="button" variant="outline" onClick={retry}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Publication details</CardTitle>
            <CardDescription>
              Required fields are the title, channel, published date, and post
              URL. Saving starts the version at Published.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PublishedContentForm channels={channels} pillars={pillars} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
