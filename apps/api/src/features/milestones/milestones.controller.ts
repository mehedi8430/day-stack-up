import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import { CurrentUser } from '../../auth/current-user.decorator.js';
import { SupabaseAuthGuard } from '../../auth/supabase-auth.guard.js';
import type {
  ErrorResult,
  MilestoneInput,
  MilestoneListResult,
  MilestoneReorderInput,
  MilestoneResult,
  SuccessResult,
} from '../../common/api-contracts.js';
import {
  milestoneCreateSchema,
  milestoneReorderSchema,
} from '../../common/zod-schemas.js';
import { MilestonesService } from './milestones.service.js';

@ApiTags('milestones')
@ApiBearerAuth()
@Controller('milestones')
@UseGuards(SupabaseAuthGuard)
export class MilestonesController {
  constructor(private readonly milestonesService: MilestonesService) {}

  @Get('habits/:habitId')
  getForHabit(
    @CurrentUser() user: AuthenticatedUser,
    @Param('habitId') habitId: string,
  ): Promise<MilestoneListResult> {
    return this.milestonesService.getForHabit(user, habitId);
  }

  @Post('habits/:habitId')
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Param('habitId') habitId: string,
    @Body({ schema: milestoneCreateSchema }) body: MilestoneInput,
  ): Promise<MilestoneResult> {
    return this.milestonesService.create(user, habitId, body);
  }

  @Post('habits/:habitId/reorder')
  reorder(
    @CurrentUser() user: AuthenticatedUser,
    @Param('habitId') habitId: string,
    @Body({ schema: milestoneReorderSchema }) body: MilestoneReorderInput,
  ): Promise<SuccessResult | ErrorResult> {
    return this.milestonesService.reorder(user, habitId, body.ids);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body({ schema: milestoneCreateSchema }) body: MilestoneInput,
  ): Promise<MilestoneResult> {
    return this.milestonesService.update(user, id, body);
  }

  @Delete(':id')
  delete(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<SuccessResult> {
    return this.milestonesService.delete(user, id);
  }
}
