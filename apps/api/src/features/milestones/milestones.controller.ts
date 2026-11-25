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
  MilestoneListResult,
  MilestoneResult,
  SuccessResult,
} from '../../common/api-contracts.js';
import { idSchema } from '../../common/zod-schemas.js';
import { MilestonesService } from './milestones.service.js';
import {
  type CreateMilestoneDto,
  createMilestoneSchema,
} from './dto/create-milestone.dto.js';
import {
  type ReorderMilestonesDto,
  reorderMilestonesSchema,
} from './dto/reorder-milestones.dto.js';
import {
  type UpdateMilestoneDto,
  updateMilestoneSchema,
} from './dto/update-milestone.dto.js';

@ApiTags('milestones')
@ApiBearerAuth()
@Controller('milestones')
@UseGuards(SupabaseAuthGuard)
export class MilestonesController {
  constructor(private readonly milestonesService: MilestonesService) {}

  @Get('habits/:habitId')
  getForHabit(
    @CurrentUser() user: AuthenticatedUser,
    @Param('habitId', { schema: idSchema }) habitId: string,
  ): Promise<MilestoneListResult> {
    return this.milestonesService.getForHabit(user, habitId);
  }

  @Post('habits/:habitId')
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Param('habitId', { schema: idSchema }) habitId: string,
    @Body({ schema: createMilestoneSchema }) body: CreateMilestoneDto,
  ): Promise<MilestoneResult> {
    return this.milestonesService.create(user, habitId, body);
  }

  @Post('habits/:habitId/reorder')
  reorder(
    @CurrentUser() user: AuthenticatedUser,
    @Param('habitId', { schema: idSchema }) habitId: string,
    @Body({ schema: reorderMilestonesSchema }) body: ReorderMilestonesDto,
  ): Promise<SuccessResult | ErrorResult> {
    return this.milestonesService.reorder(user, habitId, body.ids);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: updateMilestoneSchema }) body: UpdateMilestoneDto,
  ): Promise<MilestoneResult> {
    return this.milestonesService.update(user, id, body);
  }

  @Delete(':id')
  delete(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', { schema: idSchema }) id: string,
  ): Promise<SuccessResult> {
    return this.milestonesService.delete(user, id);
  }
}
