import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import {
  WEEKLY_TARGET_ERROR,
  type HabitInitialData,
  type HabitResult,
  type SuccessResult,
} from '../../common/api-contracts.js';
import { PrismaService } from '../../database/prisma.service.js';
import {
  mapCompletion,
  mapHabit,
  mapSchedule,
  toDateKey,
} from './habits.mapper.js';
import type { AddHabitDto } from './dto/add-habit.dto.js';
import type { SetCompletionDto } from './dto/set-completion.dto.js';
import type { ToggleCompletionDto } from './dto/toggle-completion.dto.js';
import type { UpdateHabitDto } from './dto/update-habit.dto.js';

function isValidWeeklyTarget(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= 7;
}

function toUtcDate(value: Date | string): Date {
  const key = typeof value === 'string' ? value : toDateKey(value);
  return new Date(`${key}T00:00:00.000Z`);
}

function getCurrentWeekStartUtcDate(date: Date): Date {
  const daysSinceSaturday = (date.getUTCDay() + 1) % 7;
  return new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate() - daysSinceSaturday,
    ),
  );
}

@Injectable()
export class HabitsService {
  constructor(private readonly prisma: PrismaService) { }

  async getInitialData(user: AuthenticatedUser): Promise<HabitInitialData> {
    const [habits, completions, schedules] = await Promise.all([
      this.prisma.habit.findMany({
        where: { userId: user.id },
        orderBy: { sortOrder: 'asc' },
      }),
      this.prisma.completion.findMany({
        where: { userId: user.id },
      }),
      this.prisma.habitSchedule.findMany({
        where: { userId: user.id },
        orderBy: [{ habitId: 'asc' }, { startsOn: 'asc' }],
      }),
    ]);

    return {
      user,
      habits: habits.map(mapHabit),
      completions: completions.map(mapCompletion),
      schedules: schedules.map(mapSchedule),
    };
  }

  async addHabit(
    user: AuthenticatedUser,
    input: AddHabitDto,
  ): Promise<HabitResult> {
    if (!isValidWeeklyTarget(input.weeklyTarget)) {
      throw new BadRequestException(WEEKLY_TARGET_ERROR);
    }

    const lastHabit = await this.prisma.habit.findFirst({
      where: { userId: user.id },
      orderBy: { sortOrder: 'desc' },
      select: { sortOrder: true },
    });
    const nextOrder = lastHabit ? lastHabit.sortOrder + 1 : 0;

    const created = await this.prisma.$transaction(
      async (tx: Prisma.TransactionClient) => {
        const habit = await tx.habit.create({
          data: {
            userId: user.id,
            name: input.name,
            category: input.category,
            goal: input.goal,
            sortOrder: nextOrder,
            weeklyTarget: input.weeklyTarget,
          },
        });

        await tx.habitSchedule.create({
          data: {
            userId: user.id,
            habitId: habit.id,
            startsOn: toUtcDate(habit.createdAt),
            weeklyTarget: input.weeklyTarget,
          },
        });

        return habit;
      },
    );

    return { success: true, habit: mapHabit(created) };
  }

  async updateHabit(
    user: AuthenticatedUser,
    id: string,
    input: UpdateHabitDto,
  ): Promise<SuccessResult> {
    if (
      input.weeklyTarget !== undefined &&
      !isValidWeeklyTarget(input.weeklyTarget)
    ) {
      throw new BadRequestException(WEEKLY_TARGET_ERROR);
    }

    const existing = await this.prisma.habit.findFirst({
      where: { id, userId: user.id },
      select: { weeklyTarget: true },
    });

    if (!existing) {
      throw new NotFoundException('Habit not found.');
    }

    const data = {
      ...(input.name !== undefined && { name: input.name }),
      ...(input.category !== undefined && { category: input.category }),
      ...(input.goal !== undefined && { goal: input.goal }),
      ...(input.weeklyTarget !== undefined && {
        weeklyTarget: input.weeklyTarget,
      }),
    };

    if (Object.keys(data).length === 0) {
      return { success: true };
    }

    await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      await tx.habit.update({
        where: { id, userId: user.id },
        data,
      });

      if (
        input.weeklyTarget === undefined ||
        existing.weeklyTarget === input.weeklyTarget
      ) {
        return;
      }

      const startsOn = getCurrentWeekStartUtcDate(new Date());
      const nextWeekStartsOn = new Date(
        startsOn.getTime() + 7 * 24 * 60 * 60 * 1000,
      );
      const currentWeekRows = await tx.habitSchedule.findMany({
        where: {
          userId: user.id,
          habitId: id,
          startsOn: { gte: startsOn, lt: nextWeekStartsOn },
        },
      });
      const currentWeekRow = currentWeekRows.find(
        (row) => row.startsOn.getTime() === startsOn.getTime(),
      );

      if (currentWeekRow) {
        await tx.habitSchedule.updateMany({
          where: {
            id: currentWeekRow.id,
            userId: user.id,
            habitId: id,
          },
          data: { weeklyTarget: input.weeklyTarget },
        });
      } else {
        await tx.habitSchedule.create({
          data: {
            userId: user.id,
            habitId: id,
            startsOn,
            weeklyTarget: input.weeklyTarget,
          },
        });
      }

      const obsoleteRows = currentWeekRows.filter(
        (row) => row.startsOn.getTime() > startsOn.getTime(),
      );
      if (obsoleteRows.length > 0) {
        await tx.habitSchedule.deleteMany({
          where: {
            userId: user.id,
            habitId: id,
            id: { in: obsoleteRows.map((row) => row.id) },
          },
        });
      }
    });

    return { success: true };
  }

  async archiveHabit(
    user: AuthenticatedUser,
    id: string,
  ): Promise<HabitResult> {
    const existing = await this.prisma.habit.findFirst({
      where: { id, userId: user.id },
    });
    if (!existing) throw new NotFoundException('Habit not found.');
    if (existing.archivedOn) return { success: true, habit: mapHabit(existing) };
    const updated = await this.prisma.habit.update({
      where: { id, userId: user.id },
      data: { archivedOn: getCurrentWeekStartUtcDate(new Date()) },
    });
    return { success: true, habit: mapHabit(updated) };
  }

  async restoreHabit(
    user: AuthenticatedUser,
    id: string,
  ): Promise<HabitResult> {
    return this.prisma.$transaction(
      async (tx: Prisma.TransactionClient): Promise<HabitResult> => {
        const existing = await tx.habit.findFirst({
          where: { id, userId: user.id },
        });
        if (!existing) throw new NotFoundException('Habit not found.');
        if (existing.archivedOn === null) {
          return { success: true, habit: mapHabit(existing) };
        }
        const lastHabit = await tx.habit.findFirst({
          where: { userId: user.id },
          orderBy: { sortOrder: 'desc' },
          select: { sortOrder: true },
        });
        const sortOrder = lastHabit ? lastHabit.sortOrder + 1 : 0;
        const updated = await tx.habit.update({
          where: { id, userId: user.id },
          data: { archivedOn: null, sortOrder },
        });
        return { success: true, habit: mapHabit(updated) };
      },
    );
  }

  async deleteHabit(
    user: AuthenticatedUser,
    id: string,
  ): Promise<SuccessResult> {
    await this.prisma.habit.delete({
      where: { id, userId: user.id },
    });
    return { success: true };
  }

  async reorderHabits(
    user: AuthenticatedUser,
    ids: string[],
  ): Promise<SuccessResult> {
    await Promise.all(
      ids.map((id, index) =>
        this.prisma.habit.update({
          where: { id, userId: user.id },
          data: { sortOrder: index },
        }),
      ),
    );
    return { success: true };
  }

  async toggleCompletion(
    user: AuthenticatedUser,
    input: ToggleCompletionDto,
  ): Promise<SuccessResult> {
    const habit = await this.prisma.habit.findFirst({
      where: { id: input.habitId, userId: user.id },
      select: { id: true },
    });
    if (!habit) {
      throw new NotFoundException('Habit not found.');
    }

    const date = toUtcDate(input.date);
    const existing = await this.prisma.completion.findFirst({
      where: {
        userId: user.id,
        habitId: input.habitId,
        date,
      },
    });

    if (existing && existing.completed) {
      await this.prisma.completion.delete({
        where: { id: existing.id, userId: user.id },
      });
    } else if (existing) {
      await this.prisma.completion.update({
        where: { id: existing.id, userId: user.id },
        data: { completed: true, source: 'manual', updatedAt: new Date() },
      });
    } else {
      await this.prisma.completion.create({
        data: {
          userId: user.id,
          habitId: input.habitId,
          date,
          completed: true,
          source: 'manual',
        },
      });
    }

    return { success: true };
  }

  async setCompletion(
    user: AuthenticatedUser,
    input: SetCompletionDto,
  ): Promise<SuccessResult> {
    const habit = await this.prisma.habit.findFirst({
      where: { id: input.habitId, userId: user.id },
      select: { id: true },
    });
    if (!habit) {
      throw new NotFoundException('Habit not found.');
    }

    const date = toUtcDate(input.date);
    const existing = await this.prisma.completion.findFirst({
      where: {
        userId: user.id,
        habitId: input.habitId,
        date,
      },
    });

    if (!input.completed) {
      await this.prisma.completion.deleteMany({
        where: {
          userId: user.id,
          habitId: input.habitId,
          date,
        },
      });
    } else if (existing) {
      await this.prisma.completion.update({
        where: { id: existing.id, userId: user.id },
        data: { completed: true, source: 'manual', updatedAt: new Date() },
      });
    } else {
      await this.prisma.completion.create({
        data: {
          userId: user.id,
          habitId: input.habitId,
          date,
          completed: true,
          source: 'manual',
        },
      });
    }

    return { success: true };
  }

  async saveNotes(
    user: AuthenticatedUser,
    habitId: string,
    notes: string | null,
  ): Promise<SuccessResult> {
    await this.prisma.habit.update({
      where: { id: habitId, userId: user.id },
      data: { notes },
    });
    return { success: true };
  }
}
