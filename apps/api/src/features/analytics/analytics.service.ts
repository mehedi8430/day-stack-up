import { Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import type { AnalyticsOverview } from '../../common/api-contracts.js';
import { HabitsService } from '../habits/habits.service.js';
import { PlannerService } from '../planner/planner.service.js';
import { SettingsService } from '../settings/settings.service.js';
import type { GetAnalyticsOverviewQueryDto } from './dto/get-analytics-overview-query.dto.js';

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly habitsService: HabitsService,
    private readonly plannerService: PlannerService,
    private readonly settingsService: SettingsService,
  ) {}

  async getOverview(
    user: AuthenticatedUser,
    query: GetAnalyticsOverviewQueryDto,
  ): Promise<AnalyticsOverview> {
    const [initialData, plannerData, workGoals] = await Promise.all([
      this.habitsService.getInitialData(user),
      this.plannerService.getTasks(user, query),
      this.settingsService.getWorkGoals(user),
    ]);

    return {
      habits: initialData.habits,
      completions: initialData.completions,
      schedules: initialData.schedules,
      plannerTasks: plannerData.tasks,
      workGoals,
    };
  }
}
