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
  PlannerTaskCreateInput,
  PlannerTaskMoveInput,
  PlannerTaskReorderInput,
  PlannerTaskResult,
  PlannerTasksQuery,
  PlannerTasksResult,
  PlannerTaskUpdateInput,
  SuccessResult,
} from '../../common/api-contracts.js';
import {
  plannerTaskCreateSchema,
  plannerTaskMoveSchema,
  plannerTaskReorderSchema,
  plannerTasksQuerySchema,
  plannerTaskUpdateSchema,
} from '../../common/zod-schemas.js';
import { PlannerService } from './planner.service.js';

@ApiTags('planner')
@ApiBearerAuth()
@Controller('planner')
@UseGuards(SupabaseAuthGuard)
export class PlannerController {
  constructor(private readonly plannerService: PlannerService) {}

  @Get('tasks')
  getTasks(
    @CurrentUser() user: AuthenticatedUser,
    @Query({ schema: plannerTasksQuerySchema }) query: PlannerTasksQuery,
  ): Promise<PlannerTasksResult> {
    return this.plannerService.getTasks(user, query);
  }

  @Post('tasks')
  createTask(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: plannerTaskCreateSchema }) body: PlannerTaskCreateInput,
  ): Promise<PlannerTaskResult | { error: string }> {
    return this.plannerService.createTask(user, body);
  }

  @Patch('tasks/:id')
  updateTask(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body({ schema: plannerTaskUpdateSchema }) body: PlannerTaskUpdateInput,
  ): Promise<PlannerTaskResult | { error: string }> {
    return this.plannerService.updateTask(user, id, body);
  }

  @Delete('tasks/:id')
  deleteTask(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<PlannerDeleteResult> {
    return this.plannerService.deleteTask(user, id);
  }

  @Post('tasks/reorder')
  reorderTasks(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: plannerTaskReorderSchema }) body: PlannerTaskReorderInput,
  ): Promise<SuccessResult> {
    return this.plannerService.reorderTasks(user, body.ids);
  }

  @Post('tasks/:id/move')
  moveTask(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body({ schema: plannerTaskMoveSchema }) body: PlannerTaskMoveInput,
  ): Promise<PlannerTaskResult | { error: string }> {
    return this.plannerService.moveTask(user, id, body.date);
  }
}
