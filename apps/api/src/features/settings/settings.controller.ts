import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import { CurrentUser } from '../../auth/current-user.decorator.js';
import { SupabaseAuthGuard } from '../../auth/supabase-auth.guard.js';
import type {
  ProfileSettings,
  ProfileSettingsResult,
  WorkGoalSettings,
  WorkGoalSettingsResult,
} from '../../common/api-contracts.js';
import { SettingsService } from './settings.service.js';
import {
  type SaveProfileDto,
  saveProfileSchema,
} from './dto/save-profile.dto.js';
import {
  type SaveWorkGoalsDto,
  saveWorkGoalsSchema,
} from './dto/save-work-goals.dto.js';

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
    @Body({ schema: saveWorkGoalsSchema }) body: SaveWorkGoalsDto,
  ): Promise<WorkGoalSettingsResult> {
    return this.settingsService.saveWorkGoals(user, body);
  }

  @Get('profile')
  getProfile(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ProfileSettings> {
    return this.settingsService.getProfile(user);
  }

  @Put('profile')
  saveProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: saveProfileSchema }) body: SaveProfileDto,
  ): Promise<ProfileSettingsResult> {
    return this.settingsService.saveProfile(user, body);
  }
}
