"use client";

import type { ContentVersion, ContentVersionStatus } from "@/lib/api/contracts";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { STAGES } from "./version-editor-utils";

interface VersionWorkflowCardProps {
  version: ContentVersion;
  targetStatus: ContentVersionStatus;
  onTargetStatusChange: (status: ContentVersionStatus) => void;
  isTransitioning: boolean;
  onTransition: () => void;
}

export function VersionWorkflowCard({
  version,
  targetStatus,
  onTargetStatusChange,
  isTransitioning,
  onTransition,
}: VersionWorkflowCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Workflow stage</CardTitle>
        <CardDescription>
          Change stages explicitly. Required date, URL, and review details are
          checked before the move.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-end gap-3">
        <div className="min-w-52 space-y-2">
          <Label htmlFor="version-stage">Move to</Label>
          <select
            id="version-stage"
            value={targetStatus}
            onChange={(event) =>
              onTargetStatusChange(event.target.value as ContentVersionStatus)
            }
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {STAGES.map((stage) => (
              <option key={stage.value} value={stage.value}>
                {stage.label}
              </option>
            ))}
          </select>
        </div>
        <Button
          type="button"
          onClick={onTransition}
          disabled={isTransitioning || targetStatus === version.status}
        >
          {isTransitioning ? "Updating…" : "Update stage"}
        </Button>
      </CardContent>
    </Card>
  );
}
