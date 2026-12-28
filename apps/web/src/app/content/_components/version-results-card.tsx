"use client";

import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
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
import { STANDARD_METRICS, type MetricDraft } from "./version-editor-utils";

interface VersionResultsCardProps {
  metrics: MetricDraft[];
  onMetricsChange: React.Dispatch<React.SetStateAction<MetricDraft[]>>;
  isSavingResults: boolean;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}

export function VersionResultsCard({
  metrics,
  onMetricsChange,
  isSavingResults,
  onSubmit,
}: VersionResultsCardProps) {
  const nextMetricId = React.useRef(10);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Results and review</CardTitle>
        <CardDescription>
          Metrics and the learning note are optional and can be edited at any
          time.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {metrics.map((metric, index) => (
              <div key={metric.id} className="space-y-2">
                <Label htmlFor={`metric-${metric.id}`}>
                  {metric.name || "Custom metric"}
                </Label>
                <div className="flex gap-2">
                  {index >= STANDARD_METRICS.length && (
                    <Input
                      aria-label="Custom metric name"
                      value={metric.name}
                      onChange={(event) =>
                        onMetricsChange((current) =>
                          current.map((item) =>
                            item.id === metric.id
                              ? { ...item, name: event.target.value }
                              : item,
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
                      onMetricsChange((current) =>
                        current.map((item) =>
                          item.id === metric.id
                            ? { ...item, value: event.target.value }
                            : item,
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
                      onClick={() =>
                        onMetricsChange((current) =>
                          current.filter((item) => item.id !== metric.id),
                        )
                      }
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
              onMetricsChange((current) => [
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
  );
}
