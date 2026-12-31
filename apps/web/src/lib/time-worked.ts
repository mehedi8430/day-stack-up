import { addDays, format } from "date-fns";
import {
  formatDayShort,
  getMonthBuckets,
  getWeekChunks,
  getYearDays,
  toKey,
} from "@/lib/date";
import type { PlannerTask } from "@/lib/planner-types";

export type TimeWorkedGranularity = "day" | "week";
export type TimeWorkedYearGranularity = "month" | "week";

export const TIME_WORKED_TRAILING_WEEKS = 52;

export interface TimeWorkedPoint {
  date?: string;
  month?: string;
  week?: string;
  full: string;
  hours: number;
  mins: number;
}

interface BuildTimeWorkedDataArgs {
  view: "month" | "week" | "year";
  yearCursor: number;
  days: Date[];
  tasks: PlannerTask[];
  monthGranularity?: TimeWorkedGranularity;
  weekGranularity?: TimeWorkedGranularity;
  yearGranularity?: TimeWorkedYearGranularity;
}

function workedMinutes(tasks: PlannerTask[], date: string): number {
  return tasks
    .filter((task) => task.date === date)
    .reduce((sum, task) => sum + (task.durationMinutes ?? 0), 0);
}

export function getActualWorkedMinutes(
  tasks: PlannerTask[],
  date: string,
): number {
  return workedMinutes(tasks, date);
}

export function getActualDeepWorkMinutes(
  tasks: PlannerTask[],
  date: string,
): number {
  return tasks
    .filter((task) => task.date === date && task.isDeepWork)
    .reduce((sum, task) => sum + (task.durationMinutes ?? 0), 0);
}

export function getDeepWorkPercent(
  deepWorkMinutes: number,
  totalMinutes: number,
): number {
  if (totalMinutes <= 0) return 0;
  return Math.round((deepWorkMinutes / totalMinutes) * 100);
}

function toHours(mins: number): number {
  return Math.round((mins / 60) * 10) / 10;
}

function point(full: string, mins: number): TimeWorkedPoint {
  return { full, hours: toHours(mins), mins };
}

function formatWeekRange(start: Date, end: Date): string {
  if (start.getFullYear() === end.getFullYear()) {
    return `${format(start, "MMM d")}–${format(end, "MMM d, yyyy")}`;
  }
  return `${format(start, "MMM d, yyyy")}–${format(end, "MMM d, yyyy")}`;
}

export function buildTimeWorkedData({
  view,
  yearCursor,
  days,
  tasks,
  monthGranularity = "week",
  weekGranularity = "day",
  yearGranularity = "month",
}: BuildTimeWorkedDataArgs): TimeWorkedPoint[] {
  if (view === "year") {
    if (yearGranularity === "week") {
      // Saturday-start weeks that overlap the year. The first and last chunks
      // hold only the year's days, so the bars still sum to the year total.
      return getWeekChunks(getYearDays(yearCursor)).map((chunk) => {
        const weekStart = chunk[0];
        const weekEnd = chunk[chunk.length - 1];
        const mins = chunk.reduce(
          (sum, d) => sum + workedMinutes(tasks, toKey(d)),
          0,
        );
        return {
          ...point(
            `${format(weekStart, "MMM d")}–${format(
              weekEnd,
              "MMM d, yyyy",
            )} (days in this year)`,
            mins,
          ),
          week: format(weekStart, "MMM d"),
        };
      });
    }

    return getMonthBuckets(yearCursor).map((monthDays, m) => {
      const mins = monthDays.reduce(
        (sum, d) => sum + workedMinutes(tasks, toKey(d)),
        0,
      );
      return {
        ...point(format(new Date(yearCursor, m, 1), "MMMM yyyy"), mins),
        month: format(new Date(yearCursor, m, 1), "MMM"),
      };
    });
  }

  if (view === "month" && monthGranularity === "week") {
    // Saturday-start weeks that overlap the month; each bar counts only
    // the month's days inside its week, so bars still sum to the month.
    return getWeekChunks(days).map((chunk) => {
      const weekStart = chunk[0];
      const mins = chunk.reduce(
        (sum, d) => sum + workedMinutes(tasks, toKey(d)),
        0,
      );
      return {
        ...point(
          `${format(weekStart, "MMM d")}–${format(
            chunk[chunk.length - 1],
            "MMM d",
          )} (days in this month)`,
          mins,
        ),
        week: format(weekStart, "MMM d"),
      };
    });
  }

  if (view === "week" && weekGranularity === "week") {
    if (days.length === 0) return [];
    // The last 52 Saturday-start weeks ending with the selected week.
    const firstWeekStart = addDays(
      days[0],
      -(TIME_WORKED_TRAILING_WEEKS - 1) * 7,
    );
    return Array.from({ length: TIME_WORKED_TRAILING_WEEKS }, (_, index) => {
      const weekStart = addDays(firstWeekStart, index * 7);
      const weekEnd = addDays(weekStart, 6);
      let mins = 0;
      for (let dayOffset = 0; dayOffset < 7; dayOffset += 1) {
        mins += workedMinutes(tasks, toKey(addDays(weekStart, dayOffset)));
      }
      return {
        ...point(formatWeekRange(weekStart, weekEnd), mins),
        week: format(weekStart, "MMM d"),
      };
    });
  }

  return days.map((d) => {
    const mins = workedMinutes(tasks, toKey(d));
    return {
      ...point(format(d, "MMM d"), mins),
      date: formatDayShort(d),
    };
  });
}
