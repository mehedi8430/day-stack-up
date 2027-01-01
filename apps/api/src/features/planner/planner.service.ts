import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import {
  PLANNER_DURATION_ERROR,
  PLANNER_HABIT_ERROR,
  PLANNER_TIME_ERROR,
  type PlannerTaskResult,
  type PlannerTasksResult,
  type SuccessResult,
} from '../../common/api-contracts.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { CreatePlannerTaskDto } from './dto/create-planner-task.dto.js';
import type { GetPlannerTasksQueryDto } from './dto/get-planner-tasks-query.dto.js';
import type { UpdatePlannerTaskDto } from './dto/update-planner-task.dto.js';
import { mapPlannerTask, parsePlannerTime } from './planner.mapper.js';
import {
  syncHabitCompletionsForTaskChange,
  taskHabitSelect,
} from './task-habit-sync.js';

const OPEN_SESSION_SELECT = {
  focusSessions: {
    where: { endedAt: null },
    select: { id: true },
    take: 1,
  },
} as const;

@Injectable()
export class PlannerService {
  constructor(private readonly prisma: PrismaService) { }

  async getTasks(
    user: AuthenticatedUser,
    query: GetPlannerTasksQueryDto,
  ): Promise<PlannerTasksResult> {
    const tasks = await this.prisma.dailyPlannerTask.findMany({
      where: {
        userId: user.id,
        date: {
          gte: new Date(query.from),
          lte: new Date(query.to),
        },
      },
      orderBy: [{ date: 'asc' }, { position: 'asc' }],
    });

    return { tasks: tasks.map(mapPlannerTask) };
  }

  async createTask(
    user: AuthenticatedUser,
    input: CreatePlannerTaskDto,
  ): Promise<PlannerTaskResult> {
    const startTime = input.startTime
      ? parsePlannerTime(input.startTime)
      : null;
    if (input.startTime && !startTime) {
      throw new BadRequestException(PLANNER_TIME_ERROR);
    }

    if (input.habitId) {
      const habit = await this.prisma.habit.findFirst({
        where: { id: input.habitId, userId: user.id },
        select: { id: true },
      });
      if (!habit) throw new NotFoundException(PLANNER_HABIT_ERROR);
    }

    const date = new Date(input.date);
    const count = await this.prisma.dailyPlannerTask.count({
      where: { userId: user.id, date },
    });
    const task = await this.prisma.dailyPlannerTask.create({
      data: {
        userId: user.id,
        title: input.title.trim(),
        date,
        startTime,
        priority: input.priority,
        notes: input.notes?.trim() || null,
        habitId: input.habitId ?? null,
        isDeepWork: input.isDeepWork ?? false,
        position: count,
      },
    });

    return { task: mapPlannerTask(task) };
  }

  async updateTask(
    user: AuthenticatedUser,
    id: string,
    updates: UpdatePlannerTaskDto,
  ): Promise<PlannerTaskResult> {
    if (
      updates.durationMinutes !== undefined &&
      updates.durationMinutes !== null &&
      (!Number.isInteger(updates.durationMinutes) ||
        updates.durationMinutes < 1)
    ) {
      throw new BadRequestException(PLANNER_DURATION_ERROR);
    }

    const values: Prisma.DailyPlannerTaskUncheckedUpdateInput = {
      updatedAt: new Date(),
    };
    if (updates.title !== undefined) values.title = updates.title.trim();
    if (updates.startTime !== undefined) {
      const startTime = updates.startTime
        ? parsePlannerTime(updates.startTime)
        : null;
      if (updates.startTime && !startTime) {
        throw new BadRequestException(PLANNER_TIME_ERROR);
      }
      values.startTime = startTime;
    }
    if (updates.durationMinutes !== undefined) {
      values.durationMinutes = updates.durationMinutes;
    }
    if (updates.priority !== undefined) values.priority = updates.priority;
    if (updates.status !== undefined) values.status = updates.status;
    if (updates.notes !== undefined) values.notes = updates.notes;
    if (updates.habitId !== undefined) values.habitId = updates.habitId;
    if (updates.isDeepWork !== undefined) values.isDeepWork = updates.isDeepWork;

    const task = await this.prisma.$transaction(async (tx) => {
      const before = await tx.dailyPlannerTask.findFirst({
        where: { id, userId: user.id },
        select: taskHabitSelect,
      });
      if (!before) throw new NotFoundException('Task not found');

      if (updates.habitId !== undefined && updates.habitId !== null) {
        const habit = await tx.habit.findFirst({
          where: { id: updates.habitId, userId: user.id },
          select: { id: true },
        });
        if (!habit) throw new NotFoundException(PLANNER_HABIT_ERROR);
      }

      const updated = await tx.dailyPlannerTask.update({
        where: { id, userId: user.id },
        data: values,
      });
      await syncHabitCompletionsForTaskChange(tx, user.id, before, updated);
      return updated;
    });

    return { task: mapPlannerTask(task) };
  }

  async deleteTask(
    user: AuthenticatedUser,
    id: string,
  ): Promise<SuccessResult> {
    await this.prisma.$transaction(async (tx) => {
      const task = await tx.dailyPlannerTask.findFirst({
        where: { id, userId: user.id },
        select: {
          id: true,
          habitId: true,
          date: true,
          status: true,
          ...OPEN_SESSION_SELECT,
        },
      });
      if (!task) throw new NotFoundException('Task not found');
      if (task.focusSessions.length > 0) {
        throw new ConflictException(
          'Finish the work timer before deleting this task',
        );
      }

      await tx.dailyPlannerTask.delete({
        where: { id, userId: user.id },
      });
      await syncHabitCompletionsForTaskChange(tx, user.id, task, null);
    });
    return { success: true };
  }

  async reorderTasks(
    user: AuthenticatedUser,
    ids: string[],
  ): Promise<SuccessResult> {
    await Promise.all(
      ids.map((id, index) =>
        this.prisma.dailyPlannerTask.update({
          where: { id, userId: user.id },
          data: { position: index, updatedAt: new Date() },
        }),
      ),
    );
    return { success: true };
  }

  async moveTask(
    user: AuthenticatedUser,
    id: string,
    date: string,
  ): Promise<PlannerTaskResult> {
    const task = await this.prisma.$transaction(async (tx) => {
      const existingTask = await tx.dailyPlannerTask.findFirst({
        where: { id, userId: user.id },
        select: {
          id: true,
          habitId: true,
          date: true,
          status: true,
          durationMinutes: true,
          ...OPEN_SESSION_SELECT,
        },
      });
      if (!existingTask) throw new NotFoundException('Task not found');
      if (existingTask.focusSessions.length > 0) {
        throw new ConflictException(
          'Finish the work timer before moving this task to another day',
        );
      }
      if ((existingTask.durationMinutes ?? 0) > 0) {
        throw new ConflictException(
          'Tasks with logged time cannot be moved to another day',
        );
      }

      const targetDate = new Date(date);
      const count = await tx.dailyPlannerTask.count({
        where: { userId: user.id, date: targetDate },
      });
      const updated = await tx.dailyPlannerTask.update({
        where: { id, userId: user.id },
        data: {
          date: targetDate,
          status: 'planned',
          position: count,
          updatedAt: new Date(),
        },
      });
      await syncHabitCompletionsForTaskChange(tx, user.id, existingTask, updated);
      return updated;
    });

    return { task: mapPlannerTask(task) };
  }
}
