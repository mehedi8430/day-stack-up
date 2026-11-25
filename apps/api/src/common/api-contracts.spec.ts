import { describe, expect, it } from 'vitest';
import { toJSONSchema } from 'zod';
import {
  POMODORO_ERROR,
  SETTINGS_ERROR,
  TITLE_ERROR,
  WEEKLY_TARGET_ERROR,
} from './api-contracts.js';
import {
  analyticsQuerySchema,
  dateStringSchema,
  habitCreateSchema,
  milestoneCreateSchema,
  plannerTaskCreateSchema,
  plannerTaskUpdateSchema,
  pomodoroSettingsSchema,
  settingsSchema,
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
    const schema = toJSONSchema(habitCreateSchema, { target: 'openapi-3.0' });

    expect(schema.properties?.weeklyTarget).toMatchObject({
      type: 'integer',
      minimum: 1,
      maximum: 7,
    });
  });

  it('accepts only YYYY-MM-DD date strings', () => {
    expect(dateStringSchema.safeParse('2026-11-21').success).toBe(true);

    for (const invalid of ['11/21/2026', '2026-2-3', 'not-a-date']) {
      expect(dateStringSchema.safeParse(invalid).success).toBe(false);
    }
  });

  it('accepts only HH:mm planner times', () => {
    expect(
      plannerTaskCreateSchema.safeParse({
        title: 'Write tests',
        date: '2026-11-21',
        startTime: '00:00',
        priority: 'high',
      }).success,
    ).toBe(true);
    expect(
      plannerTaskCreateSchema.safeParse({
        title: 'Write tests',
        date: '2026-11-21',
        startTime: '23:59',
        priority: 'high',
      }).success,
    ).toBe(true);

    for (const startTime of ['24:00', '9:30', '12:60', 'noon']) {
      expect(
        plannerTaskCreateSchema.safeParse({
          title: 'Write tests',
          date: '2026-11-21',
          startTime,
          priority: 'high',
        }).success,
      ).toBe(false);
    }
  });

  it('rejects blank titles for habits, planner tasks, and milestones', () => {
    const habit = habitCreateSchema.safeParse({
      name: '   ',
      category: 'health',
      goal: '',
      weeklyTarget: 7,
    });
    const planner = plannerTaskCreateSchema.safeParse({
      title: '   ',
      date: '2026-11-21',
      priority: 'low',
    });
    const milestone = milestoneCreateSchema.safeParse({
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
        milestoneCreateSchema.safeParse({
          title: 'First milestone',
          status,
          details: '',
          resources: '',
        }).success,
      ).toBe(true);
    }
    expect(
      milestoneCreateSchema.safeParse({
        title: 'First milestone',
        status: 'blocked',
        details: '',
        resources: '',
      }).success,
    ).toBe(false);
  });

  it('accepts only quarter-hour daily targets and 1–7 workdays', () => {
    expect(
      settingsSchema.safeParse({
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
      const result = settingsSchema.safeParse(invalid);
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
      pomodoroSettingsSchema.safeParse({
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
      const result = pomodoroSettingsSchema.safeParse(invalid);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.message).toBe(POMODORO_ERROR);
      }
    }
  });

  it('rejects non-positive whole-minute planner durations', () => {
    expect(
      plannerTaskUpdateSchema.safeParse({ durationMinutes: 1 }).success,
    ).toBe(true);
    expect(
      plannerTaskUpdateSchema.safeParse({ durationMinutes: null }).success,
    ).toBe(true);

    for (const durationMinutes of [0, -1, 1.5, '5']) {
      expect(
        plannerTaskUpdateSchema.safeParse({ durationMinutes }).success,
      ).toBe(false);
    }
  });

  it('validates analytics date ranges', () => {
    expect(
      analyticsQuerySchema.safeParse({
        from: '2026-01-01',
        to: '2026-12-31',
      }).success,
    ).toBe(true);
    expect(
      analyticsQuerySchema.safeParse({ from: '2026-01-01', to: 'bad' }).success,
    ).toBe(false);
  });
});
