import {
  Body,
  Controller,
  Get,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import { CurrentUser } from '../../auth/current-user.decorator.js';
import { SupabaseAuthGuard } from '../../auth/supabase-auth.guard.js';
import type {
  WorkGoalSettings,
  WorkGoalSettingsInput,
  WorkGoalSettingsResult,
} from '../../common/api-contracts.js';
import { settingsSchema } from '../../common/zod-schemas.js';
import { SettingsService } from './settings.service.js';

@ApiTags('settings')
@ApiBearerAuth()
@Controller('settings')
@UseGuards(SupabaseAuthGuard)
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get('work-goals')
  getWorkGoals(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<WorkGoalSettings> {
    return this.settingsService.getWorkGoals(user);
  }

  @Put('work-goals')
  saveWorkGoals(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: settingsSchema }) body: WorkGoalSettingsInput,
  ): Promise<WorkGoalSettingsResult> {
    return this.settingsService.saveWorkGoals(user, body);
  }
}
