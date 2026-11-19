"use client";

import { format, isToday, isTomorrow, isYesterday, parseISO } from "date-fns";
import { CalendarRange, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePlannerStore } from "@/stores/planner.store";
import { runPlannerAction } from "./planner-feedback";

export function PlannerHeader({
  isWeekStripOpen,
  onOpenWeekStrip,
}: {
  isWeekStripOpen: boolean;
  onOpenWeekStrip: () => void;
}) {
  const selectedDate = usePlannerStore((s) => s.selectedDate);
  const changeDay = usePlannerStore((s) => s.changeDay);
  const goToToday = usePlannerStore((s) => s.goToToday);

  const date = selectedDate ? parseISO(`${selectedDate}T12:00:00`) : null;

  if (!date || Number.isNaN(date.getTime())) return null;

  return (
    <header className="sticky top-14 z-20 flex flex-col gap-5 border-b bg-background/95 pb-6 pt-4 backdrop-blur sm:flex-row sm:items-end sm:justify-between sm:pt-8">
      <div>
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
          {format(date, "EEEE, MMMM d, yyyy")}
        </h1>
        <p className="mt-2 max-w-xl text-sm text-muted-foreground">
          Choose a day, add a few focused tasks, and keep track of your
          progress.
        </p>
      </div>
      <div className="flex items-center gap-2">
        {!isWeekStripOpen && (
          <Button variant="outline" className="gap-2" onClick={onOpenWeekStrip}>
            <CalendarRange className="hidden sm:inline h-4 w-4" />
            <span className="">Weekly planner</span>
          </Button>
        )}
        <div className="flex items-center gap-1 rounded-lg border bg-card p-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={() =>
              runPlannerAction(changeDay(-1), {
                fallback: "Failed to load planner",
              })
            }
            aria-label="Previous day"
            title="Previous day"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant={isToday(date) ? "secondary" : "ghost"}
            size="sm"
            onClick={() =>
              runPlannerAction(goToToday(), {
                fallback: "Failed to load planner",
              })
            }
          >
            {isToday(date)
              ? "Today"
              : isTomorrow(date)
                ? "Tomorrow"
                : isYesterday(date)
                  ? "Yesterday"
                  : format(date, "EEE, MMM d")}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() =>
              runPlannerAction(changeDay(1), {
                fallback: "Failed to load planner",
              })
            }
            aria-label="Next day"
            title="Next day"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </header>
  );
}
