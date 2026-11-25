import { Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import type {
  ErrorResult,
  HabitMilestone,
  MilestoneListResult,
  MilestoneResult,
  MilestoneStatus,
  SuccessResult,
} from '../../common/api-contracts.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { CreateMilestoneDto } from './dto/create-milestone.dto.js';
import type { UpdateMilestoneDto } from './dto/update-milestone.dto.js';

type MilestoneRow = {
  id: string;
  habitId: string;
  title: string;
  status: string;
  startDate: Date | null;
  targetDate: Date | null;
  details: string | null;
  resources: string | null;
  sortOrder: number;
};

function toDateKey(value: Date | null): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

function mapMilestone(milestone: MilestoneRow): HabitMilestone {
  return {
    id: milestone.id,
    habitId: milestone.habitId,
    title: milestone.title,
    status: milestone.status as MilestoneStatus,
    startDate: toDateKey(milestone.startDate),
    targetDate: toDateKey(milestone.targetDate),
    details: milestone.details ?? '',
    resources: milestone.resources ?? '',
    order: milestone.sortOrder ?? 0,
  };
}

function toDate(value: string | null | undefined): Date | null {
  return value ? new Date(value) : null;
}

@Injectable()
export class MilestonesService {
  constructor(private readonly prisma: PrismaService) {}

  async getForHabit(
    user: AuthenticatedUser,
    habitId: string,
  ): Promise<MilestoneListResult> {
    const [habit, milestones] = await Promise.all([
      this.prisma.habit.findFirst({
        where: { id: habitId, userId: user.id },
      }),
      this.prisma.habitTopic.findMany({
        where: { habitId, userId: user.id },
        orderBy: { sortOrder: 'asc' },
      }),
    ]);

    if (!habit) return { habit: null, milestones: [] };

    return {
      habit: {
        id: habit.id,
        name: habit.name,
        goal: habit.goal ?? '',
        category: habit.category,
      },
      milestones: milestones.map(mapMilestone),
    };
  }

  async create(
    user: AuthenticatedUser,
    habitId: string,
    input: CreateMilestoneDto,
  ): Promise<MilestoneResult | ErrorResult> {
    const habit = await this.prisma.habit.findFirst({
      where: { id: habitId, userId: user.id },
      select: { id: true },
    });
    if (!habit) return { error: 'Habit not found' };

    const last = await this.prisma.habitTopic.findFirst({
      where: { habitId, userId: user.id },
      orderBy: { sortOrder: 'desc' },
      select: { sortOrder: true },
    });
    const milestone = await this.prisma.habitTopic.create({
      data: {
        userId: user.id,
        habitId,
        title: input.title,
        status: input.status,
        startDate: toDate(input.startDate),
        targetDate: toDate(input.targetDate),
        details: input.details,
        resources: input.resources,
        sortOrder: last?.sortOrder != null ? last.sortOrder + 1 : 0,
      },
    });

    return { success: true, milestone: mapMilestone(milestone) };
  }

  async update(
    user: AuthenticatedUser,
    milestoneId: string,
    input: UpdateMilestoneDto,
  ): Promise<MilestoneResult> {
    const data = {
      ...(input.title !== undefined && { title: input.title }),
      ...(input.status !== undefined && { status: input.status }),
      ...(input.startDate !== undefined && {
        startDate: toDate(input.startDate),
      }),
      ...(input.targetDate !== undefined && {
        targetDate: toDate(input.targetDate),
      }),
      ...(input.details !== undefined && { details: input.details }),
      ...(input.resources !== undefined && { resources: input.resources }),
      updatedAt: new Date(),
    };

    const milestone = await this.prisma.habitTopic.update({
      where: { id: milestoneId, userId: user.id },
      data,
    });

    return { success: true, milestone: mapMilestone(milestone) };
  }

  async delete(
    user: AuthenticatedUser,
    milestoneId: string,
  ): Promise<SuccessResult> {
    await this.prisma.habitTopic.delete({
      where: { id: milestoneId, userId: user.id },
    });
    return { success: true };
  }

  async reorder(
    user: AuthenticatedUser,
    habitId: string,
    ids: string[],
  ): Promise<SuccessResult | ErrorResult> {
    const habit = await this.prisma.habit.findFirst({
      where: { id: habitId, userId: user.id },
      select: { id: true },
    });
    if (!habit) return { error: 'Habit not found' };

    await Promise.all(
      ids.map((id, index) =>
        this.prisma.habitTopic.update({
          where: { id, userId: user.id },
          data: { sortOrder: index },
        }),
      ),
    );
    return { success: true };
  }
}
