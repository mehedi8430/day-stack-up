import { describe, expect, it } from 'vitest';
import { toJSONSchema } from 'zod';
import { getAnalyticsOverviewQuerySchema } from '../features/analytics/dto/get-analytics-overview-query.dto.js';
import { startPomodoroSchema } from '../features/focus/dto/start-pomodoro.dto.js';
import { addHabitSchema } from '../features/habits/dto/add-habit.dto.js';
import { createMilestoneSchema } from '../features/milestones/dto/create-milestone.dto.js';
import { createPlannerTaskSchema } from '../features/planner/dto/create-planner-task.dto.js';
import { updatePlannerTaskSchema } from '../features/planner/dto/update-planner-task.dto.js';
import { saveWorkGoalsSchema } from '../features/settings/dto/save-work-goals.dto.js';
import {
  POMODORO_ERROR,
  SETTINGS_ERROR,
  TITLE_ERROR,
  WEEKLY_TARGET_ERROR,
} from './api-contracts.js';
import {
  dateStringSchema,
  idSchema,
  weeklyTargetSchema,
} from './zod-schemas.js';

describe('shared API contracts', () => {
  it('accepts weekly targets from 1 to 7 only', () => {
    expect(weeklyTargetSchema.safeParse(1).success).toBe(true);
    expect(weeklyTargetSchema.safeParse(7).success).toBe(true);

    for (const invalid of [0, 8, 1.5, '3']) {
      const result = weeklyTargetSchema.safeParse(invalid);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.message).toBe(WEEKLY_TARGET_ERROR);
      }
    }
  });

  it('converts habit request schemas to OpenAPI JSON Schema', () => {
    const schema = toJSONSchema(addHabitSchema, { target: 'openapi-3.0' });

    expect(schema.properties?.weeklyTarget).toMatchObject({
      type: 'integer',
      minimum: 1,
      maximum: 7,
    });
  });

  it('accepts only UUID ids', () => {
    expect(
      idSchema.safeParse('550e8400-e29b-41d4-a716-446655440000').success,
    ).toBe(true);

    for (const invalid of ['habit-1', '1', '']) {
      expect(idSchema.safeParse(invalid).success).toBe(false);
    }
  });

  it('accepts only YYYY-MM-DD date strings', () => {
    expect(dateStringSchema.safeParse('2026-11-21').success).toBe(true);

    for (const invalid of ['11/21/2026', '2026-2-3', 'not-a-date']) {
      expect(dateStringSchema.safeParse(invalid).success).toBe(false);
    }
  });

  it('accepts only HH:mm planner times', () => {
    expect(
      createPlannerTaskSchema.safeParse({
        title: 'Write tests',
        date: '2026-11-21',
        startTime: '00:00',
        priority: 'high',
      }).success,
    ).toBe(true);
    expect(
      createPlannerTaskSchema.safeParse({
        title: 'Write tests',
        date: '2026-11-21',
        startTime: '23:59',
        priority: 'high',
      }).success,
    ).toBe(true);

    for (const startTime of ['24:00', '9:30', '12:60', 'noon']) {
      expect(
        createPlannerTaskSchema.safeParse({
          title: 'Write tests',
          date: '2026-11-21',
          startTime,
          priority: 'high',
        }).success,
      ).toBe(false);
    }
  });

  it('rejects blank titles for habits, planner tasks, and milestones', () => {
    const habit = addHabitSchema.safeParse({
      name: '   ',
      category: 'health',
      goal: '',
      weeklyTarget: 7,
    });
    const planner = createPlannerTaskSchema.safeParse({
      title: '   ',
      date: '2026-11-21',
      priority: 'low',
    });
    const milestone = createMilestoneSchema.safeParse({
      title: '   ',
      status: 'planned',
      details: '',
      resources: '',
    });

    for (const result of [habit, planner, milestone]) {
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.map((issue) => issue.message)).toContain(
          TITLE_ERROR,
        );
      }
    }
  });

  it('accepts only the existing milestone status values', () => {
    for (const status of ['planned', 'in_progress', 'done', 'skipped']) {
      expect(
        createMilestoneSchema.safeParse({
          title: 'First milestone',
          status,
          details: '',
          resources: '',
        }).success,
      ).toBe(true);
    }
    expect(
      createMilestoneSchema.safeParse({
        title: 'First milestone',
        status: 'blocked',
        details: '',
        resources: '',
      }).success,
    ).toBe(false);
  });

  it('accepts only quarter-hour daily targets and 1–7 workdays', () => {
    expect(
      saveWorkGoalsSchema.safeParse({
        dailyTargetMinutes: 480,
        workdaysPerWeek: 5,
      }).success,
    ).toBe(true);

    for (const invalid of [
      { dailyTargetMinutes: 14, workdaysPerWeek: 5 },
      { dailyTargetMinutes: 1441, workdaysPerWeek: 5 },
      { dailyTargetMinutes: 20, workdaysPerWeek: 5 },
      { dailyTargetMinutes: 480, workdaysPerWeek: 0 },
      { dailyTargetMinutes: 480, workdaysPerWeek: 8 },
      { dailyTargetMinutes: 480.5, workdaysPerWeek: 5 },
    ]) {
      const result = saveWorkGoalsSchema.safeParse(invalid);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.map((issue) => issue.message)).toContain(
          SETTINGS_ERROR,
        );
      }
    }
  });

  it('accepts only the existing Pomodoro duration ranges', () => {
    expect(
      startPomodoroSchema.safeParse({
        focusMinutes: 25,
        shortBreakMinutes: 5,
        longBreakMinutes: 15,
      }).success,
    ).toBe(true);

    for (const invalid of [
      { focusMinutes: 0, shortBreakMinutes: 5, longBreakMinutes: 15 },
      { focusMinutes: 121, shortBreakMinutes: 5, longBreakMinutes: 15 },
      { focusMinutes: 25, shortBreakMinutes: 31, longBreakMinutes: 15 },
      { focusMinutes: 25, shortBreakMinutes: 5, longBreakMinutes: 61 },
      { focusMinutes: 25.5, shortBreakMinutes: 5, longBreakMinutes: 15 },
    ]) {
      const result = startPomodoroSchema.safeParse(invalid);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.message).toBe(POMODORO_ERROR);
      }
    }
  });

  it('rejects non-positive whole-minute planner durations', () => {
    expect(
      updatePlannerTaskSchema.safeParse({ durationMinutes: 1 }).success,
    ).toBe(true);
    expect(
      updatePlannerTaskSchema.safeParse({ durationMinutes: null }).success,
    ).toBe(true);

    for (const durationMinutes of [0, -1, 1.5, '5']) {
      expect(
        updatePlannerTaskSchema.safeParse({ durationMinutes }).success,
      ).toBe(false);
    }
  });

  it('validates analytics date ranges', () => {
    expect(
      getAnalyticsOverviewQuerySchema.safeParse({
        from: '2026-01-01',
        to: '2026-12-31',
      }).success,
    ).toBe(true);
    expect(
      getAnalyticsOverviewQuerySchema.safeParse({
        from: '2026-01-01',
        to: 'bad',
      }).success,
    ).toBe(false);
  });
});
