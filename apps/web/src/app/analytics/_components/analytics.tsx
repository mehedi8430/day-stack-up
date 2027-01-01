"use client";

import * as React from "react";
import Link from "next/link";
import { eachDayOfInterval, format, startOfDay, subDays } from "date-fns";
import { BarChart3 } from "lucide-react";
import {
  getMonthDays,
  getWeekDays,
  getYearDays,
  getMonthBuckets,
  toKey,
  getLevel,
  computeStreaks,
  formatDayShort,
  shiftWeek,
} from "@/lib/date";
import { getCategory, Habit, isHabitActive } from "@/lib/types";
import type { CompletionRow } from "@/lib/api/contracts";
import { PlannerTask } from "@/lib/planner-types";
import { browserApi } from "@/lib/api/browser";
import { TIME_WORKED_TRAILING_WEEKS } from "@/lib/time-worked";
import { AnalyticsView } from "./analytics-types";
import { AnalyticsHeader } from "./analytics-header";
import { SummaryCards } from "./summary-cards";
import { TimeWorkedChart } from "./time-worked-chart";
import {
  MonthlyCompletionChart,
  MonthlyCompletionPoint,
} from "./monthly-completion-chart";
import { PerHabitChart, PerHabitPoint } from "./per-habit-chart";
import { DailyScoreChart, DailyScorePoint } from "./daily-score-chart";
import { StreaksPanel, StreakRow } from "./streaks-panel";
import { Heatmap, HeatCell } from "./heatmap";
import { HabitStabilityPanel } from "./habit-stability-panel";
import {
  buildCompletionMap,
  buildScheduleTimelines,
  computeHabitPeriodMetric,
  computeRangeRate,
  getLastEligibleDateForHabit,
  getProgressPeriod,
  isHabitEligibleOn,
  summarizeMetrics,
} from "@/lib/habit-progress";
import type { HabitScheduleRow } from "@/types/habit-progress-types";
import { computeHabitStability } from "@/lib/habit-analytics";
import type { WorkGoalSettings } from "@/lib/settings";

interface AnalyticsProps {
  initialHabits: Habit[];
  initialCompletions: CompletionRow[];
  initialSchedules: HabitScheduleRow[];
  initialPlannerTasks: PlannerTask[];
  workGoals: WorkGoalSettings;
}

export function Analytics({
  initialHabits,
  initialCompletions,
  initialSchedules,
  initialPlannerTasks,
  workGoals,
}: AnalyticsProps) {
  const [cursor, setCursor] = React.useState<Date>(() => new Date());
  const [yearCursor, setYearCursor] = React.useState<number>(
    new Date().getFullYear(),
  );
  const [view, setView] = React.useState<AnalyticsView>("week");
  const [plannerTasks, setPlannerTasks] =
    React.useState<PlannerTask[]>(initialPlannerTasks);
  const [today] = React.useState(() => new Date());

  const monthDays = React.useMemo(
    () => getMonthDays(cursor.getFullYear(), cursor.getMonth()),
    [cursor],
  );
  const weekDays = React.useMemo(() => getWeekDays(cursor), [cursor]);

  const days = view === "month" ? monthDays : weekDays;

  const [from, to] = React.useMemo(() => {
    if (view === "year") {
      return [
        format(new Date(yearCursor, 0, 1), "yyyy-MM-dd"),
        format(new Date(yearCursor, 11, 31), "yyyy-MM-dd"),
      ];
    }
    if (view === "week") {
      if (weekDays.length === 0) return ["", ""];
      const trailingStart = shiftWeek(
        weekDays[0],
        -(TIME_WORKED_TRAILING_WEEKS - 1),
      );
      return [
        toKey(trailingStart),
        toKey(weekDays[weekDays.length - 1]),
      ];
    }
    if (days.length === 0) return ["", ""];
    return [toKey(days[0]), toKey(days[days.length - 1])];
  }, [view, yearCursor, days, weekDays]);

  const requestedRangeKey = `${from}|${to}`;
  const [loadedRangeKey, setLoadedRangeKey] =
    React.useState(requestedRangeKey);
  const isLoadingPlannerTasks = loadedRangeKey !== requestedRangeKey;

  React.useEffect(() => {
    if (!from || !to) return;
    let cancelled = false;
    const requestedKey = `${from}|${to}`;
    browserApi.planner
      .getTasks(from, to)
      .then((res) => {
        if (!cancelled) {
          setPlannerTasks(res.tasks);
          setLoadedRangeKey(requestedKey);
        }
      })
      .catch(() => {
        if (!cancelled) setLoadedRangeKey(requestedKey);
      });
    return () => {
      cancelled = true;
    };
  }, [from, to]);

  const sortedHabits = React.useMemo(
    () => [...initialHabits].sort((a, b) => a.order - b.order),
    [initialHabits],
  );

  const completions = React.useMemo(
    () => buildCompletionMap(initialCompletions),
    [initialCompletions],
  );
  const timelines = React.useMemo(
    () => buildScheduleTimelines(initialSchedules),
    [initialSchedules],
  );
  const completionsThroughToday = React.useMemo(() => {
    const todayKey = toKey(today);
    return Object.fromEntries(
      Object.entries(completions).filter(([key, completed]) => {
        const completionDate = key.slice(key.lastIndexOf("__") + 2);
        return completed && completionDate <= todayKey;
      }),
    );
  }, [completions, today]);
  const selectedPeriod = React.useMemo(
    () => getProgressPeriod(view === "week" ? "week" : "month", cursor, today),
    [view, cursor, today],
  );
  const selectedMetrics = React.useMemo(
    () =>
      sortedHabits.map((habit) =>
        computeHabitPeriodMetric(habit, timelines, completions, selectedPeriod),
      ),
    [sortedHabits, timelines, completions, selectedPeriod],
  );
  const overallMetric = React.useMemo(
    () => summarizeMetrics(selectedMetrics),
    [selectedMetrics],
  );

  const perHabitData: PerHabitPoint[] = sortedHabits.flatMap(
    (habit, index): PerHabitPoint[] => {
      const metric = selectedMetrics[index];
      if (!metric || metric.target <= 0) return [];
      return [
        {
          name: habit.name,
          days: metric.completed,
          total: metric.target,
          fill: getCategory(habit.category).color,
        },
      ];
    },
  );

  const dailyData: DailyScorePoint[] = days.map((d) => {
    const metric =
      toKey(d) > toKey(today)
        ? null
        : computeRangeRate(sortedHabits, timelines, completions, [d]);
    return {
      date: formatDayShort(d),
      full: format(d, "MMM d"),
      score: metric?.percentage == null ? null : Math.round(metric.percentage),
    };
  });

  const todayStart = React.useMemo(() => startOfDay(today), [today]);
  const earliestHabitDay = sortedHabits.reduce((earliest, habit) => {
    const createdOn = habit.createdAt.slice(0, 10);
    return createdOn < earliest ? createdOn : earliest;
  }, toKey(todayStart));
  const allTimeStreakDays = React.useMemo(
    () =>
      toKey(todayStart) < earliestHabitDay
        ? []
        : eachDayOfInterval({
            start: new Date(`${earliestHabitDay}T12:00:00`),
            end: todayStart,
          }),
    [earliestHabitDay, todayStart],
  );
  const streaks: StreakRow[] = sortedHabits.map((habit) => ({
    habit,
    current: (() => {
      const streakEnd = getLastEligibleDateForHabit(habit, todayStart);
      const currentStreakEnd = completions[`${habit.id}__${toKey(streakEnd)}`]
        ? streakEnd
        : subDays(streakEnd, 1);
      return computeStreaks(
        habit.id,
        completions,
        allTimeStreakDays.filter(
          (day) =>
            isHabitEligibleOn(habit, day) &&
            toKey(day) <= toKey(currentStreakEnd),
        ),
      ).current;
    })(),
    best: computeStreaks(
      habit.id,
      completions,
      allTimeStreakDays.filter((day) => isHabitEligibleOn(habit, day)),
    ).best,
  }));

  const yearDays = React.useMemo(() => getYearDays(yearCursor), [yearCursor]);
  const monthBuckets = React.useMemo(
    () => getMonthBuckets(yearCursor),
    [yearCursor],
  );
  const yearStart = yearDays[0];
  const yearOverallMetric = React.useMemo(() => {
    if (toKey(yearStart) > toKey(today)) {
      return { completed: 0, target: 0, percentage: null };
    }
    return computeRangeRate(
      sortedHabits,
      timelines,
      completionsThroughToday,
      yearDays,
    );
  }, [
    yearStart,
    today,
    sortedHabits,
    timelines,
    completionsThroughToday,
    yearDays,
  ]);
  const monthlyChartData: MonthlyCompletionPoint[] = monthBuckets.map(
    (monthDaysArr, m) => {
      const period = getProgressPeriod("month", monthDaysArr[0], today);
      const metric = summarizeMetrics(
        sortedHabits.map((habit) =>
          computeHabitPeriodMetric(habit, timelines, completions, period),
        ),
      );
      return {
        month: format(new Date(yearCursor, m, 1), "MMM"),
        score:
          metric.percentage === null ? null : Math.round(metric.percentage),
      };
    },
  );

  const consistencyDays = React.useMemo(
    () =>
      eachDayOfInterval({
        start: subDays(todayStart, 29),
        end: todayStart,
      }),
    [todayStart],
  );
  const previousConsistencyDays = React.useMemo(
    () =>
      eachDayOfInterval({
        start: subDays(todayStart, 59),
        end: subDays(todayStart, 30),
      }),
    [todayStart],
  );
  const consistency = computeRangeRate(
    sortedHabits,
    timelines,
    completionsThroughToday,
    consistencyDays,
  ).percentage;
  const previousConsistency = computeRangeRate(
    sortedHabits,
    timelines,
    completionsThroughToday,
    previousConsistencyDays,
  ).percentage;
  const consistencyTrend =
    consistency === null || previousConsistency === null
      ? "na"
      : consistency > previousConsistency
        ? "up"
        : consistency < previousConsistency
          ? "down"
          : "same";

  const habitStability = React.useMemo(
    () =>
      sortedHabits.map((habit) => ({
        habit,
        stability: computeHabitStability(habit, completions, today),
      })),
    [sortedHabits, completions, today],
  );

  const heatCells: HeatCell[] = yearDays.map((d) => {
    const metric = computeRangeRate(sortedHabits, timelines, completions, [d]);
    const done = toKey(d) > toKey(today) ? 0 : metric.completed;
    const ratio = metric.target > 0 ? done / metric.target : 0;
    return {
      date: format(d, "yyyy-MM-dd"),
      label: format(d, "EEE, MMM d"),
      ratio,
      done,
      total: metric.target,
    };
  });

  if (sortedHabits.length === 0) {
    return (
      <div className="mx-auto max-w-7xl space-y-6">
        <AnalyticsHeader
          view={view}
          yearCursor={yearCursor}
          cursor={cursor}
          onViewChange={setView}
          onYearChange={setYearCursor}
          onCursorChange={setCursor}
        />
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-10 text-center">
          <BarChart3
            className="mb-4 size-12 text-muted-foreground"
            aria-hidden="true"
          />
          <h3 className="text-lg font-semibold">
            No habit data to analyze yet
          </h3>
          <p className="text-sm text-muted-foreground">
            You can still track your work time in the{" "}
            <Link
              href="/planner"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              planner
            </Link>{" "}
            — start a focus timer from any task.
          </p>
        </div>
        <TimeWorkedChart
          view={view}
          yearCursor={yearCursor}
          days={days}
          tasks={plannerTasks}
          today={today}
          workGoals={workGoals}
          isLoading={isLoadingPlannerTasks}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <AnalyticsHeader
        view={view}
        yearCursor={yearCursor}
        cursor={cursor}
        onViewChange={setView}
        onYearChange={setYearCursor}
        onCursorChange={setCursor}
      />

      <SummaryCards
        view={view}
        completion={
          view === "year"
            ? yearOverallMetric.percentage === null
              ? null
              : Math.round(yearOverallMetric.percentage)
            : overallMetric.percentage === null
              ? null
              : Math.round(overallMetric.percentage)
        }
        habitCount={sortedHabits.filter(isHabitActive).length}
        level={
          view === "year"
            ? yearOverallMetric.percentage === null
              ? null
              : getLevel(yearOverallMetric.percentage)
            : overallMetric.percentage === null
              ? null
              : getLevel(overallMetric.percentage)
        }
        consistency={consistency}
        consistencyTrend={consistencyTrend}
      />

      <TimeWorkedChart
        view={view}
        yearCursor={yearCursor}
        days={days}
        tasks={plannerTasks}
        today={today}
        workGoals={workGoals}
        isLoading={isLoadingPlannerTasks}
      />

      {view === "year" && <MonthlyCompletionChart data={monthlyChartData} />}

      {view !== "year" && (
        <PerHabitChart data={perHabitData} dayCount={days.length} />
      )}

      {view !== "year" && <DailyScoreChart data={dailyData} />}

      <StreaksPanel streaks={streaks} />

      {view === "year" ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
          <Heatmap year={yearCursor} cells={heatCells} />
          <HabitStabilityPanel rows={habitStability} />
        </div>
      ) : (
        <HabitStabilityPanel rows={habitStability} />
      )}
    </div>
  );
}
