import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import { CurrentUser } from '../../auth/current-user.decorator.js';
import { SupabaseAuthGuard } from '../../auth/supabase-auth.guard.js';
import type {
  ErrorResult,
  FocusActiveResult,
  FocusFinishInput,
  FocusMutationResult,
  FocusResumeInput,
  FocusSessionStartInput,
  PomodoroSettingsInput,
} from '../../common/api-contracts.js';
import {
  focusFinishSchema,
  focusResumeSchema,
  focusSessionStartSchema,
  pomodoroSettingsSchema,
} from '../../common/zod-schemas.js';
import { FocusService } from './focus.service.js';

type MutationResponse = FocusMutationResult | ErrorResult;

@ApiTags('focus')
@ApiBearerAuth()
@Controller('focus')
@UseGuards(SupabaseAuthGuard)
export class FocusController {
  constructor(private readonly focusService: FocusService) {}

  @Get('active')
  getActive(@CurrentUser() user: AuthenticatedUser): Promise<FocusActiveResult> {
    return this.focusService.getActiveSession(user);
  }

  @Post('sessions')
  startSession(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: focusSessionStartSchema }) body: FocusSessionStartInput,
  ): Promise<MutationResponse> {
    return this.focusService.startSession(user, body.taskId);
  }

  @Post('sessions/:id/pomodoro/start')
  startPomodoro(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body({ schema: pomodoroSettingsSchema }) body: PomodoroSettingsInput,
  ): Promise<MutationResponse> {
    return this.focusService.startPomodoro(user, id, body);
  }

  @Post('sessions/:id/pomodoro/advance')
  advancePomodoro(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<MutationResponse> {
    return this.focusService.advancePomodoro(user, id);
  }

  @Post('sessions/:id/pomodoro/break')
  takePomodoroBreak(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<MutationResponse> {
    return this.focusService.takePomodoroBreak(user, id);
  }

  @Post('sessions/:id/pomodoro/stop')
  stopPomodoro(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<MutationResponse> {
    return this.focusService.stopPomodoro(user, id);
  }

  @Post('sessions/:id/pause')
  pause(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<MutationResponse> {
    return this.focusService.pauseFocus(user, id);
  }

  @Post('sessions/:id/resume')
  resume(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body({ schema: focusResumeSchema }) body: FocusResumeInput,
  ): Promise<MutationResponse> {
    return this.focusService.resumeFocus(user, id, body.skipBreak);
  }

  @Post('sessions/:id/finish')
  finish(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body({ schema: focusFinishSchema }) body: FocusFinishInput,
  ): Promise<MutationResponse> {
    return this.focusService.finishSession(user, id, body.markTaskDone);
  }

  @Post('sessions/:id/heartbeat')
  heartbeat(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<MutationResponse> {
    return this.focusService.heartbeat(user, id);
  }
}
