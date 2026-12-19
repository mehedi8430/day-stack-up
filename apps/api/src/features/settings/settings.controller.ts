import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Put,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import { CurrentUser } from '../../auth/current-user.decorator.js';
import { SupabaseAuthGuard } from '../../auth/supabase-auth.guard.js';
import {
  AVATAR_ERROR,
  type ProfileAvatarResult,
  type ProfileSettings,
  type ProfileSettingsResult,
  type WorkGoalSettings,
  type WorkGoalSettingsResult,
} from '../../common/api-contracts.js';
import {
  MAX_PROFILE_AVATAR_BYTES,
  SettingsService,
} from './settings.service.js';
import {
  type SaveProfileDto,
  saveProfileSchema,
} from './dto/save-profile.dto.js';
import {
  type SaveWorkGoalsDto,
  saveWorkGoalsSchema,
} from './dto/save-work-goals.dto.js';

interface UploadedAvatarFile {
  buffer: Buffer;
  mimetype: string;
}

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

  @Get('avatar')
  async getAvatar(
    @CurrentUser() user: AuthenticatedUser,
    @Res() response: Response,
  ): Promise<void> {
    const avatar = await this.settingsService.getAvatar(user);
    if (!avatar) throw new NotFoundException('Profile picture not found');

    response.setHeader('Content-Type', avatar.mimeType);
    response.setHeader('Content-Length', String(avatar.data.length));
    response.setHeader('Cache-Control', 'private, no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.send(avatar.data);
  }

  @Put('avatar')
  @UseInterceptors(
    FileInterceptor('avatar', {
      limits: { fileSize: MAX_PROFILE_AVATAR_BYTES, files: 1 },
    }),
  )
  async saveAvatar(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: UploadedAvatarFile | undefined,
  ): Promise<ProfileAvatarResult> {
    if (!file) throw new BadRequestException(AVATAR_ERROR);
    return this.settingsService.saveAvatar(user, {
      data: file.buffer,
      mimeType: file.mimetype,
    });
  }

  @Delete('avatar')
  deleteAvatar(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ProfileAvatarResult> {
    return this.settingsService.deleteAvatar(user);
  }
}
