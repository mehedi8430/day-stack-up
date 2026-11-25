import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import { CurrentUser } from '../../auth/current-user.decorator.js';
import { SupabaseAuthGuard } from '../../auth/supabase-auth.guard.js';
import type {
  PlannerDeleteResult,
  PlannerTaskResult,
  PlannerTasksResult,
  SuccessResult,
} from '../../common/api-contracts.js';
import { idSchema } from '../../common/zod-schemas.js';
import { PlannerService } from './planner.service.js';
import {
  type CreatePlannerTaskDto,
  createPlannerTaskSchema,
} from './dto/create-planner-task.dto.js';
import {
  type GetPlannerTasksQueryDto,
  getPlannerTasksQuerySchema,
} from './dto/get-planner-tasks-query.dto.js';
import {
  type MovePlannerTaskDto,
  movePlannerTaskSchema,
} from './dto/move-planner-task.dto.js';
import {
  type ReorderPlannerTasksDto,
  reorderPlannerTasksSchema,
} from './dto/reorder-planner-tasks.dto.js';
import {
  type UpdatePlannerTaskDto,
  updatePlannerTaskSchema,
} from './dto/update-planner-task.dto.js';

@ApiTags('planner')
@ApiBearerAuth()
@Controller('planner')
@UseGuards(SupabaseAuthGuard)
export class PlannerController {
  constructor(private readonly plannerService: PlannerService) {}

  @Get('tasks')
  getTasks(
    @CurrentUser() user: AuthenticatedUser,
    @Query({ schema: getPlannerTasksQuerySchema })
    query: GetPlannerTasksQueryDto,
  ): Promise<PlannerTasksResult> {
    return this.plannerService.getTasks(user, query);
  }

  @Post('tasks')
  createTask(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: createPlannerTaskSchema }) body: CreatePlannerTaskDto,
  ): Promise<PlannerTaskResult | { error: string }> {
    return this.plannerService.createTask(user, body);
  }

  @Patch('tasks/:id')
  updateTask(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: updatePlannerTaskSchema }) body: UpdatePlannerTaskDto,
  ): Promise<PlannerTaskResult | { error: string }> {
    return this.plannerService.updateTask(user, id, body);
  }

  @Delete('tasks/:id')
  deleteTask(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', { schema: idSchema }) id: string,
  ): Promise<PlannerDeleteResult> {
    return this.plannerService.deleteTask(user, id);
  }

  @Post('tasks/reorder')
  reorderTasks(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: reorderPlannerTasksSchema }) body: ReorderPlannerTasksDto,
  ): Promise<SuccessResult> {
    return this.plannerService.reorderTasks(user, body.ids);
  }

  @Post('tasks/:id/move')
  moveTask(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: movePlannerTaskSchema }) body: MovePlannerTaskDto,
  ): Promise<PlannerTaskResult | { error: string }> {
    return this.plannerService.moveTask(user, id, body.date);
  }
}
