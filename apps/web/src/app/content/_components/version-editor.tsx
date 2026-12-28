"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { browserApi } from "@/lib/api/browser";
import type { ContentVersion, ContentVersionStatus } from "@/lib/api/contracts";
import { ApiError } from "@/lib/api/request";
import { VersionDraftCard } from "./version-draft-card";
import { VersionResultsCard } from "./version-results-card";
import { VersionSidebar } from "./version-sidebar";
import { VersionWorkflowCard } from "./version-workflow-card";
import {
  getErrorMessage,
  getTimeZone,
  hydrateVersion,
  type MetricDraft,
} from "./version-editor-utils";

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
  const [conflictVersion, setConflictVersion] =
    React.useState<ContentVersion | null>(null);
  const [confirmLoadDraft, setConfirmLoadDraft] = React.useState(false);
  const [confirmArchive, setConfirmArchive] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);
  const [isSavingResults, setIsSavingResults] = React.useState(false);
  const [isTransitioning, setIsTransitioning] = React.useState(false);
  const [isArchiving, setIsArchiving] = React.useState(false);
  const [targetStatus, setTargetStatus] =
    React.useState<ContentVersionStatus>("selected");
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);

  const showError = React.useCallback((message: string) => {
    setError(message);
    toast.error(message);
  }, []);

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
      showError(getErrorMessage(loadError));
    } finally {
      setIsLoading(false);
    }
  }, [applyVersion, showError, versionId]);

  React.useEffect(() => {
    let active = true;
    const initialize = async () => {
      try {
        const result = await browserApi.content.getVersion(versionId);
        if (active) applyVersion(result.version);
      } catch (loadError) {
        if (active) showError(getErrorMessage(loadError));
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void initialize();
    return () => {
      active = false;
    };
  }, [applyVersion, showError, versionId]);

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
          showError(
            `Your unsaved text is still here, but the latest version could not be loaded. ${getErrorMessage(refreshError)}`,
          );
        }
      } else {
        showError(getErrorMessage(saveError));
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
          showError(getErrorMessage(refreshError));
        }
      } else {
        showError(getErrorMessage(saveError));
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
      showError(getErrorMessage(transitionError));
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
      showError(getErrorMessage(saveError));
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
      showError(getErrorMessage(toggleError));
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
      showError(getErrorMessage(archiveError));
    } finally {
      setIsArchiving(false);
      setConfirmArchive(false);
    }
  };

  if (isLoading) {
    return (
      <div
        className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.6fr)]"
        aria-busy="true"
      >
        <div className="h-[36rem] animate-pulse rounded-xl border bg-card" />
        <div className="h-72 animate-pulse rounded-xl border bg-card" />
      </div>
    );
  }

  if (error && !version) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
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
          <Button asChild variant="link">
            <Link href="/content/ideas">Back to ideas</Link>
          </Button>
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
            A dedicated space for this channel version. Save explicitly, your
            changes are not sent until you do.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          className="gap-2"
          onClick={() => setConfirmArchive(true)}
        >
          <Archive aria-hidden="true" className="size-4" />
          Archive version
        </Button>
      </header>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {success && (
        <p
          role="status"
          aria-live="polite"
          className="rounded-lg border bg-muted/40 p-3 text-sm"
        >
          {success}
        </p>
      )}

      {conflictVersion && (
        <Card className="border-destructive/40">
          <CardHeader>
            <CardTitle className="text-base">
              This draft changed elsewhere
            </CardTitle>
            <CardDescription>
              Your text is still in the editor. Choose which version to keep.
              Nothing will be replaced without your choice.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmLoadDraft(true)}
            >
              Load saved draft
            </Button>
            <Button
              type="button"
              onClick={() => void saveLocalDraftOverLatest()}
              disabled={isSaving}
            >
              {isSaving ? "Saving…" : "Save my draft over it"}
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.6fr)]">
        <div className="order-1 space-y-6">
          <VersionDraftCard
            version={version}
            format={format}
            onFormatChange={setFormat}
            draftText={draftText}
            onDraftTextChange={setDraftText}
            plannedDate={plannedDate}
            onPlannedDateChange={setPlannedDate}
            plannedTime={plannedTime}
            onPlannedTimeChange={setPlannedTime}
            actualDate={actualDate}
            onActualDateChange={setActualDate}
            actualTime={actualTime}
            onActualTimeChange={setActualTime}
            postUrl={postUrl}
            onPostUrlChange={setPostUrl}
            reviewDueDate={reviewDueDate}
            onReviewDueDateChange={setReviewDueDate}
            learningNote={learningNote}
            onLearningNoteChange={setLearningNote}
            isSaving={isSaving}
            onSubmit={saveDraft}
          />
          <VersionWorkflowCard
            version={version}
            targetStatus={targetStatus}
            onTargetStatusChange={setTargetStatus}
            isTransitioning={isTransitioning}
            onTransition={() => void transition()}
          />
          <VersionResultsCard
            metrics={metrics}
            onMetricsChange={setMetrics}
            isSavingResults={isSavingResults}
            onSubmit={saveResults}
          />
        </div>

        <aside className="order-2 space-y-6">
          <VersionSidebar
            version={version}
            onToggleChecklist={(itemId, checked) =>
              void toggleChecklistItem(itemId, checked)
            }
          />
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
