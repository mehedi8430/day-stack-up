import type { AuthenticatedUser } from '../../auth/auth.types.js';
import type {
  AnalyticsOverview,
  CompletionRow,
  HabitDto,
  HabitScheduleRow,
  PlannerTask,
  WorkGoalSettings,
} from '../../common/api-contracts.js';
import type { HabitsService } from '../habits/habits.service.js';
import type { PlannerService } from '../planner/planner.service.js';
import type { SettingsService } from '../settings/settings.service.js';
import { AnalyticsService } from './analytics.service.js';
import type { GetAnalyticsOverviewQueryDto } from './dto/get-analytics-overview-query.dto.js';

const user: AuthenticatedUser = { id: 'user-1', email: 'user@example.com' };
const query: GetAnalyticsOverviewQueryDto = {
  from: '2026-01-01',
  to: '2026-12-31',
};

function createServices() {
  const habits = {
    getInitialData: vi.fn(),
  };
  const planner = {
    getTasks: vi.fn(),
  };
  const settings = {
    getWorkGoals: vi.fn(),
  };

  return {
    habits,
    planner,
    settings,
    service: new AnalyticsService(
      habits as unknown as HabitsService,
      planner as unknown as PlannerService,
      settings as unknown as SettingsService,
    ),
  };
}

describe('AnalyticsService', () => {
  it('composes the three read services with the authenticated user and date range', async () => {
    const { service, habits, planner, settings } = createServices();
    const habitRows: HabitDto[] = [
      {
        id: 'habit-1',
        name: 'Read',
        goal: 'Read daily',
        notes: null,
        category: 'health',
        order: 0,
        createdAt: '2026-01-01T00:00:00.000Z',
        weeklyTarget: 7,
        archivedOn: null,
      },
    ];
    const completionRows: CompletionRow[] = [
      { habit_id: 'habit-1', date: '2026-01-01', completed: true },
    ];
    const scheduleRows: HabitScheduleRow[] = [
      { habit_id: 'habit-1', starts_on: '2026-01-01', weekly_target: 7 },
    ];
    const tasks: PlannerTask[] = [
      {
        id: 'task-1',
        userId: user.id,
        title: 'Write tests',
        date: '2026-01-01',
        startTime: null,
        durationMinutes: 30,
        priority: 'high',
        status: 'done',
        notes: null,
        position: 0,
        habitId: null,
        isDeepWork: false,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ];
    const workGoals: WorkGoalSettings = {
      dailyTargetMinutes: 480,
      workdaysPerWeek: 5,
    };

    habits.getInitialData.mockResolvedValue({
      user,
      habits: habitRows,
      completions: completionRows,
      schedules: scheduleRows,
    });
    planner.getTasks.mockResolvedValue({ tasks });
    settings.getWorkGoals.mockResolvedValue(workGoals);

    const result: AnalyticsOverview = await service.getOverview(user, query);

    expect(habits.getInitialData).toHaveBeenCalledTimes(1);
    expect(habits.getInitialData).toHaveBeenCalledWith(user);
    expect(planner.getTasks).toHaveBeenCalledTimes(1);
    expect(planner.getTasks).toHaveBeenCalledWith(user, query);
    expect(settings.getWorkGoals).toHaveBeenCalledTimes(1);
    expect(settings.getWorkGoals).toHaveBeenCalledWith(user);
    expect(result).toEqual({
      habits: habitRows,
      completions: completionRows,
      schedules: scheduleRows,
      plannerTasks: tasks,
      workGoals,
    });
  });

  it('uses the exact validated range without expanding or reordering it', async () => {
    const { service, habits, planner, settings } = createServices();
    habits.getInitialData.mockResolvedValue({
      user,
      habits: [],
      completions: [],
      schedules: [],
    });
    planner.getTasks.mockResolvedValue({ tasks: [] });
    settings.getWorkGoals.mockResolvedValue({
      dailyTargetMinutes: 480,
      workdaysPerWeek: 5,
    });

    const result = await service.getOverview(user, {
      from: '2026-11-21',
      to: '2026-11-27',
    });

    expect(planner.getTasks).toHaveBeenCalledWith(user, {
      from: '2026-11-21',
      to: '2026-11-27',
    });
    expect(result.plannerTasks).toEqual([]);
  });
});
