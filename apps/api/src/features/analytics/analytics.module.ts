import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module.js';
import { HabitsModule } from '../habits/habits.module.js';
import { PlannerModule } from '../planner/planner.module.js';
import { SettingsModule } from '../settings/settings.module.js';
import { AnalyticsController } from './analytics.controller.js';
import { AnalyticsService } from './analytics.service.js';

@Module({
  imports: [AuthModule, HabitsModule, PlannerModule, SettingsModule],
  controllers: [AnalyticsController],
  providers: [AnalyticsService],
  exports: [AnalyticsService],
})
export class AnalyticsModule {}
