"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, ArrowLeft, Plus, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { browserApi } from "@/lib/api/browser";
import type {
  ContentVersion,
  ContentVersionStatus,
} from "@/lib/api/contracts";
import { ApiError } from "@/lib/api/request";

const STAGES: Array<{ value: ContentVersionStatus; label: string }> = [
  { value: "selected", label: "Selected" },
  { value: "draft", label: "Draft" },
  { value: "review", label: "Review" },
  { value: "scheduled", label: "Scheduled" },
  { value: "published", label: "Published" },
  { value: "reviewed", label: "Reviewed" },
];

const STANDARD_METRICS = [
  "views",
  "impressions",
  "reactions",
  "comments",
  "shares",
  "clicks",
] as const;

interface MetricDraft {
  id: number;
  name: string;
  value: string;
}

function getTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Try again.";
}

function metricDrafts(version: ContentVersion): MetricDraft[] {
  const standard: MetricDraft[] = STANDARD_METRICS.map((name, id) => ({
    id,
    name,
    value:
      version.metrics.find((metric) => metric.name.toLowerCase() === name)
        ?.value.toString() ?? "",
  }));
  const custom: MetricDraft[] = version.metrics
    .filter(
      (metric) =>
        !STANDARD_METRICS.some(
          (name) => metric.name.toLowerCase() === name,
        ),
    )
    .map((metric, index) => ({
        id: STANDARD_METRICS.length + index,
        name: metric.name,
        value: metric.value.toString(),
    }));
  return [...standard, ...custom];
}

function hydrateVersion(
  version: ContentVersion,
  setters: {
    setDraftText: (value: string) => void;
    setFormat: (value: string) => void;
    setPlannedDate: (value: string) => void;
    setPlannedTime: (value: string) => void;
    setActualDate: (value: string) => void;
    setActualTime: (value: string) => void;
    setPostUrl: (value: string) => void;
    setReviewDueDate: (value: string) => void;
    setLearningNote: (value: string) => void;
    setMetrics: (value: MetricDraft[]) => void;
  },
) {
  setters.setDraftText(version.draftText ?? "");
  setters.setFormat(version.format ?? "");
  setters.setPlannedDate(version.plannedDate ?? "");
  setters.setPlannedTime(version.plannedTime ?? "");
  setters.setActualDate(version.actualDate ?? "");
  setters.setActualTime(version.actualTime ?? "");
  setters.setPostUrl(version.postUrl ?? "");
  setters.setReviewDueDate(version.reviewDueDate ?? "");
  setters.setLearningNote(version.learningNote ?? "");
  setters.setMetrics(metricDrafts(version));
}

export function VersionEditor({ versionId }: { versionId: string }) {
  const router = useRouter();
  const [version, setVersion] = React.useState<ContentVersion | null>(null);
  const [draftText, setDraftText] = React.useState("");
  const [format, setFormat] = React.useState("");
  const [plannedDate, setPlannedDate] = React.useState("");
  const [plannedTime, setPlannedTime] = React.useState("");
  const [actualDate, setActualDate] = React.useState("");
  const [actualTime, setActualTime] = React.useState("");
  const [postUrl, setPostUrl] = React.useState("");
  const [reviewDueDate, setReviewDueDate] = React.useState("");
  const [learningNote, setLearningNote] = React.useState("");
  const [metrics, setMetrics] = React.useState<MetricDraft[]>([]);
  const nextMetricId = React.useRef(10);
  const [conflictVersion, setConflictVersion] = React.useState<ContentVersion | null>(null);
  const [confirmLoadDraft, setConfirmLoadDraft] = React.useState(false);
  const [confirmArchive, setConfirmArchive] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);
  const [isSavingResults, setIsSavingResults] = React.useState(false);
  const [isTransitioning, setIsTransitioning] = React.useState(false);
  const [isArchiving, setIsArchiving] = React.useState(false);
  const [targetStatus, setTargetStatus] = React.useState<ContentVersionStatus>("selected");
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);

  const applyVersion = React.useCallback((next: ContentVersion) => {
    setVersion(next);
    setTargetStatus(next.status);
    hydrateVersion(next, {
      setDraftText,
      setFormat,
      setPlannedDate,
      setPlannedTime,
      setActualDate,
      setActualTime,
      setPostUrl,
      setReviewDueDate,
      setLearningNote,
      setMetrics,
    });
  }, []);

  const loadVersion = React.useCallback(async () => {
    try {
      const result = await browserApi.content.getVersion(versionId);
      applyVersion(result.version);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      setIsLoading(false);
    }
  }, [applyVersion, versionId]);

  React.useEffect(() => {
    let active = true;
    const initialize = async () => {
      try {
        const result = await browserApi.content.getVersion(versionId);
        if (active) applyVersion(result.version);
      } catch (loadError) {
        if (active) setError(getErrorMessage(loadError));
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void initialize();
    return () => {
      active = false;
    };
  }, [applyVersion, versionId]);

  const fetchLatestAfterConflict = async () => {
    const result = await browserApi.content.getVersion(versionId);
    setConflictVersion(result.version);
  };

  const saveDraft = async (event?: React.FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    if (!version) return;
    setIsSaving(true);
    setError(null);
    setSuccess(null);
    const timeZone = getTimeZone();
    const input = {
      expectedRevision: version.revision,
      format: format.trim() || null,
      draftText,
      plannedDate: plannedDate || null,
      plannedTime: plannedTime || null,
      actualDate: actualDate || null,
      actualTime: actualTime || null,
      ...(timeZone ? { timeZone } : {}),
      postUrl: postUrl.trim() || null,
      ...(reviewDueDate !== (version.reviewDueDate ?? "")
        ? { reviewDueDate: reviewDueDate || null }
        : {}),
      learningNote: learningNote.trim() || null,
    };
    try {
      const result = await browserApi.content.updateVersion(version.id, input);
      applyVersion(result.version);
      setConflictVersion(null);
      setSuccess("Your draft and details are saved.");
    } catch (saveError) {
      if (saveError instanceof ApiError && saveError.status === 409) {
        try {
          await fetchLatestAfterConflict();
        } catch (refreshError) {
          setError(
            `Your unsaved text is still here, but the latest version could not be loaded. ${getErrorMessage(refreshError)}`,
          );
        }
      } else {
        setError(getErrorMessage(saveError));
      }
    } finally {
      setIsSaving(false);
    }
  };

  const loadSavedDraft = () => {
    if (!conflictVersion) return;
    applyVersion(conflictVersion);
    setConflictVersion(null);
    setConfirmLoadDraft(false);
    setError(null);
  };

  const saveLocalDraftOverLatest = async () => {
    if (!version || !conflictVersion) return;
    setIsSaving(true);
    setError(null);
    try {
      const timeZone = getTimeZone();
      const result = await browserApi.content.updateVersion(version.id, {
        expectedRevision: conflictVersion.revision,
        format: format.trim() || null,
        draftText,
        plannedDate: plannedDate || null,
        plannedTime: plannedTime || null,
        actualDate: actualDate || null,
        actualTime: actualTime || null,
        ...(timeZone ? { timeZone } : {}),
        postUrl: postUrl.trim() || null,
        ...(reviewDueDate !== (conflictVersion.reviewDueDate ?? "")
          ? { reviewDueDate: reviewDueDate || null }
          : {}),
        learningNote: learningNote.trim() || null,
      });
      applyVersion(result.version);
      setConflictVersion(null);
      setSuccess("Your local draft is saved over the latest version.");
    } catch (saveError) {
      if (saveError instanceof ApiError && saveError.status === 409) {
        try {
          await fetchLatestAfterConflict();
        } catch (refreshError) {
          setError(getErrorMessage(refreshError));
        }
      } else {
        setError(getErrorMessage(saveError));
      }
    } finally {
      setIsSaving(false);
    }
  };

  const transition = async () => {
    if (!version) return;
    setIsTransitioning(true);
    setError(null);
    setSuccess(null);
    const timeZone = getTimeZone();
    try {
      const result = await browserApi.content.transitionVersion(version.id, {
        status: targetStatus,
        plannedDate: plannedDate || null,
        plannedTime: plannedTime || null,
        actualDate: actualDate || null,
        actualTime: actualTime || null,
        ...(timeZone ? { timeZone } : {}),
        postUrl: postUrl.trim() || null,
        learningNote: learningNote.trim() || null,
      });
      applyVersion(result.version);
      setSuccess(`Version moved to ${targetStatus}.`);
    } catch (transitionError) {
      setError(getErrorMessage(transitionError));
    } finally {
      setIsTransitioning(false);
    }
  };

  const saveResults = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!version) return;
    setIsSavingResults(true);
    setError(null);
    setSuccess(null);
    try {
      const result = await browserApi.content.saveResults(version.id, {
        learningNote: learningNote.trim() || null,
        metrics: metrics
          .filter((metric) => metric.name.trim() && metric.value !== "")
          .map((metric) => ({
            name: metric.name.trim(),
            value: Number(metric.value),
          })),
      });
      applyVersion(result.version);
      setSuccess("Your results are saved.");
    } catch (saveError) {
      setError(getErrorMessage(saveError));
    } finally {
      setIsSavingResults(false);
    }
  };

  const toggleChecklistItem = async (itemId: string, checked: boolean) => {
    if (!version) return;
    setVersion((current) =>
      current
        ? {
            ...current,
            checklist: current.checklist.map((item) =>
              item.itemId === itemId ? { ...item, checked } : item,
            ),
          }
        : current,
    );
    try {
      await browserApi.content.setChecklist(version.id, itemId, checked);
    } catch (toggleError) {
      setError(getErrorMessage(toggleError));
      setVersion((current) =>
        current
          ? {
              ...current,
              checklist: current.checklist.map((item) =>
                item.itemId === itemId ? { ...item, checked: !checked } : item,
              ),
            }
          : current,
      );
    }
  };

  const archiveVersion = async () => {
    if (!version) return;
    setIsArchiving(true);
    try {
      await browserApi.content.archiveVersion(version.id);
      router.push("/content/board");
    } catch (archiveError) {
      setError(getErrorMessage(archiveError));
    } finally {
      setIsArchiving(false);
      setConfirmArchive(false);
    }
  };

  if (isLoading) {
    return (
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.6fr)]" aria-busy="true">
        <div className="h-[36rem] animate-pulse rounded-xl border bg-card" />
        <div className="h-72 animate-pulse rounded-xl border bg-card" />
      </div>
    );
  }

  if (error && !version) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
          <p role="alert" className="text-sm text-destructive">{error}</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setIsLoading(true);
              setError(null);
              void loadVersion();
            }}
          >
            Try again
          </Button>
          <Button asChild variant="link"><Link href="/content/ideas">Back to ideas</Link></Button>
        </CardContent>
      </Card>
    );
  }
  if (!version) return null;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <Button asChild variant="ghost" size="sm" className="-ml-2 gap-2">
            <Link href="/content/ideas">
              <ArrowLeft aria-hidden="true" className="size-4" />
              Back to ideas
            </Link>
          </Button>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            {version.channel.name} · {version.status}
          </p>
          <h1 className="max-w-3xl text-3xl font-semibold tracking-tight">
            {version.idea.title}
          </h1>
          <p className="text-sm text-muted-foreground">
            A dedicated space for this channel version. Save explicitly, your changes are not sent until you do.
          </p>
        </div>
        <Button type="button" variant="outline" className="gap-2" onClick={() => setConfirmArchive(true)}>
          <Archive aria-hidden="true" className="size-4" />
          Archive version
        </Button>
      </header>

      {error && <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
      {success && <p role="status" aria-live="polite" className="rounded-lg border bg-muted/40 p-3 text-sm">{success}</p>}

      {conflictVersion && (
        <Card className="border-destructive/40">
          <CardHeader>
            <CardTitle className="text-base">This draft changed elsewhere</CardTitle>
            <CardDescription>
              Your text is still in the editor. Choose which version to keep. Nothing will be replaced without your choice.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button type="button" variant="outline" onClick={() => setConfirmLoadDraft(true)}>
              Load saved draft
            </Button>
            <Button type="button" onClick={() => void saveLocalDraftOverLatest()} disabled={isSaving}>
              {isSaving ? "Saving…" : "Save my draft over it"}
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.6fr)]">
        <div className="order-1 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Draft</CardTitle>
              <CardDescription>
                Plain text keeps your line breaks intact. Maximum 50,000 characters.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={saveDraft} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="version-format">Format</Label>
                  <Input
                    id="version-format"
                    value={format}
                    onChange={(event) => setFormat(event.target.value)}
                    placeholder="For example, short post or newsletter"
                    disabled={isSaving}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="version-draft">Draft text</Label>
                  <textarea
                    id="version-draft"
                    value={draftText}
                    onChange={(event) => setDraftText(event.target.value)}
                    maxLength={50000}
                    rows={20}
                    disabled={isSaving}
                    className="w-full resize-y rounded-md border border-input bg-background px-3 py-3 text-sm leading-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <p className="text-right text-xs text-muted-foreground" aria-live="polite">
                    {draftText.length.toLocaleString()} of 50,000 characters
                  </p>
                </div>

                <div className="grid gap-4 border-t pt-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="version-planned-date">Planned date</Label>
                    <Input id="version-planned-date" type="date" value={plannedDate} onChange={(event) => setPlannedDate(event.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="version-planned-time">Planned time</Label>
                    <Input id="version-planned-time" type="time" value={plannedTime} onChange={(event) => setPlannedTime(event.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="version-actual-date">Actual publication date</Label>
                    <Input id="version-actual-date" type="date" value={actualDate} onChange={(event) => setActualDate(event.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="version-actual-time">Actual publication time</Label>
                    <Input id="version-actual-time" type="time" value={actualTime} onChange={(event) => setActualTime(event.target.value)} />
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="version-post-url">Published post URL</Label>
                    <Input id="version-post-url" type="url" value={postUrl} onChange={(event) => setPostUrl(event.target.value)} placeholder="https://example.com/post" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="version-review-date">Review date</Label>
                    <Input id="version-review-date" type="date" value={reviewDueDate} onChange={(event) => setReviewDueDate(event.target.value)} />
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
                      onChange={(event) => setLearningNote(event.target.value)}
                      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                  <p className="text-xs text-muted-foreground">Saved revision {version.revision}</p>
                  <Button type="submit" className="gap-2" disabled={isSaving}>
                    <Save aria-hidden="true" className="size-4" />
                    {isSaving ? "Saving…" : "Save draft and details"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Workflow stage</CardTitle>
              <CardDescription>
                Change stages explicitly. Required date, URL, and review details are checked before the move.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-end gap-3">
              <div className="min-w-52 space-y-2">
                <Label htmlFor="version-stage">Move to</Label>
                <select
                  id="version-stage"
                  value={targetStatus}
                  onChange={(event) => setTargetStatus(event.target.value as ContentVersionStatus)}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {STAGES.map((stage) => <option key={stage.value} value={stage.value}>{stage.label}</option>)}
                </select>
              </div>
              <Button type="button" onClick={() => void transition()} disabled={isTransitioning || targetStatus === version.status}>
                {isTransitioning ? "Updating…" : "Update stage"}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Results and review</CardTitle>
              <CardDescription>
                Metrics are optional. A learning note is needed to mark work Reviewed.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={saveResults} className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {metrics.map((metric, index) => (
                    <div key={metric.id} className="space-y-2">
                      <Label htmlFor={`metric-${metric.id}`}>{metric.name || "Custom metric"}</Label>
                      <div className="flex gap-2">
                        {index >= STANDARD_METRICS.length && (
                          <Input
                            aria-label="Custom metric name"
                            value={metric.name}
                            onChange={(event) =>
                              setMetrics((current) =>
                                current.map((item) =>
                                  item.id === metric.id ? { ...item, name: event.target.value } : item,
                                ),
                              )
                            }
                            placeholder="Metric name"
                          />
                        )}
                        <Input
                          id={`metric-${metric.id}`}
                          type="number"
                          min="0"
                          step={index < STANDARD_METRICS.length ? "1" : "any"}
                          value={metric.value}
                          onChange={(event) =>
                            setMetrics((current) =>
                              current.map((item) =>
                                item.id === metric.id ? { ...item, value: event.target.value } : item,
                              ),
                            )
                          }
                          aria-label={`${metric.name || "Custom metric"} value`}
                        />
                        {index >= STANDARD_METRICS.length && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Remove ${metric.name || "custom metric"}`}
                            onClick={() => setMetrics((current) => current.filter((item) => item.id !== metric.id))}
                          >
                            <Trash2 aria-hidden="true" className="size-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-2"
                  onClick={() => {
                    nextMetricId.current += 1;
                    setMetrics((current) => [
                      ...current,
                      { id: nextMetricId.current, name: "", value: "" },
                    ]);
                  }}
                >
                  <Plus aria-hidden="true" className="size-4" />
                  Add custom metric
                </Button>
                <div className="flex justify-end border-t pt-4">
                  <Button type="submit" variant="outline" disabled={isSavingResults}>
                    {isSavingResults ? "Saving results…" : "Save results"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>

        <aside className="order-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Idea context</CardTitle>
              <CardDescription>
                Keep the source close while you adapt this version for {version.channel.name}.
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
                  <p className="mt-1 text-sm text-muted-foreground">{version.idea.pillar.name}</p>
                </div>
              )}
              {version.idea.evidenceNote && (
                <div>
                  <h2 className="text-sm font-semibold">Evidence note</h2>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{version.idea.evidenceNote}</p>
                </div>
              )}
              {version.idea.evidenceLinks.length > 0 && (
                <div>
                  <h2 className="text-sm font-semibold">Evidence links</h2>
                  <ul className="mt-2 space-y-2">
                    {version.idea.evidenceLinks.map((link) => (
                      <li key={link.id}>
                        <a href={link.url} target="_blank" rel="noreferrer" className="break-all text-sm text-primary underline-offset-4 hover:underline">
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
              <CardDescription>Advisory reminders copied from your settings.</CardDescription>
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
                          onChange={(event) => void toggleChecklistItem(item.itemId, event.target.checked)}
                          className="mt-0.5 size-4 rounded border-input accent-primary focus-visible:ring-2 focus-visible:ring-ring"
                        />
                        <span className={item.checked ? "text-muted-foreground line-through" : ""}>{item.label}</span>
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
        </aside>
      </div>

      <ConfirmDialog
        open={confirmLoadDraft}
        onOpenChange={setConfirmLoadDraft}
        title="Load the saved draft?"
        description="This replaces the unsaved text and details in your editor with the latest saved version."
        confirmLabel="Load saved draft"
        onConfirm={loadSavedDraft}
      />
      <ConfirmDialog
        open={confirmArchive}
        onOpenChange={(open) => {
          if (!isArchiving) setConfirmArchive(open);
        }}
        title="Archive this version?"
        description="It will leave active views and weekly progress. You can restore it from the board."
        confirmLabel={isArchiving ? "Archiving…" : "Archive version"}
        confirmDisabled={isArchiving}
        cancelDisabled={isArchiving}
        onConfirm={() => void archiveVersion()}
      />
    </div>
  );
}
