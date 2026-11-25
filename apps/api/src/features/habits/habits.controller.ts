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
import { CurrentUser } from '../../auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import { SupabaseAuthGuard } from '../../auth/supabase-auth.guard.js';
import type {
  CompletionSetInput,
  CompletionToggleInput,
  ErrorResult,
  HabitInitialData,
  HabitReorderInput,
  NotesInput,
  SuccessResult,
} from '../../common/api-contracts.js';
import {
  completionSetSchema,
  completionToggleSchema,
  habitReorderSchema,
  notesSchema,
} from '../../common/zod-schemas.js';
import { HabitsService } from './habits.service.js';
import { type AddHabitDto, addHabitSchema } from './dto/add-habit.dto.js';
import {
  updateHabitSchema,
  type UpdateHabitDto,
} from './dto/update-habit.dto.js';

@ApiTags('habits')
@ApiBearerAuth()
@Controller('habits')
@UseGuards(SupabaseAuthGuard)
export class HabitsController {
  constructor(private readonly habitsService: HabitsService) {}

  @Get('initial-data')
  getInitialData(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<HabitInitialData> {
    return this.habitsService.getInitialData(user);
  }

  @Post()
  addHabit(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: addHabitSchema }) addHabitDto: AddHabitDto,
  ) {
    return this.habitsService.addHabit(user, addHabitDto);
  }

  @Patch(':id')
  updateHabit(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body({ schema: updateHabitSchema }) updateHabitDto: UpdateHabitDto,
  ) {
    return this.habitsService.updateHabit(user, id, updateHabitDto);
  }

  @Delete(':id')
  deleteHabit(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<SuccessResult> {
    return this.habitsService.deleteHabit(user, id);
  }

  @Post('reorder')
  reorderHabits(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: habitReorderSchema }) body: HabitReorderInput,
  ): Promise<SuccessResult> {
    return this.habitsService.reorderHabits(user, body.ids);
  }

  @Post('completions/toggle')
  toggleCompletion(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: completionToggleSchema }) body: CompletionToggleInput,
  ): Promise<SuccessResult | ErrorResult> {
    return this.habitsService.toggleCompletion(user, body);
  }

  @Post('completions/set')
  setCompletion(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: completionSetSchema }) body: CompletionSetInput,
  ): Promise<SuccessResult | ErrorResult> {
    return this.habitsService.setCompletion(user, body);
  }

  @Patch(':id/notes')
  saveNotes(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body({ schema: notesSchema }) body: NotesInput,
  ): Promise<SuccessResult> {
    return this.habitsService.saveNotes(user, id, body.notes);
  }
}
